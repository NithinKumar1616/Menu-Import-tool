/**
 * Normalization Engine
 * Converts raw rows into canonical MenuItem model
 * Enhanced with embedded modifier detection and wide-format support
 */
import { RawRow, MenuItem, ModifierGroup, Modifier, SchemaMapping } from '../types';
import { MODIFIER_GROUP_SYNONYMS, MODIFIER_ITEM_SYNONYMS } from '../inference/terminology';

interface NormalizationOptions {
  mapping: SchemaMapping;
  defaults: {
    currency: string;
    measurementType: string;
    availabilitySettings: string[];
    color: string;
  };
}

/**
 * Extract price from string (handles formats like "Cheese (+1.00)", "$5.99", "10.50")
 */
function extractPrice(value: string | number | null | undefined): number {
  if (typeof value === 'number') return value;
  if (!value) return 0;
  
  const str = String(value).trim();
  
  // Try to extract price from patterns like "Cheese (+1.00)" or "Item ($5.99)"
  const priceMatch = str.match(/[+\-]?\$?\s*(\d+\.?\d*)/);
  if (priceMatch) {
    return parseFloat(priceMatch[1]) || 0;
  }
  
  // Try direct number parsing
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

/**
 * Extract selection rules from text (e.g., "Choose any 2", "Min 1, Max 3")
 * Defaults max to 1 instead of 999, and clamps to safe range (0-50)
 */
function extractSelectionRules(value: string | number | null | undefined): { min: number; max: number } {
  if (typeof value === 'number') {
    const clamped = Math.min(50, Math.max(0, value));
    return { min: clamped, max: clamped };
  }
  
  if (!value) {
    return { min: 0, max: 1 }; // Default max to 1 instead of 999
  }
  
  const str = String(value).toLowerCase();
  
  // Pattern: "Choose any 2" or "Select 2"
  const anyMatch = str.match(/(?:choose|select)\s*(?:any|up\s*to)?\s*(\d+)/);
  if (anyMatch) {
    const max = Math.min(50, Math.max(1, parseInt(anyMatch[1]) || 1));
    return { min: 0, max };
  }
  
  // Pattern: "Min 1, Max 3" or "Min=1 Max=3"
  const minMatch = str.match(/min\s*[=:]?\s*(\d+)/);
  const maxMatch = str.match(/max\s*[=:]?\s*(\d+)/);
  
  let min = minMatch ? parseInt(minMatch[1]) : 0;
  let max = maxMatch ? parseInt(maxMatch[1]) : 1; // Default max to 1 instead of 999
  
  // Clamp to safe range
  min = Math.max(0, Math.min(50, min));
  max = Math.max(min, Math.min(50, max));
  
  // Pattern: "Required" or "Mandatory"
  if (str.includes('required') || str.includes('mandatory') || str === 'yes' || str === 'true' || str === '1') {
    return { min: 1, max: Math.max(1, max) };
  }
  
  // Pattern: "Optional" or "No"
  if (str.includes('optional') || str === 'no' || str === 'false' || str === '0') {
    return { min: 0, max: Math.max(1, Math.min(50, max)) };
  }
  
  // Final clamp to ensure max is never > 50 or < min
  max = Math.max(min, Math.min(50, max));
  
  return { min, max };
}

/**
 * Check if a value indicates required (boolean-like)
 */
function isRequired(value: string | number | null | undefined): boolean {
  if (typeof value === 'number') return value > 0;
  if (!value) return false;
  
  const str = String(value).toLowerCase().trim();
  return ['yes', 'true', '1', 'required', 'mandatory'].includes(str);
}

/**
 * Parse category hierarchy (e.g., "Food > Burgers > Veg")
 */
function parseCategory(value: string | null | undefined): string {
  if (!value) return '';
  const str = String(value).trim();
  // Return the last part of hierarchy or the whole string
  if (str.includes('>')) {
    return str.split('>').map(s => s.trim()).pop() || str;
  }
  return str;
}

/**
 * Derive item name from row when no name mapping exists
 * Uses first non-empty cell, or falls back to "Untitled Item {index}"
 */
function deriveItemNameFromRow(row: RawRow, rowIndex: number, headers: string[]): string {
  // If headers are unavailable, fall back to first non-empty row value.
  if (!headers || headers.length === 0) {
    for (const key of Object.keys(row)) {
      const value = row[key];
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        return String(value).trim();
      }
    }
    return `Untitled Item ${rowIndex + 1}`;
  }

  // Try to find first non-empty cell
  for (const header of headers) {
    const value = row[header];
    if (value !== null && value !== undefined && String(value).trim() !== '') {
      return String(value).trim();
    }
  }
  
  // Fallback to default name
  return `Untitled Item ${rowIndex + 1}`;
}

