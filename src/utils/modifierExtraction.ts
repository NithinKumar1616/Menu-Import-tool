/**
 * Modifier Extraction Utility
 * Extracts and deduplicates modifier groups from MenuItem[]
 */
import { MenuItem } from '../types';
import { sanitizeModifierGroups } from '../api/modifierSanitizer';

export interface ExtractedModifierGroup {
  groupName: string;
  modifiers: Array<{ name: string; price?: number }>;
  sourceItemNames?: string[]; // optional: which items contributed to this group
}

/**
 * Extract modifier groups from menu items
 * - Skips groups with empty/whitespace names (no "Default Group")
 * - Deduplicates modifiers per group by normalized name (trim+lower)
 * - If duplicate has different prices: keeps max price (or first non-zero)
 * - Returns groups sorted alphabetically; modifiers sorted alphabetically
 */
export function extractModifierGroupsFromMenuItems(items: MenuItem[]): ExtractedModifierGroup[] {
  if (!items || items.length === 0) {
    return [];
  }

  // Map: groupName -> { modifiers: Set, sourceItems: Set }
  const groupsMap = new Map<string, {
    modifiers: Map<string, { name: string; price: number }>; // normalized name -> modifier
    sourceItems: Set<string>; // item names that contributed
  }>();

  items.forEach((item) => {
    // Sanitize modifier groups first
    const cleanGroups = sanitizeModifierGroups(item.modifierGroups || []);

    cleanGroups.forEach((group) => {
      const groupName = group.name.trim();
      
      // Skip empty/whitespace group names (do NOT invent "Default Group")
      if (!groupName || groupName === '') {
        return;
      }

      // Initialize group if not exists
      if (!groupsMap.has(groupName)) {
        groupsMap.set(groupName, {
          modifiers: new Map(),
          sourceItems: new Set(),
        });
      }

      const groupData = groupsMap.get(groupName)!;
      
      // Add source item name
      if (item.name) {
        groupData.sourceItems.add(item.name);
      }

      // Process modifiers in this group
      group.modifiers.forEach((mod) => {
        const modName = mod.name.trim();
        if (!modName || modName === '') {
          return; // Skip empty modifier names
        }

        const normalizedName = modName.toLowerCase();
        const price = typeof mod.price === 'number' 
          ? mod.price 
          : parseFloat(String(mod.price || '0')) || 0;

        // Check if modifier already exists
        const existing = groupData.modifiers.get(normalizedName);
        
        if (!existing) {
          // New modifier - add it
          groupData.modifiers.set(normalizedName, {
            name: modName, // Keep original casing
            price: price,
          });
        } else {
          // Duplicate modifier - resolve price conflict
          // Strategy: keep max price, or first non-zero if both are zero
          if (price > existing.price) {
            existing.price = price;
          } else if (existing.price === 0 && price > 0) {
            existing.price = price;
          }
          // Otherwise keep existing price
        }
      });
    });
  });

  // Convert to array format and sort
  const extractedGroups: ExtractedModifierGroup[] = Array.from(groupsMap.entries())
    .map(([groupName, data]) => {
      // Convert modifiers map to array and sort alphabetically
      const modifiers = Array.from(data.modifiers.values())
        .sort((a, b) => a.name.localeCompare(b.name));

      return {
        groupName,
        modifiers,
        sourceItemNames: Array.from(data.sourceItems).sort(),
      };
    })
    .sort((a, b) => a.groupName.localeCompare(b.groupName)); // Sort groups alphabetically

  return extractedGroups;
}

