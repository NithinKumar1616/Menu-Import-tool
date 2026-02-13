/**
 * Enterprise JSON Generator
 * Generates enterprise-level catalog API payloads
 * Enterprise payloads have stricter requirements: name, category (class), and price are mandatory
 */
import { MenuItem, CatalogModifierType } from '../types';
import { BASE_ITEM_FIELDS, buildAliasNames } from './itemTemplate';
import { sanitizeModifierGroups } from './modifierSanitizer';

/**
 * Enterprise Catalog API Item type
 * Matches the enterprise endpoint body structure (no performedBy, no ingredients)
 */
export interface EnterpriseCatalogAPIItem {
  name: string;
  description: string;
  color: string;
  price: string;
  class: string;
  currency: string;
  measurementType: string;
  points: number | null;
  enableInternalOrder: boolean;
  isTaxFree: boolean;
  batchOrderCookingStations: Array<{
    _id: string;
    refId: string;
  }>;
  isHiddenForMobileApp: boolean;
  taxOverrides: any[];
  aliasNames: {
    kdsName: string;
    posName: string;
    shortName: string;
    onlineName: string;
  };
  taxSetting: {
    value: boolean;
    forAllOrders: boolean;
    deliveryAndTakeout: boolean;
  };
  availabilitySettings: string[];
  taxFreeByOrderType: any[];
  priceInfo: any | null;
  modifierTypes: CatalogModifierType[];
  images: {
    squaredImage: string | null;
    originalImage: string | null;
    largeImage: string | null;
  };
}

/**
 * Defaults type for enterprise generator
 */
export interface Defaults {
  currency: string;
  measurementType: string;
  availabilitySettings: string[];
  color: string;
}

/**
 * Validate enterprise item requirements
 * Returns array of human-readable validation issues
 * Empty array means no issues
 */
export function validateEnterpriseItem(item: MenuItem): string[] {
  const issues: string[] = [];
  
  // Check name (mandatory)
  const name = String(item.name || '').trim();
  if (!name || name === '') {
    issues.push('Enterprise requires Name but it is missing');
  }
  
  // Check category/class (mandatory)
  const category = String(item.category || '').trim();
  if (!category || category === '') {
    issues.push('Enterprise requires Category (class) but it is missing');
  }
  
  // Check price (mandatory and must be > 0)
  const price = typeof item.price === 'number' ? item.price : parseFloat(String(item.price || '0'));
  if (isNaN(price) || price <= 0) {
    if (price === 0 || isNaN(price)) {
      issues.push('Enterprise requires Price but it is missing/zero');
    } else {
      issues.push('Enterprise requires Price but it is negative');
    }
  }
  
  return issues;
}

/**
 * Generate enterprise catalog JSON payload
 * Uses same template base values as location generator where applicable
 * Enforces mandatory fields: name, category (class), price
 * Returns payload even if validation fails (with defaults/empty strings)
 */
export function generateEnterpriseCatalogJSON(
  item: MenuItem,
  defaults: Defaults
): EnterpriseCatalogAPIItem {
  // Keep sanitization for parity/debug; item-create endpoint rejects inline modifier type objects.
  // Modifier types and modifiers are uploaded via dedicated endpoints.
  void sanitizeModifierGroups(item.modifierGroups || []);

  // Extract and normalize required fields from item
  // For enterprise, these are mandatory but we'll use defaults if missing
  const itemName = String(item.name || '').trim();
  const itemDescription = String(item.description || '').trim();
  const itemCategory = String(item.category || '').trim();
  
  // Price must be > 0 for enterprise (mandatory)
  let itemPrice: string;
  const priceNum = typeof item.price === 'number' 
    ? item.price 
    : parseFloat(String(item.price || '0'));
  
  if (isNaN(priceNum) || priceNum <= 0) {
    itemPrice = '0.00'; // Default to 0.00 if missing/invalid
  } else {
    itemPrice = priceNum.toFixed(2);
  }

  // Build alias names from item name (mirror the name)
  const aliasNames = buildAliasNames(itemName);

  // Build enterprise payload using template base values
  // Enterprise payload does NOT include performedBy or ingredients
  const enterpriseItem: EnterpriseCatalogAPIItem = {
    // Start with base template fields (excluding performedBy and ingredients)
    points: BASE_ITEM_FIELDS.points,
    enableInternalOrder: BASE_ITEM_FIELDS.enableInternalOrder,
    isTaxFree: BASE_ITEM_FIELDS.isTaxFree,
    batchOrderCookingStations: BASE_ITEM_FIELDS.batchOrderCookingStations,
    isHiddenForMobileApp: BASE_ITEM_FIELDS.isHiddenForMobileApp,
    taxOverrides: BASE_ITEM_FIELDS.taxOverrides,
    taxSetting: BASE_ITEM_FIELDS.taxSetting,
    taxFreeByOrderType: BASE_ITEM_FIELDS.taxFreeByOrderType,
    priceInfo: BASE_ITEM_FIELDS.priceInfo,
    images: BASE_ITEM_FIELDS.images,
    
    // Mandatory fields (use defaults/empty if missing)
    name: itemName || '',
    description: itemDescription || '',
    class: itemCategory || '',
    price: itemPrice,
    
    // Always set alias names
    aliasNames: aliasNames,
    
    // Override with defaults from UI
    currency: String(defaults.currency || 'USD'),
    measurementType: String(defaults.measurementType || 'unit'),
    color: String(defaults.color || '#ffffff'),
    availabilitySettings: Array.isArray(defaults.availabilitySettings) && defaults.availabilitySettings.length > 0
      ? defaults.availabilitySettings
      : [],
    
    // Send no inline modifierTypes for item-create; use dedicated modifier APIs.
    modifierTypes: [],
  };

  return enterpriseItem;
}

