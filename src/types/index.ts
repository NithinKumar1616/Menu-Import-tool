/**
 * Core data types for menu import tool
 */

// Raw parsed data from file
export interface RawRow {
  [columnName: string]: string | number | null | undefined;
}

export interface ParsedFile {
  fileName: string;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheets: SheetData[];
  selectedSheetIndex: number;
}

export interface SheetData {
  name: string;
  rows: RawRow[];
  headers: string[];
}

// Canonical intermediate model
export interface MenuItem {
  name: string;
  description?: string;
  price: number;
  category?: string;
  modifierGroups: ModifierGroup[];
  // Traceability metadata
  sourceRowIds: number[]; // Original row indices from file
  warnings: string[]; // Non-blocking issues
  errors: string[]; // Blocking issues that prevent upload
  inferenceMetadata?: {
    // How this item was inferred
    confidence: number;
    reasoning: string;
  };
}

export interface ModifierGroup {
  name: string;
  required: boolean;
  min: number;
  max: number;
  modifiers: Modifier[];
}

export interface Modifier {
  name: string;
  price: number;
}

// Schema inference types
export type CanonicalField =
  | 'itemName'
  | 'itemPrice'
  | 'itemCategory'
  | 'itemDescription'
  | 'modifierGroupName'
  | 'modifierName'
  | 'modifierPrice'
  | 'modifierRequired'
  | 'minSelection'
  | 'maxSelection'
  | 'ignore';

export interface ColumnInference {
  columnName: string;
  inferredField: CanonicalField;
  confidence: number; // 0-1
  reasoning: string;
}

export interface SchemaMapping {
  [columnName: string]: {
    canonicalField: CanonicalField;
    confidence: number;
    reasoning: string;
    userOverride?: boolean;
  };
}

// API contract types
export interface CatalogAPIItem {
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
  ingredients: any[];
  performedBy: string;
}

export interface CatalogModifierType {
  name: string;
  required: boolean;
  min: number;
  max: number;
  modifiers: CatalogModifier[];
}

export interface CatalogModifier {
  name: string;
  price: string;
}

// Validation types
export interface ValidationError {
  rowIndex: number;
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

// Import template for reuse
export interface ImportTemplate {
  id: string;
  name: string;
  schemaMapping: SchemaMapping;
  defaults: {
    currency: string;
    measurementType: string;
    availabilitySettings: string[];
    color: string;
  };
  createdAt: string;
}

// Upload types
export type UploadScope = 'location' | 'enterprise' | 'both';

export interface CategoryRefMap {
  [normalizedCategoryName: string]: string; // normalized name -> refId
}

export interface UploadLogEntry {
  ts: string; // ISO timestamp
  scope: UploadScope | 'location' | 'enterprise';
  type: 'category' | 'item' | 'modifierType' | 'modifier';
  name: string;
  endpoint: string;
  status: 'success' | 'error';
  httpStatus?: number;
  message?: string;
  responseSnippet?: any;
}

