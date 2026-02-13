/**
 * Modifier Sanitizer
 * Sanitizes modifier groups to ensure valid API payloads
 * Filters out invalid modifiers, empty groups, and fixes min/max values
 */
import { ModifierGroup, Modifier } from '../types';

/**
 * Check if a modifier name is numeric-only (invalid)
 * Rejects names like "2", "2.0" but allows "2 Liter", "2L", etc.
 */
function isNumericOnlyName(name: string): boolean {
  const trimmed = name.trim();
  // Match pure numbers: "2", "2.0", "123", "0.5"
  // But not "2 Liter" or "2L" (contains letters)
  return /^[0-9]+(\.[0-9]+)?$/.test(trimmed);
}

/**
 * Sanitize modifier groups
 * Filters invalid modifiers, fixes min/max, removes empty groups
 */
export function sanitizeModifierGroups(groups: ModifierGroup[]): ModifierGroup[] {
  if (!Array.isArray(groups) || groups.length === 0) {
    return [];
  }

  const sanitized: ModifierGroup[] = [];

  for (const group of groups) {
    // Sanitize group name
    const groupName = String(group.name || '').trim();
    
    // Drop group if name is empty
    if (!groupName || groupName === '') {
      continue;
    }

    // Sanitize min/max
    let min = typeof group.min === 'number' && !isNaN(group.min) ? group.min : 0;
    let max = typeof group.max === 'number' && !isNaN(group.max) ? group.max : 1;
    
    // Clamp values: min >= 0, max >= min, max <= 50
    min = Math.max(0, min);
    max = Math.max(min, Math.min(50, max));
    
    // If required is true but min is 0, set min to 1
    if (group.required && min === 0) {
      min = 1;
      // Ensure max is at least min
      max = Math.max(min, max);
    }

    // Sanitize modifiers
    const validModifiers: Modifier[] = [];
    const seenNames = new Set<string>(); // For deduplication (case-insensitive)

    if (Array.isArray(group.modifiers)) {
      for (const mod of group.modifiers) {
        const modifierName = String(mod.name || '').trim();
        
        // Skip empty names
        if (!modifierName || modifierName === '') {
          continue;
        }

        // Skip numeric-only names (e.g., "2", "2.0")
        if (isNumericOnlyName(modifierName)) {
          continue;
        }

        // Check for duplicates (case-insensitive)
        const normalizedName = modifierName.toLowerCase();
        if (seenNames.has(normalizedName)) {
          continue; // Skip duplicate
        }
        seenNames.add(normalizedName);

        // Sanitize price
        let price = typeof mod.price === 'number' ? mod.price : parseFloat(String(mod.price || '0'));
        
        // Skip if price is NaN or negative
        if (isNaN(price) || !isFinite(price) || price < 0) {
          continue;
        }

        validModifiers.push({
          name: modifierName,
          price: price,
        });
      }
    }

    // Drop group if no valid modifiers
    if (validModifiers.length === 0) {
      // Log for debugging (no UI changes)
      console.warn(`Dropped invalid modifier group "${groupName}" (no valid modifiers after sanitization)`);
      continue;
    }

    // Add sanitized group
    sanitized.push({
      name: groupName,
      required: Boolean(group.required),
      min,
      max,
      modifiers: validModifiers,
    });
  }

  return sanitized;
}

