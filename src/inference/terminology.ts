/**
 * Terminology Dictionary
 * Synonyms and alternative terms for modifier-related fields
 * Helps recognize modifiers even when Excel uses non-standard terminology
 */

/**
 * Synonyms for modifier group names
 * Column headers containing these terms should map to 'modifierGroupName'
 */
export const MODIFIER_GROUP_SYNONYMS: string[] = [
  'modifier group',
  'modifier set',
  'option group',
  'option set',
  'add-on group',
  'addon group',
  'add on group',
  'topping group',
  'choices',
  'customizations',
  'customization group',
  'selection group',
  'choice group',
  'extra group',
  'upgrade group',
  'substitution group',
  'modifier type',
  'option type',
];

/**
 * Synonyms for modifier item names
 * Column headers containing these terms should map to 'modifierName'
 */
export const MODIFIER_ITEM_SYNONYMS: string[] = [
  'modifier',
  'option',
  'choice',
  'selection',
  'add-on',
  'addon',
  'add on',
  'extra',
  'topping',
  'upgrade',
  'substitute',
  'substitution',
  'customization',
  'add',
  'include',
  'with',
];

/**
 * Synonyms for modifier price
 * Column headers containing these terms should map to 'modifierPrice'
 */
export const MODIFIER_PRICE_SYNONYMS: string[] = [
  'modifier price',
  'option price',
  'add-on price',
  'addon price',
  'add on price',
  'extra price',
  'topping price',
  'upcharge',
  'price',
  'cost',
  'charge',
  'fee',
  'additional price',
  'extra cost',
];

/**
 * Synonyms for required/mandatory
 * Column headers containing these terms should map to 'modifierRequired'
 */
export const REQUIRED_SYNONYMS: string[] = [
  'required',
  'mandatory',
  'must',
  'choose',
  'select',
  'needed',
  'obligatory',
];

/**
 * Synonyms for minimum selection
 * Column headers containing these terms should map to 'minSelection'
 */
export const MIN_SYNONYMS: string[] = [
  'min',
  'minimum',
  'min selection',
  'min choice',
  'at least',
  'choose at least',
  'select at least',
  'minimum required',
];

/**
 * Synonyms for maximum selection
 * Column headers containing these terms should map to 'maxSelection'
 */
export const MAX_SYNONYMS: string[] = [
  'max',
  'maximum',
  'max selection',
  'max choice',
  'up to',
  'choose up to',
  'select up to',
  'maximum allowed',
];

