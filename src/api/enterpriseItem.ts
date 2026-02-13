/**
 * Enterprise Item API
 * Upload items to enterprise categories
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { EnterpriseCatalogAPIItem } from './enterpriseJsonGenerator';
import { ENTERPRISE_ITEM_BASE_URL } from './endpoints';

/**
 * Build enterprise item upload URL
 * Uses category refId to construct the endpoint
 */
export function buildEnterpriseItemUrl(categoryRefId: string): string {
  return `${ENTERPRISE_ITEM_BASE_URL}/${categoryRefId}/item`;
}

/**
 * Upload an enterprise item to a category
 */
export async function uploadEnterpriseItem(
  apiConfig: APIConfig,
  categoryRefId: string,
  payload: EnterpriseCatalogAPIItem
): Promise<any> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }

  const headers = buildHeaders(apiConfig);
  const url = buildEnterpriseItemUrl(categoryRefId);

  const response = await postJSON<any>(url, payload, headers);
  return response.data;
}

