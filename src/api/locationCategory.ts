/**
 * Location Category API
 * Create location categories and capture refIds/groupIds
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { LOCATION_CATEGORY_ENDPOINT } from './endpoints';

export interface LocationCategoryResponse {
  refId?: string;
  id?: string;
  groupId?: string;
  data?: {
    refId?: string;
    id?: string;
    groupId?: string;
  };
  [key: string]: any; // Allow other fields
}

/**
 * Create a location category
 * Returns the category identifier (refId, id, or groupId) from the response
 * Throws if category creation fails or identifier is missing
 */
export async function createLocationCategory(
  apiConfig: APIConfig,
  categoryName: string
): Promise<{ categoryId: string }> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }
  if (!apiConfig.restaurantRefId) {
    throw new Error('Restaurant Ref ID is required for location category creation');
  }

  const headers = buildHeaders(apiConfig);
  const body = { name: categoryName };

  try {
    const response = await postJSON<LocationCategoryResponse>(
      LOCATION_CATEGORY_ENDPOINT,
      body,
      headers
    );

    // Extract category identifier from response
    // Try multiple possible field names: refId, id, groupId
    let categoryId: string | undefined;
    
    if (response.data) {
      if (typeof response.data === 'object') {
        // Try direct fields
        categoryId = (response.data as any).refId || 
                     (response.data as any).id || 
                     (response.data as any).groupId;
        
        // Try nested data object
        if (!categoryId && (response.data as any).data) {
          categoryId = (response.data as any).data.refId || 
                       (response.data as any).data.id || 
                       (response.data as any).data.groupId;
        }
      }
    }

    if (!categoryId) {
      // Try to find identifier in nested structure using regex
      const dataStr = JSON.stringify(response.data);
      const idMatch = dataStr.match(/"refId"\s*:\s*"([^"]+)"/i) || 
                      dataStr.match(/"id"\s*:\s*"([^"]+)"/i) ||
                      dataStr.match(/"groupId"\s*:\s*"([^"]+)"/i);
      if (idMatch) {
        categoryId = idMatch[1];
      }
    }

    if (!categoryId) {
      throw new Error(`Category created but identifier not found in response: ${JSON.stringify(response.data)}`);
    }

    return { categoryId };
  } catch (error: any) {
    // Check if it's a duplicate category error (409 or similar)
    if (error?.status === 409 || error?.message?.includes('409') || 
        error?.message?.includes('duplicate') || error?.message?.includes('already exists')) {
      // Try to extract identifier from error response if available
      let categoryId: string | undefined;
      if (error.responseJson) {
        categoryId = error.responseJson.refId || 
                     error.responseJson.id || 
                     error.responseJson.groupId ||
                     error.responseJson.data?.refId ||
                     error.responseJson.data?.id ||
                     error.responseJson.data?.groupId;
      }
      if (!categoryId && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          categoryId = parsed.refId || 
                       parsed.id || 
                       parsed.groupId ||
                       parsed.data?.refId ||
                       parsed.data?.id ||
                       parsed.data?.groupId;
        } catch {
          // Not JSON, ignore
        }
      }
      
      if (categoryId) {
        // Return the identifier even though it was a duplicate error
        return { categoryId };
      }
      
      throw new Error(`Category "${categoryName}" already exists. Please check existing categories or use a different name.`);
    }
    
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Failed to create category: ${String(error)}`);
  }
}