/**
 * Group rows by item (assuming itemName identifies unique items)
 * If no itemName mapping exists, treats each row as separate item
 */
function groupRowsByItem(
  rows: RawRow[], 
  mapping: SchemaMapping,
  headers: string[]
): { grouped: Map<string, RawRow[]>, hasNameMapping: boolean } {
  const itemNameField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'itemName'
  );
  
  if (!itemNameField) {
    // If no item name field, treat each row as a separate item
    const grouped = new Map<string, RawRow[]>();
    rows.forEach((row, idx) => {
      const derivedName = deriveItemNameFromRow(row, idx, headers);
      grouped.set(derivedName, [row]);
    });
    return { grouped, hasNameMapping: false };
  }
  
  const grouped = new Map<string, RawRow[]>();
  
  rows.forEach((row) => {
    const itemName = String(row[itemNameField] || `Item ${rows.indexOf(row) + 1}`).trim();
    if (!grouped.has(itemName)) {
      grouped.set(itemName, []);
    }
    grouped.get(itemName)!.push(row);
  });
  
  return { grouped, hasNameMapping: true };
}

/**
 * Parse embedded modifiers from a single cell
 * Handles patterns like: "Toppings: Cheese (+1.00), Bacon (+2.00), Lettuce"
 * Or: "Add-ons: Extra Cheese, Extra Bacon"
 */
function parseEmbeddedModifiers(
  cellValue: any,
  headers: string[]
): Array<{ groupName: string; modifierName: string; price: number }> {
  if (!cellValue) return [];
  
  const str = String(cellValue).trim();
  if (str === '') return [];
  
  const results: Array<{ groupName: string; modifierName: string; price: number }> = [];
  
  // Try to detect group prefix (e.g., "Toppings:", "Add-ons:", "Sauces:")
  let groupName = 'Options';
  let content = str;
  
  const groupPrefixMatch = str.match(/^([^:]+):\s*(.+)$/i);
  if (groupPrefixMatch) {
    const prefix = groupPrefixMatch[1].trim();
    // Check if prefix matches any modifier group synonym
    const normalizedPrefix = prefix.toLowerCase();
    if (MODIFIER_GROUP_SYNONYMS.some(syn => normalizedPrefix.includes(syn.toLowerCase()) || syn.toLowerCase().includes(normalizedPrefix))) {
      groupName = prefix;
      content = groupPrefixMatch[2].trim();
    }
  }
  
  // Split by comma or semicolon
  const items = content.split(/[,;]/).map(item => item.trim()).filter(item => item !== '');
  
  items.forEach(item => {
    // Extract price from item (e.g., "Cheese (+1.00)" or "Bacon $2.00")
    const priceMatch = item.match(/[+\-]?\$?\s*(\d+\.?\d*)/);
    const price = priceMatch ? parseFloat(priceMatch[1]) : 0;
    
    // Extract name (remove price part)
    let modifierName = item.replace(/[+\-]?\$?\s*\d+\.?\d*/g, '').trim();
    modifierName = modifierName.replace(/[()]/g, '').trim();
    
    if (modifierName) {
      results.push({ groupName, modifierName, price });
    }
  });
  
  return results;
}

/**
 * Detect wide-format modifier columns
 * Looks for patterns like: "Topping 1", "Topping 1 Price", "Add-on 2", "Add-on 2 Price"
 */
