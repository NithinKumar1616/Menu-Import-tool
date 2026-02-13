/**
 * Category Key Normalization
 * Normalizes category names for consistent mapping
 * Preserves meaningful tokens like "(SD)" and "(D)" to avoid collisions
 */

/**
 * Normalize category key for consistent mapping
 * - Trim whitespace
 * - Convert to lowercase
 * - Preserve meaningful tokens: "(SD)" -> "_sd", "(D)" -> "_d"
 * - Replace non-alphanumerics with "_"
 * - Collapse multiple underscores
 * 
 * Examples:
 * - "Beer (SD)" -> "beer_sd"
 * - "Beer (D)" -> "beer_d"
 * - "Beer" -> "beer"
 */
export function normalizeCategoryKey(name: string): string {
  if (!name) return '';
  
  let normalized = name.trim().toLowerCase();
  
  // Preserve meaningful tokens in parentheses: (SD), (D), etc.
  // Convert "(SD)" to "_sd", "(D)" to "_d", etc.
  normalized = normalized.replace(/\(([a-z0-9]+)\)/gi, (match, content) => {
    return `_${content.toLowerCase()}`;
  });
  
  // Replace remaining non-alphanumeric characters (except underscores) with underscores
  normalized = normalized.replace(/[^a-z0-9_]/g, '_');
  
  // Collapse multiple underscores into single underscore
  normalized = normalized.replace(/_+/g, '_');
  
  // Remove leading/trailing underscores
  normalized = normalized.replace(/^_+|_+$/g, '');
  
  return normalized;
}

/**
 * Legacy normalization (old behavior)
 * Used for backward compatibility when reading from localStorage
 */
export function normalizeCategoryKeyLegacy(name: string): string {
  if (!name) return '';
  return name
    .trim()
    .replace(/\s+/g, ' ') // Collapse whitespace
    .toLowerCase();
}

