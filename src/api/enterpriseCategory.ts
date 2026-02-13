/**
 * Enterprise Category API
 * Create enterprise categories and capture refIds
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { ENTERPRISE_CATEGORY_ENDPOINT } from './endpoints';

export interface EnterpriseCategoryResponse {
  refId: string;
  [key: string]: any; // Allow other fields
}

/**
 * Create an enterprise category
 * Returns the refId from the response
 * Throws if category creation fails or refId is missing
 */
export async function createEnterpriseCategory(
  apiConfig: APIConfig,
  categoryName: string
): Promise<{ refId: string }> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }

  const headers = buildHeaders(apiConfig);
  const body = { name: categoryName };

  try {
    const response = await postJSON<EnterpriseCategoryResponse>(
      ENTERPRISE_CATEGORY_ENDPOINT,
      body,
      headers
    );

    // Extract refId from response
    // Response might be { refId: "..." } or { data: { refId: "..." } } or similar
    let refId: string | undefined;
    
    if (response.data) {
      if (typeof response.data === 'object') {
        refId = (response.data as any).refId || (response.data as any).data?.refId || (response.data as any).id;
      }
    }

    if (!refId) {
      // Try to find refId in nested structure
      const dataStr = JSON.stringify(response.data);
      const refIdMatch = dataStr.match(/"refId"\s*:\s*"([^"]+)"/i) || 
                        dataStr.match(/"id"\s*:\s*"([^"]+)"/i);
      if (refIdMatch) {
        refId = refIdMatch[1];
      }
    }

    if (!refId) {
      throw new Error(`Category created but refId not found in response: ${JSON.stringify(response.data)}`);
    }

    return { refId };
  } catch (error: any) {
    // Extract refId from error response if present (some duplicate responses include it).
    let refId: string | undefined;
    if (error?.responseJson) {
      refId = error.responseJson.refId || error.responseJson.data?.refId || error.responseJson.id;
    }
    if (!refId && error?.responseText) {
      try {
        const parsed = JSON.parse(error.responseText);
        refId = parsed.refId || parsed.data?.refId || parsed.id;
      } catch {
        // Not JSON, ignore
      }
    }

    const duplicateHint = `${error?.message || ''} ${error?.responseText || ''}`.toLowerCase();
    const isDuplicate =
      error?.status === 409 ||
      duplicateHint.includes('duplicate') ||
      duplicateHint.includes('already exists') ||
      duplicateHint.includes('already exist');

    if (isDuplicate) {
      if (refId) {
        return { refId };
      }
      throw new Error(`Category "${categoryName}" already exists. Please check existing categories or use a different name.`);
    }
    
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Failed to create category: ${String(error)}`);
  }
}