function detectWideFormatModifiers(headers: string[], mapping: SchemaMapping): Array<{
  groupName: string;
  modifierColumns: Array<{ nameCol: string; priceCol: string | null; index: number }>;
}> {
  const wideFormatGroups = new Map<string, Array<{ nameCol: string; priceCol: string | null; index: number }>>();
  
  // Pattern: "<synonym> <number>" or "<synonym><number>"
  const numberPattern = /(\d+)$/;
  
  headers.forEach((header) => {
    // Skip if already mapped to something else
    const existingMapping = mapping[header];
    if (existingMapping && existingMapping.canonicalField !== 'ignore' && existingMapping.confidence >= 0.8) {
      return;
    }
    
    const normalizedHeader = header.toLowerCase().trim();
    
    // Check if header contains modifier item synonym and ends with number
    const numberMatch = normalizedHeader.match(numberPattern);
    if (numberMatch) {
      const numberStr = numberMatch[1];
      const number = parseInt(numberStr);
      // Remove number and any trailing "price"/"cost" to get base
      let baseHeader = normalizedHeader.replace(numberPattern, '').trim();
      baseHeader = baseHeader.replace(/\s*(price|cost|charge)$/i, '').trim();
      
      // Check if base matches any modifier synonym
      const matchesModifierSynonym = MODIFIER_ITEM_SYNONYMS.some(syn => 
        baseHeader.includes(syn.toLowerCase()) || syn.toLowerCase().includes(baseHeader)
      );
      
      if (matchesModifierSynonym) {
        // Extract group name (normalize the base)
        let groupName = baseHeader;
        // Try to find a better group name from synonyms
        for (const syn of MODIFIER_GROUP_SYNONYMS) {
          if (baseHeader.includes(syn.toLowerCase()) || syn.toLowerCase().includes(baseHeader)) {
            groupName = syn;
            break;
          }
        }
        if (groupName === baseHeader) {
          // Default group name based on synonym - capitalize first letter
          const foundSyn = MODIFIER_ITEM_SYNONYMS.find(syn => 
            baseHeader.includes(syn.toLowerCase()) || syn.toLowerCase().includes(baseHeader)
          );
          groupName = foundSyn ? foundSyn.charAt(0).toUpperCase() + foundSyn.slice(1) : 'Options';
        }
        
        // Check if this is a price column
        const isPriceCol = normalizedHeader.includes('price') || normalizedHeader.includes('cost') || normalizedHeader.includes('charge');
        
        if (!wideFormatGroups.has(groupName)) {
          wideFormatGroups.set(groupName, []);
        }
        
        const group = wideFormatGroups.get(groupName)!;
        const existingEntry = group.find(e => e.index === number);
        
        if (isPriceCol) {
          // This is a price column, find or create the corresponding name column entry
          if (!existingEntry) {
            group.push({ nameCol: '', priceCol: header, index: number });
          } else {
            existingEntry.priceCol = header;
          }
        } else {
          // This is a name column
          if (!existingEntry) {
            group.push({ nameCol: header, priceCol: null, index: number });
          } else {
            existingEntry.nameCol = header;
          }
        }
      }
    }
  });
  
  // Convert to array and filter out incomplete entries (need at least name column)
  return Array.from(wideFormatGroups.entries())
    .map(([groupName, columns]) => ({
      groupName,
      modifierColumns: columns.filter(col => col.nameCol !== ''),
    }))
    .filter(group => group.modifierColumns.length > 0);
}

/**
 * Extract modifier groups and modifiers from rows
 * Enhanced with embedded modifier detection and wide-format support
 */
