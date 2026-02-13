/**
 * Enterprise Single Item Upload
 * Handles category refId resolution with user prompt support
 */
import { MenuItem, ImportTemplate } from '../types';
import { normalizeCategoryKey, normalizeCategoryKeyLegacy } from '../utils/categoryKey';
import { createEnterpriseCategory } from './enterpriseCategory';
import { uploadEnterpriseItem } from './enterpriseItem';
import { generateEnterpriseCatalogJSON } from './enterpriseJsonGenerator';
import { APIConfig } from './headers';

const ENTERPRISE_CATEGORY_MAP_KEY = 'menuImport_enterpriseCategoryRefMap';

/**
 * Load category refId map from localStorage
 * Supports both new and legacy normalization keys
 */
function loadCategoryRefMap(): Record<string, string> {
  try {
    const stored = localStorage.getItem(ENTERPRISE_CATEGORY_MAP_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {};
}

/**
 * Save category refId map to localStorage
 */
function saveCategoryRefMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(ENTERPRISE_CATEGORY_MAP_KEY, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save category ref map:', error);
  }
}

/**
 * Resolve enterprise category refId
 * Returns refId or null if user cancels
 */
export async function resolveEnterpriseCategoryRefId(
  apiConfig: APIConfig,
  categoryName: string,
  onPromptRefId: (categoryName: string) => Promise<string | null>
): Promise<string | null> {
  if (!categoryName || categoryName.trim() === '') {
    return null;
  }

  const map = loadCategoryRefMap();
  const newKey = normalizeCategoryKey(categoryName);
  const legacyKey = normalizeCategoryKeyLegacy(categoryName);

  // Try new key first
  if (map[newKey]) {
    return map[newKey];
  }

  // Try legacy key (for backward compatibility)
  if (map[legacyKey] && legacyKey !== newKey) {
    // Migrate to new key
    map[newKey] = map[legacyKey];
    delete map[legacyKey];
    saveCategoryRefMap(map);
    return map[newKey];
  }

  // Category not in map, try to create it
  try {
    const result = await createEnterpriseCategory(apiConfig, categoryName);
    map[newKey] = result.refId;
    saveCategoryRefMap(map);
    return result.refId;
  } catch (error: any) {
    // Check if it's a duplicate/409 error
    if (error?.status === 409 || 
        error?.message?.includes('409') || 
        error?.message?.includes('duplicate') || 
        error?.message?.includes('already exists')) {
      
      // Try to extract refId from error response
      let refId: string | undefined;
      if (error.responseJson) {
        refId = error.responseJson.refId || error.responseJson.data?.refId || error.responseJson.id;
      }
      if (!refId && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          refId = parsed.refId || parsed.data?.refId || parsed.id;
        } catch {
          // Not JSON, ignore
        }
      }

      if (refId) {
        // Save the refId we found
        map[newKey] = refId;
        saveCategoryRefMap(map);
        return refId;
      }

      // Category exists but we don't have refId - prompt user
      const userRefId = await onPromptRefId(categoryName);
      if (userRefId && userRefId.trim()) {
        map[newKey] = userRefId.trim();
        saveCategoryRefMap(map);
        return userRefId.trim();
      }

      // User cancelled or didn't provide refId
      return null;
    }

    // Other error, rethrow
    throw error;
  }
}

/**
 * Upload a single enterprise item
 * Resolves category refId and uploads item
 */
export async function uploadEnterpriseSingleItem(
  apiConfig: APIConfig,
  item: MenuItem,
  defaults: ImportTemplate['defaults'],
  onPromptRefId: (categoryName: string) => Promise<string | null>
): Promise<{ success: boolean; error?: string }> {
  if (!apiConfig.apiKey) {
    return { success: false, error: 'API key (Bearer token) is required' };
  }

  const category = item.category?.trim() || '';

  // Enterprise requires category
  if (!category || category === '') {
    return { 
      success: false, 
      error: 'Missing category; category is required for Enterprise upload' 
    };
  }

  // Resolve category refId
  const categoryRefId = await resolveEnterpriseCategoryRefId(
    apiConfig,
    category,
    onPromptRefId
  );

  if (!categoryRefId) {
    return { 
      success: false, 
      error: `Missing category refId; category "${category}" creation failed or user cancelled` 
    };
  }

  try {
    const payload = generateEnterpriseCatalogJSON(item, defaults);
    await uploadEnterpriseItem(apiConfig, categoryRefId, payload);
    return { success: true };
  } catch (error: any) {
    const errorMessage = error?.message || error?.responseText || 'Network error';
    return { success: false, error: `Failed to upload item: ${errorMessage}` };
  }
}

