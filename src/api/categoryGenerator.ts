/**
 * Category JSON Generator
 * Generates category payloads for the catalog API
 */
import { MenuItem } from '../types';

export interface CategoryAPIItem {
  name: string;
}

/**
 * Extract unique categories from menu items
 */
export function extractUniqueCategories(items: MenuItem[]): string[] {
  const categories = new Set<string>();
  
  items.forEach((item) => {
    if (item.category && item.category.trim()) {
      categories.add(item.category.trim());
    }
  });
  
  return Array.from(categories).sort();
}

/**
 * Generate category API payload
 */
export function generateCategoryJSON(categoryName: string): CategoryAPIItem {
  return {
    name: categoryName.trim(),
  };
}

/**
 * Generate all category payloads
 */
export function generateAllCategoryJSON(items: MenuItem[]): CategoryAPIItem[] {
  const uniqueCategories = extractUniqueCategories(items);
  return uniqueCategories.map((categoryName) => generateCategoryJSON(categoryName));
}

/**
 * Format categories for display
 */
export function formatCategoriesForDisplay(categories: CategoryAPIItem[]): string {
  return JSON.stringify(categories, null, 2);
}

/**
 * Download categories as JSON file
 */
export function downloadCategoriesJSON(categories: CategoryAPIItem[], filename: string = 'categories.json'): void {
  const jsonString = JSON.stringify(categories, null, 2);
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


