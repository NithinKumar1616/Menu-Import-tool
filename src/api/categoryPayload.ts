/**
 * Category Payload Generator
 * Generates the simple category API payload format: { "name": "<categoryName>" }
 */
export interface CategoryPayload {
  name: string;
}

/**
 * Generate category payload from category name
 * Trims the category name and returns the payload object
 * If name is empty after trim, still returns { name: "" } (validation/UI will handle)
 */
export function generateCategoryPayload(categoryName: string): CategoryPayload {
  const trimmedName = String(categoryName || '').trim();
  return {
    name: trimmedName,
  };
}

