/**
 * Validation Engine
 * Detects errors and warnings in normalized menu items
 */
import { MenuItem, ValidationError } from '../types';

export interface ValidationResult {
  errors: ValidationError[];
  warnings: ValidationError[];
  isValid: boolean;
  summary: {
    totalErrors: number;
    totalWarnings: number;
    itemsWithErrors: number;
    itemsWithWarnings: number;
  };
}

/**
 * Validate a single menu item
 * Conversion-first approach: Only blocks on truly critical errors
 */
function validateItem(item: MenuItem, itemIndex: number): {
  errors: ValidationError[];
  warnings: ValidationError[];
} {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  // ERROR (Blocking): Empty item name after trimming
  // This is the only hard blocking error for basic item structure
  if (!item.name || item.name.trim() === '') {
    errors.push({
      rowIndex: itemIndex,
      field: 'name',
      message: 'Menu item name is required and cannot be empty',
      severity: 'error',
    });
  }

  // Warning: Item name is very short
  if (item.name && item.name.trim().length < 3) {
    warnings.push({
      rowIndex: itemIndex,
      field: 'name',
      message: 'Item name is very short (less than 3 characters)',
      severity: 'warning',
    });
  }

  // Warning: Missing or zero price (not blocking)
  if (item.price === 0 || item.price === null || item.price === undefined) {
    warnings.push({
      rowIndex: itemIndex,
      field: 'price',
      message: 'Item price is missing or zero',
      severity: 'warning',
    });
  }

  // ERROR (Blocking): Negative price
  if (item.price < 0) {
    errors.push({
      rowIndex: itemIndex,
      field: 'price',
      message: 'Item price cannot be negative',
      severity: 'error',
    });
  }

  // Warning: Missing category (optional field)
  if (!item.category || item.category.trim() === '') {
    warnings.push({
      rowIndex: itemIndex,
      field: 'category',
      message: 'Item category is missing',
      severity: 'warning',
    });
  }

  // Validate modifier groups (only if they exist)
  // No warning for missing modifier groups - this is a common and valid case
  if (item.modifierGroups && item.modifierGroups.length > 0) {
    item.modifierGroups.forEach((group, groupIndex) => {
      // Warning: Modifier group without name (downgraded from error)
      if (!group.name || group.name.trim() === '') {
        warnings.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].name`,
          message: `Modifier group name is missing`,
          severity: 'warning',
        });
      }

      // Warning: Required group without min (downgraded from error)
      if (group.required && group.min === 0) {
        warnings.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].min`,
          message: `Required modifier group "${group.name || 'unnamed'}" should have min selection >= 1`,
          severity: 'warning',
        });
      }

      // ERROR (Blocking): Min > Max (logical inconsistency)
      if (group.min > group.max) {
        errors.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].selection`,
          message: `Modifier group "${group.name || 'unnamed'}" has min (${group.min}) greater than max (${group.max})`,
          severity: 'error',
        });
      }

      // Warning: Max is very high (might be unintentional)
      if (group.max > 100) {
        warnings.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].max`,
          message: `Modifier group "${group.name || 'unnamed'}" has a very high max selection (${group.max})`,
          severity: 'warning',
        });
      }

      // Warning: Modifier group without modifiers (downgraded from error)
      if (group.modifiers.length === 0) {
        warnings.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].modifiers`,
          message: `Modifier group "${group.name || 'unnamed'}" has no modifiers`,
          severity: 'warning',
        });
      }

      // Validate individual modifiers
      group.modifiers.forEach((modifier, modIndex) => {
        // Warning: Modifier without name (downgraded from error)
        if (!modifier.name || modifier.name.trim() === '') {
          warnings.push({
            rowIndex: itemIndex,
            field: `modifierGroup[${groupIndex}].modifier[${modIndex}].name`,
            message: `Modifier in group "${group.name || 'unnamed'}" is missing a name`,
            severity: 'warning',
          });
        }

        // Warning: Modifier with negative price
        if (modifier.price < 0) {
          warnings.push({
            rowIndex: itemIndex,
            field: `modifierGroup[${groupIndex}].modifier[${modIndex}].price`,
            message: `Modifier "${modifier.name || 'unnamed'}" in group "${group.name || 'unnamed'}" has negative price`,
            severity: 'warning',
          });
        }

        // Warning: Very expensive modifier (might be data error)
        if (modifier.price > 1000) {
          warnings.push({
            rowIndex: itemIndex,
            field: `modifierGroup[${groupIndex}].modifier[${modIndex}].price`,
            message: `Modifier "${modifier.name || 'unnamed'}" has a very high price (${modifier.price})`,
            severity: 'warning',
          });
        }
      });

      // Warning: Duplicate modifier names in same group
      const modifierNames = group.modifiers.map((m) => m.name.toLowerCase().trim());
      const duplicates = modifierNames.filter(
        (name, index) => modifierNames.indexOf(name) !== index
      );
      if (duplicates.length > 0) {
        warnings.push({
          rowIndex: itemIndex,
          field: `modifierGroup[${groupIndex}].modifiers`,
          message: `Modifier group "${group.name || 'unnamed'}" has duplicate modifier names: ${[...new Set(duplicates)].join(', ')}`,
          severity: 'warning',
        });
      }
    });
  }

  return { errors, warnings };
}

/**
 * Main validation function
 * Conversion-first approach: isValid means "no blocking errors"
 * Only truly critical errors block upload (empty name, negative price, logical inconsistencies)
 */
export function validateMenuItems(items: MenuItem[]): ValidationResult {
  const allErrors: ValidationError[] = [];
  const allWarnings: ValidationError[] = [];
  const itemsWithErrors = new Set<number>();
  const itemsWithWarnings = new Set<number>();

  items.forEach((item, index) => {
    const { errors, warnings } = validateItem(item, index);

    if (errors.length > 0) {
      itemsWithErrors.add(index);
      allErrors.push(...errors);
    }

    if (warnings.length > 0) {
      itemsWithWarnings.add(index);
      allWarnings.push(...warnings);
    }
  });

  // isValid means "no blocking errors" - warnings don't block upload
  return {
    errors: allErrors,
    warnings: allWarnings,
    isValid: allErrors.length === 0, // Only blocking errors prevent upload
    summary: {
      totalErrors: allErrors.length,
      totalWarnings: allWarnings.length,
      itemsWithErrors: itemsWithErrors.size,
      itemsWithWarnings: itemsWithWarnings.size,
    },
  };
}




