/**
 * Enterprise Modifiers API
 * Add modifiers to enterprise modifier types
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { ENTERPRISE_MODIFIERS_BASE_URL } from './endpoints';

export interface EnterpriseModifierPayload {
  name: string;
  description: string;
  dietType: string;
  price: string;
  currency: string;
  images: {
    squaredImage: null;
    originalImage: null;
    largeImage: null;
  };
}

export interface EnterpriseModifiersRequest {
  modifiers: EnterpriseModifierPayload[];
}

/**
 * Add modifiers to an enterprise modifier type
 * Can be called multiple times to append more modifiers, or once with many modifiers
 */
export async function addEnterpriseModifiers(
  apiConfig: APIConfig,
  modifierTypeId: string,
  modifiers: EnterpriseModifierPayload[]
): Promise<any> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }
  if (!modifierTypeId) {
    throw new Error('Modifier type ID is required');
  }
  if (!modifiers || modifiers.length === 0) {
    throw new Error('At least one modifier is required');
  }

  const headers = buildHeaders(apiConfig);
  const url = `${ENTERPRISE_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`;
  const body: EnterpriseModifiersRequest = { modifiers };

  const response = await postJSON<any>(url, body, headers);
  return response.data;
}

/**
 * Convert MenuItem Modifier to Enterprise Modifier Payload
 */
export function convertModifierToEnterprisePayload(
  modifier: { name: string; price: number },
  currency: string = 'USD'
): EnterpriseModifierPayload {
  return {
    name: String(modifier.name || '').trim(),
    description: '',
    dietType: '',
    price: typeof modifier.price === 'number' 
      ? modifier.price.toFixed(2) 
      : String(modifier.price || '0.00'),
    currency: currency || 'USD',
    images: {
      squaredImage: null,
      originalImage: null,
      largeImage: null,
    },
  };
}