function extractModifiers(
  rows: RawRow[],
  mapping: SchemaMapping,
  headers: string[] = []
): ModifierGroup[] {
  const modifierGroups = new Map<string, ModifierGroup>();
  
  // Find relevant columns from mapping
  const groupNameField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'modifierGroupName'
  );
  const modifierNameField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'modifierName'
  );
  const modifierPriceField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'modifierPrice'
  );
  const requiredField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'modifierRequired'
  );
  const minField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'minSelection'
  );
  const maxField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'maxSelection'
  );
  
  // Check for wide-format modifier columns
  const wideFormatGroups = headers.length > 0 ? detectWideFormatModifiers(headers, mapping) : [];
  
  // Process wide-format modifiers first
  wideFormatGroups.forEach(({ groupName, modifierColumns }) => {
    if (!modifierGroups.has(groupName)) {
      modifierGroups.set(groupName, {
        name: groupName,
        required: false,
        min: 0,
        max: 1, // Default max to 1 instead of 999
        modifiers: [],
      });
    }
    
    const group = modifierGroups.get(groupName)!;
    
    // Collect modifiers from all rows
    const modifierMap = new Map<string, Modifier>();
    
    rows.forEach((row) => {
      modifierColumns.forEach(({ nameCol, priceCol }) => {
        const modifierName = String(row[nameCol] || '').trim();
        if (!modifierName) return;
        
        let price = 0;
        if (priceCol && row[priceCol]) {
          price = extractPrice(row[priceCol]);
        } else {
          // Try to extract from name
          price = extractPrice(row[nameCol]);
        }
        
        // Validate modifier name - skip numeric-only names
        const isNumericOnly = /^[0-9]+(\.[0-9]+)?$/.test(modifierName);
        if (isNumericOnly) {
          // Skip invalid numeric-only modifier names
          return;
        }
        
        // Validate price
        if (!isFinite(price) || price < 0) {
          return;
        }
        
        // Deduplicate by name
        if (!modifierMap.has(modifierName.toLowerCase())) {
          modifierMap.set(modifierName.toLowerCase(), {
            name: modifierName,
            price,
          });
        }
      });
    });
    
    group.modifiers = Array.from(modifierMap.values());
  });
  
  // Process standard modifier columns (if they exist)
  if (modifierNameField) {
    rows.forEach((row) => {
      const modifierName = modifierNameField
        ? String(row[modifierNameField] || '').trim()
        : '';
      
      // Skip if no modifier name
      if (!modifierName || modifierName === '') {
        return;
      }
      
      // Determine group name - only use "Default Group" if we have a groupNameField but it's empty
      // Otherwise, require explicit group name or skip
      let groupName: string;
      if (groupNameField) {
        const groupNameValue = String(row[groupNameField] || '').trim();
        if (groupNameValue) {
          groupName = groupNameValue;
        } else {
          // If groupNameField exists but is empty, use "Default Group" as fallback
          groupName = 'Default Group';
        }
      } else {
        // No groupNameField - only create group if we have valid modifiers
        // For now, use "Options" as a more descriptive default
        groupName = 'Options';
      }
      
      // Get or create modifier group
      if (!modifierGroups.has(groupName)) {
        const required = requiredField
          ? isRequired(row[requiredField])
          : false;
        
        const min = minField
          ? extractSelectionRules(row[minField]).min
          : required ? 1 : 0;
        
        // Default max to 1 instead of 999
        const extractedMax = maxField
          ? extractSelectionRules(row[maxField]).max
          : 1;
        // Clamp max to reasonable range (1-50) - extractSelectionRules already clamps, but ensure safety
        const max = Math.min(50, Math.max(1, extractedMax));
        
        modifierGroups.set(groupName, {
          name: groupName,
          required,
          min,
          max,
          modifiers: [],
        });
      }
      
      const group = modifierGroups.get(groupName)!;
      
      // Extract modifier price
      let modifierPrice = 0;
      if (modifierPriceField) {
        modifierPrice = extractPrice(row[modifierPriceField]);
      } else {
        // Try to extract price from modifier name (e.g., "Cheese (+1.00)")
        modifierPrice = extractPrice(row[modifierNameField]);
      }
      
      // Validate modifier name - skip numeric-only names
      // Check if name is purely numeric (e.g., "2", "2.0") - these are invalid
      const isNumericOnly = /^[0-9]+(\.[0-9]+)?$/.test(modifierName);
      if (isNumericOnly) {
        // Skip invalid numeric-only modifier names
        return;
      }
      
      // Check if modifier already exists (deduplication)
      const existingModifier = group.modifiers.find((m) => m.name.toLowerCase() === modifierName.toLowerCase());
      if (!existingModifier) {
        // Only add if price is valid (finite and >= 0)
        if (isFinite(modifierPrice) && modifierPrice >= 0) {
          group.modifiers.push({
            name: modifierName,
            price: modifierPrice,
          });
        }
      }
    });
  }
  
  // Process embedded modifiers (if no explicit modifier columns exist)
  if (!modifierNameField && headers.length > 0) {
    // Scan all string columns for embedded modifiers
    headers.forEach((header) => {
      // Skip if already mapped to something important
      const existingMapping = mapping[header];
      if (existingMapping && 
          existingMapping.canonicalField !== 'ignore' && 
          existingMapping.canonicalField !== 'itemDescription' &&
          existingMapping.confidence >= 0.7) {
        return;
      }
      
      rows.forEach((row) => {
        const cellValue = row[header];
        if (!cellValue) return;
        
        const str = String(cellValue).trim();
        // Check if cell contains modifier-like patterns
        const hasPricePattern = /[+\-]?\$?\s*\d+\.?\d*/.test(str);
        const hasCommaOrSemicolon = /[,;]/.test(str);
        const hasModifierKeywords = MODIFIER_ITEM_SYNONYMS.some(syn => 
          str.toLowerCase().includes(syn.toLowerCase())
        );
        
        if ((hasPricePattern || hasCommaOrSemicolon) && hasModifierKeywords) {
          const embeddedMods = parseEmbeddedModifiers(cellValue, headers);
          
          embeddedMods.forEach(({ groupName, modifierName, price }) => {
            if (!modifierGroups.has(groupName)) {
              modifierGroups.set(groupName, {
                name: groupName,
                required: false,
                min: 0,
                max: 1, // Default max to 1 instead of 999
                modifiers: [],
              });
            }
            
            const group = modifierGroups.get(groupName)!;
            
            // Validate modifier name - skip numeric-only names
            const isNumericOnly = /^[0-9]+(\.[0-9]+)?$/.test(modifierName);
            if (isNumericOnly) {
              // Skip invalid numeric-only modifier names
              return; // Use return instead of continue in forEach
            }
            
            // Validate price
            if (!isFinite(price) || price < 0) {
              return; // Use return instead of continue in forEach
            }
            
            const existingModifier = group.modifiers.find((m) => m.name.toLowerCase() === modifierName.toLowerCase());
            if (!existingModifier) {
              group.modifiers.push({
                name: modifierName,
                price,
              });
            }
          });
        }
      });
    });
  }
  
  // Filter out groups with no modifiers or empty names before returning
  const validGroups = Array.from(modifierGroups.values()).filter(group => {
    const hasValidName = group.name && group.name.trim() !== '';
    const hasModifiers = Array.isArray(group.modifiers) && group.modifiers.length > 0;
    return hasValidName && hasModifiers;
  });
  
  return validGroups;
}

