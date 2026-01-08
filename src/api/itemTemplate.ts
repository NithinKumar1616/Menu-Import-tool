/**
 * Item Template
 * Base template with all constant/default fields for CatalogAPIItem
 * Ensures valid payload structure regardless of input mapping completeness
 */
import { CatalogAPIItem } from '../types';

/**
 * Base item fields with safe defaults
 * Contains all constant/default fields required by the RMS payload shape
 */
export const BASE_ITEM_FIELDS: Omit<CatalogAPIItem, 'name' | 'price' | 'class' | 'description' | 'aliasNames' | 'currency' | 'measurementType' | 'availabilitySettings' | 'color' | 'performedBy' | 'modifierTypes'> = {
  points: null,
  enableInternalOrder: false,
  isTaxFree: false,
  batchOrderCookingStations: [
    {
      _id: '',
      refId: '',
    },
  ],
  isHiddenForMobileApp: false,
  taxOverrides: [],
  taxSetting: {
    value: false,
    forAllOrders: false,
    deliveryAndTakeout: false,
  },
  taxFreeByOrderType: [],
  priceInfo: null,
  images: {
    squaredImage: null,
    originalImage: null,
    largeImage: null,
  },
  ingredients: [],
};

/**
 * Build alias names object from item name
 * All alias fields are set to the same name value
 */
export function buildAliasNames(name: string): CatalogAPIItem['aliasNames'] {
  const trimmedName = String(name || '').trim();
  return {
    kdsName: trimmedName,
    posName: trimmedName,
    shortName: trimmedName,
    onlineName: trimmedName,
  };
}

