/**
 * Location Modifiers API
 * Add modifiers to location modifier types
 * NOTE: Location API can only add ONE modifier per request
 */
import { postJSON } from './httpClient';
import { buildHeaders, APIConfig } from './headers';
import { LOCATION_MODIFIERS_BASE_URL } from './endpoints';

export interface LocationModifierPayload {
  name: string;
  description: string;
  dietType: string;
  price: number; // Location API uses numeric price, not string
  currency: string;
  ingredients: any[];
  images: {
    squaredImage: null;
    originalImage: null;
    largeImage: null;
  };
}

export interface LocationModifiersRequest {
  modifiers: LocationModifierPayload[];
}

/**
 * Add a modifier to a location modifier type
 * NOTE: Location API constraint - only ONE modifier per request
 */
export async function addLocationModifier(
  apiConfig: APIConfig,
  modifierTypeId: string,
  modifier: LocationModifierPayload
): Promise<any> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }
  if (!apiConfig.restaurantRefId) {
    throw new Error('Restaurant Ref ID is required for location modifier upload');
  }
  if (!modifierTypeId) {
    throw new Error('Modifier type ID is required');
  }

  const headers = buildHeaders(apiConfig);
  const url = `${LOCATION_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`;
  const body: LocationModifiersRequest = { modifiers: [modifier] }; // Only one modifier

  const response = await postJSON<any>(url, body, headers);
  return response.data;
}

/**
 * Convert modifier to Location Modifier Payload
 * Location API uses numeric price (not string) and requires currency "USD"
 */
export function convertModifierToLocationPayload(
  modifier: { name: string; price?: number },
  currency: string = 'USD'
): LocationModifierPayload {
  let price: number;
  if (typeof modifier.price === 'number') {
    price = isNaN(modifier.price) || !isFinite(modifier.price) ? 0 : modifier.price;
  } else {
    const parsed = parseFloat(String(modifier.price || '0'));
    price = isNaN(parsed) ? 0 : parsed;
  }
  
  // Ensure non-negative
  if (price < 0) {
    price = 0;
  }

  return {
    name: String(modifier.name || '').trim(),
    description: '',
    dietType: '',
    price: price, // Numeric, not string
    currency: currency || 'USD',
    ingredients: [],
    images: {
      squaredImage: null,
      originalImage: null,
      largeImage: null,
    },
  };
}