/**
 * Normalize a single item from grouped rows
 * Handles missing mappings gracefully with warnings
 */
function normalizeItem(
  itemName: string,
  itemRows: RawRow[],
  originalRowIndices: number[],
  mapping: SchemaMapping,
  options: NormalizationOptions,
  hasNameMapping: boolean,
  headers: string[] = []
): MenuItem {
  // Use first row for primary item data
  const primaryRow = itemRows[0];
  
  const warnings: string[] = [];
  const errors: string[] = [];
  
  // Handle item name
  let finalName = itemName;
  if (!hasNameMapping) {
    warnings.push('Item name inferred because no name column mapping found');
    // Ensure name is not empty after fallback
    if (!finalName || finalName.trim() === '') {
      finalName = `Untitled Item ${originalRowIndices[0] + 1}`;
      errors.push('Item name is empty after fallback');
    }
  }
  
  // Find field mappings
  const priceField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'itemPrice'
  );
  const categoryField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'itemCategory'
  );
  const descriptionField = Object.keys(mapping).find(
    (col) => mapping[col].canonicalField === 'itemDescription'
  );
  
  // Extract item data with fallbacks
  let price: number;
  if (priceField) {
    price = extractPrice(primaryRow[priceField]);
  } else {
    price = 0;
    warnings.push('Price missing; defaulted to 0');
  }
  
  // Category and description are optional - leave undefined if missing
  const category = categoryField
    ? parseCategory(primaryRow[categoryField])
    : undefined;
  
  const description = descriptionField
    ? String(primaryRow[descriptionField] || '').trim() || undefined
    : undefined;
  
  // Extract modifiers from all rows
  // Always ensure modifierGroups exists (empty array if none)
  let modifierGroups: ModifierGroup[];
  try {
    modifierGroups = extractModifiers(itemRows, mapping, headers);
    
    // Filter out groups with no modifiers or empty names
    // This prevents "Default Group" with no valid modifiers from being created
    const originalCount = modifierGroups.length;
    modifierGroups = modifierGroups.filter(group => {
      const hasValidName = group.name && group.name.trim() !== '';
      const hasModifiers = Array.isArray(group.modifiers) && group.modifiers.length > 0;
      return hasValidName && hasModifiers;
    });
    
    // If groups were filtered out, add warning
    if (modifierGroups.length < originalCount) {
      warnings.push('Some modifier groups were dropped (no valid modifiers or empty group name)');
    }
  } catch (error) {
    // If modifier extraction fails, use empty array
    modifierGroups = [];
    warnings.push('Modifier extraction failed; using empty modifier groups');
  }
  
  // Ensure modifierGroups is always an array
  if (!Array.isArray(modifierGroups)) {
    modifierGroups = [];
  }
  
  return {
    name: finalName,
    description,
    price,
    category,
    modifierGroups,
    sourceRowIds: originalRowIndices,
    warnings,
    errors,
  };
}

