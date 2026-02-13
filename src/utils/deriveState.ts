/**
 * State Derivation Utilities
 * Pure functions to derive section state from parsed sheet data
 */
import { RawRow, MenuItem, ImportTemplate, SchemaMapping } from '../types';
import { inferSchema } from '../inference/schemaInference';
import { normalizeRows } from '../normalizers/normalizationEngine';
import { validateMenuItems } from '../validators/validationEngine';
import { generateAllCategoryJSON } from '../api/categoryGenerator';
import { extractModifierGroupsFromMenuItems } from './modifierExtraction';

/**
 * Default values for normalization
 */
const DEFAULT_VALUES: ImportTemplate['defaults'] = {
  currency: 'USD',
  availabilitySettings: ['POS', 'MA', 'Kiosk', 'HandHeld', 'WOO', '3RD_PARTY'],
  color: '#ffffff',
  taxSetting: { value: false, forAllOrders: false, deliveryAndTakeout: false },
};

/**
 * Derive menu items from parsed sheet data
 * Re-runs inference, normalization, and validation
 */
export function deriveMenuItems(
  headers: string[],
  rows: RawRow[],
  existingDefaults?: ImportTemplate['defaults']
): MenuItem[] {
  if (!headers || headers.length === 0 || !rows || rows.length === 0) {
    return [];
  }

  // 1. Run inference
  const inferences = inferSchema(headers, rows);
  
  // 2. Convert inferences to SchemaMapping format
  const schemaMapping: SchemaMapping = {};
  inferences.forEach((inf) => {
    schemaMapping[inf.columnName] = {
      canonicalField: inf.inferredField,
      confidence: inf.confidence,
      reasoning: inf.reasoning,
    };
  });

  // 3. Normalize with defaults
  const defaults = existingDefaults || DEFAULT_VALUES;
  const normalizedItems = normalizeRows(rows, headers, schemaMapping, defaults);
  
  // 4. Run validation and attach errors/warnings
  const validationResult = validateMenuItems(normalizedItems);
  const itemsWithValidation = normalizedItems.map((item, index) => {
    const itemErrors = validationResult.errors.filter(e => e.rowIndex === index);
    const itemWarnings = validationResult.warnings.filter(w => w.rowIndex === index);
    return {
      ...item,
      errors: itemErrors.map(e => e.message),
      warnings: itemWarnings.map(w => w.message),
    };
  });

  return itemsWithValidation;
}

/**
 * Derive categories from menu items
 * Uses the same logic as CategoriesSection
 */
export function deriveCategories(items: MenuItem[]): Array<{ name: string }> {
  if (!items || items.length === 0) {
    return [];
  }
  return generateAllCategoryJSON(items);
}

/**
 * Derive modifier groups from menu items
 * Uses the same logic as ModifiersSection
 */
export function deriveModifierGroups(items: MenuItem[]) {
  if (!items || items.length === 0) {
    return [];
  }
  return extractModifierGroupsFromMenuItems(items);
}

/**
 * Derive schema mapping from headers and rows
 * Used for refresh operations
 */
export function deriveSchemaMapping(headers: string[], rows: RawRow[]): SchemaMapping {
  if (!headers || headers.length === 0 || !rows || rows.length === 0) {
    return {};
  }

  const inferences = inferSchema(headers, rows);
  const schemaMapping: SchemaMapping = {};
  inferences.forEach((inf) => {
    schemaMapping[inf.columnName] = {
      canonicalField: inf.inferredField,
      confidence: inf.confidence,
      reasoning: inf.reasoning,
    };
  });

  return schemaMapping;
}

