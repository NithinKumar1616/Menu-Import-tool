/**
 * Modifier Payload Generator
 * Builds payloads for Enterprise modifier type and modifier API calls
 */

/**
 * Normalize price to string format
 * - if undefined/NaN => "0"
 * - if integer 0 => "0"
 * - if has decimals => "2.00" format
 * - if integer > 0 => "2" format (no decimals)
 */
function normalizePriceString(price?: number | string): string {
  if (price === undefined || price === null || price === '') {
    return '0';
  }
  
  let num: number;
  
  if (typeof price === 'string') {
    const trimmed = price.trim();
    if (trimmed === '' || trimmed === '0' || trimmed === '0.00') {
      return '0';
    }
    num = parseFloat(trimmed);
  } else {
    num = price;
  }
  
  if (isNaN(num) || !isFinite(num)) {
    return '0';
  }
  
  if (num === 0) {
    return '0';
  }
  
  // Check if it's an integer (no decimal part)
  if (Number.isInteger(num)) {
    return num.toString();
  }
  
  // Has decimals - format with 2 decimal places
  return num.toFixed(2);
}

/**
 * Build Enterprise modifier type payload
 */
export function buildEnterpriseModifierTypePayload(groupName: string): { name: string } {
  return {
    name: String(groupName || '').trim(),
  };
}

/**
 * Build Enterprise modifiers payload
 */
export function buildEnterpriseModifiersPayload(
  modifiers: Array<{ name: string; price?: number | string }>
): {
  modifiers: Array<{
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
  }>;
} {
  return {
    modifiers: modifiers.map((m) => ({
      name: String(m.name || '').trim(),
      description: '',
      dietType: '',
      price: normalizePriceString(m.price),
      currency: '',
      images: {
        squaredImage: null,
        originalImage: null,
        largeImage: null,
      },
    })),
  };
}

