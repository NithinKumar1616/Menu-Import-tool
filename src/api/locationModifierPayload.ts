/**
 * Location Modifier Payload Generator
 * Builds payloads for Location modifier type and modifier API calls
 */

/**
 * Build Location modifier type payload
 */
export function buildLocationModifierTypePayload(groupName: string): { name: string } {
  return {
    name: String(groupName || '').trim(),
  };
}

/**
 * Build Location modifier payload (single modifier)
 * Location API uses numeric price (not string) and requires currency "USD"
 */
export function buildLocationModifierPayload(
  modifier: { name: string; price?: number }
): {
  modifiers: Array<{
    name: string;
    description: string;
    dietType: string;
    price: number; // Numeric, not string
    currency: string;
    ingredients: any[];
    images: {
      squaredImage: null;
      originalImage: null;
      largeImage: null;
    };
  }>;
} {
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
    modifiers: [{
      name: String(modifier.name || '').trim(),
      description: '',
      dietType: '',
      price: price, // Numeric, not string
      currency: 'USD',
      ingredients: [],
      images: {
        squaredImage: null,
        originalImage: null,
        largeImage: null,
      },
    }],
  };
}