/**
 * Main normalization function
 * Never crashes - always produces MenuItem[] even with partial mappings
 * Enhanced with embedded and wide-format modifier detection
 */
export function normalizeData(
  rows: RawRow[],
  mapping: SchemaMapping,
  options: NormalizationOptions,
  headers: string[] = []
): MenuItem[] {
  // Ensure we have headers - prefer row keys, then mapping keys.
  if (headers.length === 0) {
    const firstRow = rows[0];
    const rowHeaders = firstRow ? Object.keys(firstRow) : [];
    headers = rowHeaders.length > 0 ? rowHeaders : Object.keys(mapping);
  }
  
  // Group rows by item
  const { grouped, hasNameMapping } = groupRowsByItem(rows, mapping, headers);
  
  // Normalize each item
  const items: MenuItem[] = [];
  
  try {
    grouped.forEach((itemRows, itemName) => {
      try {
        // Track original row indices for traceability
        const originalRowIndices = itemRows.map((row) => {
          const index = rows.indexOf(row);
          return index >= 0 ? index : rows.length; // Fallback if row not found
        });
        
        const item = normalizeItem(
          itemName, 
          itemRows, 
          originalRowIndices, 
          mapping, 
          options,
          hasNameMapping,
          headers
        );
        items.push(item);
      } catch (error) {
        // If individual item normalization fails, create a minimal item
        const fallbackIndex = items.length;
        items.push({
          name: `Item ${fallbackIndex + 1}`,
          description: undefined,
          price: 0,
          category: undefined,
          modifierGroups: [],
          sourceRowIds: [fallbackIndex],
          warnings: [`Item normalization failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
          errors: [],
        });
      }
    });
  } catch (error) {
    // If grouping fails completely, create items from raw rows
    rows.forEach((row, idx) => {
      const derivedName = deriveItemNameFromRow(row, idx, headers);
      items.push({
        name: derivedName,
        description: undefined,
        price: 0,
        category: undefined,
        modifierGroups: [],
        sourceRowIds: [idx],
        warnings: ['Normalization failed; using fallback item creation'],
        errors: [],
      });
    });
  }
  
  return items;
}

/**
 * Alias for normalizeData - used by MenuItemsSection
 * Always produces MenuItem[] without crashing
 */
export function normalizeRows(
  rows: RawRow[],
  headers: string[],
  mapping: SchemaMapping,
  defaults: any
): MenuItem[] {
  try {
    return normalizeData(rows, mapping, {
      mapping,
      defaults: {
        currency: defaults.currency || 'USD',
        measurementType: defaults.measurementType || 'unit',
        availabilitySettings: defaults.availabilitySettings || [],
        color: defaults.color || '#ffffff',
      },
    }, headers);
  } catch (error) {
    // Ultimate fallback: create minimal items from rows
    return rows.map((row, idx) => {
      const derivedName = deriveItemNameFromRow(row, idx, headers);
      return {
        name: derivedName,
        description: undefined,
        price: 0,
        category: undefined,
        modifierGroups: [],
        sourceRowIds: [idx],
        warnings: [`Normalization error: ${error instanceof Error ? error.message : 'Unknown error'}`],
        errors: [],
      };
    });
  }
}




