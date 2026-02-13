/**
 * JSON Generator
 * Transforms canonical MenuItem model into strict API contract format
 * Uses template-based approach to ensure valid payload regardless of input completeness
 */
import { MenuItem, CatalogAPIItem } from '../types';
import { BASE_ITEM_FIELDS, buildAliasNames } from './itemTemplate';
import { sanitizeModifierGroups } from './modifierSanitizer';

/**
 * Convert MenuItem to CatalogAPIItem format
 * Uses deterministic merge with BASE_ITEM_FIELDS template to ensure all required fields are present
 */
export function generateCatalogJSON(
  item: MenuItem,
  defaults: {
    currency: string;
    measurementType: string;
    availabilitySettings: string[];
    color: string;
    performedBy: string;
  }
): CatalogAPIItem {
  // Keep sanitization for future compatibility/debug visibility.
  // RMS item-create endpoint currently rejects inline modifierTypes payload fields (e.g. "name").
  // Modifier types/modifiers are uploaded via dedicated endpoints in the upload workflow.
  void sanitizeModifierGroups(item.modifierGroups || []);

  // Extract and normalize required fields from item
  const itemName = String(item.name || '').trim();
  const itemDescription = String(item.description || '').trim();
  const itemCategory = String(item.category || '').trim();
  const itemPrice = typeof item.price === 'number' 
    ? item.price.toFixed(2) 
    : (item.price ? parseFloat(String(item.price)).toFixed(2) : '0.00');

  // Build alias names from item name
  const aliasNames = buildAliasNames(itemName);

  // Merge base template with defaults and item-specific data
  // This ensures all required fields are always present
  const apiItem: CatalogAPIItem = {
    // Start with base template (all constant/default fields)
    ...BASE_ITEM_FIELDS,
    
    // Always set required fields from item data
    name: itemName,
    description: itemDescription,
    price: itemPrice,
    class: itemCategory,
    
    // Always set alias names derived from name
    aliasNames: aliasNames,
    
    // Override with defaults from UI
    currency: String(defaults.currency || 'USD'),
    measurementType: String(defaults.measurementType || 'unit'),
    color: String(defaults.color || '#ffffff'),
    availabilitySettings: Array.isArray(defaults.availabilitySettings) && defaults.availabilitySettings.length > 0
      ? defaults.availabilitySettings
      : [],
    performedBy: String(defaults.performedBy || '<USER_ID>'),
    
    // Send no inline modifierTypes for item-create; use dedicated modifier APIs.
    modifierTypes: [],
  };

  // Validate required fields
  if (!apiItem.name || apiItem.name.trim() === '') {
    console.warn('Warning: Item name is empty');
  }

  return apiItem;
}

/**
 * Generate JSON for all items
 */
export function generateAllCatalogJSON(
  items: MenuItem[],
  defaults: {
    currency: string;
    measurementType: string;
    availabilitySettings: string[];
    color: string;
    performedBy: string;
  }
): CatalogAPIItem[] {
  return items.map((item) => generateCatalogJSON(item, defaults));
}

/**
 * Format JSON for display (pretty print)
 */
export function formatJSONForDisplay(json: any): string {
  return JSON.stringify(json, null, 2);
}

/**
 * Download JSON file
 */
export function downloadJSONFile(
  data: CatalogAPIItem[],
  filename: string = 'menu-export.json'
): void {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

