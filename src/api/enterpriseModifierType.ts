/**
 * Enterprise Modifier Type API
 * Create enterprise modifier types (groups) and capture IDs
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { ENTERPRISE_MODIFIER_TYPE_ENDPOINT } from './endpoints';

export interface EnterpriseModifierTypeResponse {
  refId?: string;
  id?: string;
  data?: {
    refId?: string;
    id?: string;
  };
  [key: string]: any; // Allow other fields
}

/**
 * Create an enterprise modifier type (group)
 * Returns the id from the response
 * Throws if modifier type creation fails or id is missing
 */
export async function createEnterpriseModifierType(
  apiConfig: APIConfig,
  groupName: string
): Promise<{ id: string }> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }

  const headers = buildHeaders(apiConfig);
  const body = { name: groupName };

  try {
    const response = await postJSON<EnterpriseModifierTypeResponse>(
      ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
      body,
      headers
    );

    // Extract id from response
    // Response might be { refId: "..." } or { id: "..." } or { data: { refId: "..." } } or similar
    let id: string | undefined;
    
    if (response.data) {
      if (typeof response.data === 'object') {
        id = (response.data as any).refId || 
             (response.data as any).id || 
             (response.data as any).data?.refId || 
             (response.data as any).data?.id;
      }
    }

    if (!id) {
      // Try to find id in nested structure using regex
      const dataStr = JSON.stringify(response.data);
      const idMatch = dataStr.match(/"refId"\s*:\s*"([^"]+)"/i) || 
                      dataStr.match(/"id"\s*:\s*"([^"]+)"/i);
      if (idMatch) {
        id = idMatch[1];
      }
    }

    if (!id) {
      throw new Error(`Modifier type created but id not found in response: ${JSON.stringify(response.data)}`);
    }

    return { id };
  } catch (error: any) {
    // Check if it's a duplicate modifier type error (409 or similar)
    if (error?.status === 409 || error?.message?.includes('409') || 
        error?.message?.includes('duplicate') || error?.message?.includes('already exists')) {
      // Try to extract id from error response if available
      let id: string | undefined;
      if (error.responseJson) {
        id = error.responseJson.refId || 
             error.responseJson.id || 
             error.responseJson.data?.refId || 
             error.responseJson.data?.id;
      }
      if (!id && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          id = parsed.refId || 
               parsed.id || 
               parsed.data?.refId || 
               parsed.data?.id;
        } catch {
          // Not JSON, ignore
        }
      }
      
      if (id) {
        // Return the id even though it was a duplicate error
        return { id };
      }
      
      throw new Error(`Modifier type "${groupName}" already exists. Please check existing modifier types or use a different name. If you need to use this name, you may need to resolve the conflict manually in the RMS system.`);
    }
    
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Failed to create modifier type: ${String(error)}`);
  }
}

