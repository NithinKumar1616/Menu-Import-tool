/**
 * Location Item API
 * Upload items to location groups
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { CatalogAPIItem } from '../types';
import { LOCATION_ITEM_BASE_URL } from './endpoints';

/**
 * Build location item upload URL using categoryId
 * Pattern: /catalog/api/v1/client/location/groups/{categoryId}/item
 * 
 * Note: Location uses /groups/{categoryId}/item (not /groups/categories/{categoryId}/item like enterprise)
 */
export function buildLocationItemUrl(categoryId: string): string {
  return `${LOCATION_ITEM_BASE_URL}/${categoryId}/item`;
}

/**
 * Build location item upload URL (legacy - for backward compatibility)
 * Extracts groupId from endpoint or uses provided groupId
 */
export function buildLocationItemUrlLegacy(endpoint: string, groupId?: string): string {
  if (groupId) {
    // If groupId is provided, construct URL
    return `${LOCATION_ITEM_BASE_URL}/${groupId}/item`;
  }
  // Otherwise use the endpoint as-is (may already contain groupId)
  return endpoint;
}

/**
 * Upload a location item using categoryId
 * Uses category-specific endpoint (like enterprise does)
 */
export async function uploadLocationItem(
  apiConfig: APIConfig,
  categoryId: string,
  payload: CatalogAPIItem
): Promise<any> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }
  if (!categoryId) {
    throw new Error('Category ID is required for location item upload');
  }

  // Debug: Log the class (category) value being used in the payload
  console.log(`[Location Upload] Item "${payload.name}" - class (category): "${payload.class}", categoryId: "${categoryId}"`);

  const headers = buildHeaders(apiConfig);
  const url = buildLocationItemUrl(categoryId);

  const response = await postJSON<any>(url, payload, headers);
  return response.data;
}

/**
 * Upload a location item (legacy - for backward compatibility)
 * Uses the existing endpoint pattern from apiConfig
 */
export async function uploadLocationItemLegacy(
  apiConfig: APIConfig,
  payload: CatalogAPIItem
): Promise<any> {
  if (!apiConfig.endpoint) {
    throw new Error('Location endpoint is required');
  }
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }

  // Debug: Log the class (category) value being used in the payload
  console.log(`[Location Upload Legacy] Item "${payload.name}" - class (category): "${payload.class}"`);

  const headers = buildHeaders(apiConfig);
  const url = apiConfig.endpoint; // Use endpoint from config (contains groupId)

  const response = await postJSON<any>(url, payload, headers);
  return response.data;
}

