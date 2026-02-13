/**
 * Schema Inference Engine
 * Uses heuristics and pattern matching to infer column meanings
 * Enhanced with terminology synonyms for better modifier recognition
 */
import { ColumnInference, CanonicalField, RawRow } from '../types';
import {
  MODIFIER_GROUP_SYNONYMS,
  MODIFIER_ITEM_SYNONYMS,
  MODIFIER_PRICE_SYNONYMS,
  REQUIRED_SYNONYMS,
  MIN_SYNONYMS,
  MAX_SYNONYMS,
} from './terminology';

// Patterns for different field types
const ITEM_NAME_PATTERNS = [
  /^(item|menu\s*item|product|name|title|dish|food\s*item)$/i,
  /^(item\s*name|product\s*name|menu\s*name)$/i,
];

const PRICE_PATTERNS = [
  /^(price|cost|amount|rate|value)$/i,
  /^(item\s*price|product\s*price|menu\s*price)$/i,
  /^\$|price|cost/i,
];

const CATEGORY_PATTERNS = [
  /^(category|categories|cat|categ)$/i,
  /^(type|types|item\s*type|product\s*type)$/i,
  /^(section|sections|menu\s*section)$/i,
  /^(group|groups|item\s*group|product\s*group)$/i,
  /^(class|classes|classification)$/i,
  /^(department|departments|dept)$/i,
  /^(division|divisions)$/i,
  /^(segment|segments)$/i,
  /^(family|families)$/i,
  /^(line|lines|product\s*line)$/i,
  /^(collection|collections)$/i,
  /^(menu\s*group|menu\s*category)$/i,
];

const DESCRIPTION_PATTERNS = [
  /^(description|desc|details|info|notes)$/i,
  /^(item\s*description|product\s*description)$/i,
];

// Build patterns from terminology synonyms
const MODIFIER_GROUP_PATTERNS = [
  // Exact patterns
  ...MODIFIER_GROUP_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  // Partial patterns
  ...MODIFIER_GROUP_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

const MODIFIER_NAME_PATTERNS = [
  // Exact patterns
  ...MODIFIER_ITEM_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  // With "name" suffix
  ...MODIFIER_ITEM_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*name$`, 'i')),
  // Partial patterns
  ...MODIFIER_ITEM_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

const MODIFIER_PRICE_PATTERNS = [
  // Exact patterns
  ...MODIFIER_PRICE_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  // With modifier prefix
  ...MODIFIER_ITEM_SYNONYMS.flatMap(itemSyn => 
    MODIFIER_PRICE_SYNONYMS.map(priceSyn => 
      new RegExp(`^${itemSyn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*${priceSyn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
    )
  ),
  // Partial patterns
  ...MODIFIER_PRICE_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

const REQUIRED_PATTERNS = [
  ...REQUIRED_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  ...REQUIRED_SYNONYMS.map(syn => new RegExp(`^is\\s*${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  ...REQUIRED_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

const MIN_SELECTION_PATTERNS = [
  ...MIN_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  ...MIN_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

const MAX_SELECTION_PATTERNS = [
  ...MAX_SYNONYMS.map(syn => new RegExp(`^${syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')),
  ...MAX_SYNONYMS.map(syn => new RegExp(syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
];

/**
 * Calculate confidence score based on pattern matching
 */
function calculateConfidence(
  columnName: string,
  patterns: RegExp[]
): { confidence: number; matchedPattern: string } {
  const normalized = columnName.trim().toLowerCase();
  
  for (const pattern of patterns) {
    if (pattern.test(normalized)) {
      return { confidence: 0.9, matchedPattern: pattern.source };
    }
  }
  
  // Check for partial matches
  for (const pattern of patterns) {
    const patternStr = pattern.source.replace(/[^a-z\s]/gi, '');
    if (normalized.includes(patternStr.toLowerCase())) {
      return { confidence: 0.65, matchedPattern: pattern.source };
    }
  }
  
  return { confidence: 0, matchedPattern: '' };
}

/**
 * Infer field type from column name
 */
function inferFieldFromName(columnName: string): {
  field: CanonicalField;
  confidence: number;
  reasoning: string;
} {
  // Check item name
  const itemNameMatch = calculateConfidence(columnName, ITEM_NAME_PATTERNS);
  if (itemNameMatch.confidence > 0.6) {
    return {
      field: 'itemName',
      confidence: itemNameMatch.confidence,
      reasoning: `Column name matches item name patterns (${itemNameMatch.matchedPattern})`,
    };
  }
  
  // Check price
  const priceMatch = calculateConfidence(columnName, PRICE_PATTERNS);
  if (priceMatch.confidence > 0.6) {
    return {
      field: 'itemPrice',
      confidence: priceMatch.confidence,
      reasoning: `Column name matches price patterns (${priceMatch.matchedPattern})`,
    };
  }
  
  // Check category - lower threshold to catch more variations
  const categoryMatch = calculateConfidence(columnName, CATEGORY_PATTERNS);
  if (categoryMatch.confidence > 0.5) {
    return {
      field: 'itemCategory',
      confidence: categoryMatch.confidence,
      reasoning: `Column name matches category patterns (${categoryMatch.matchedPattern})`,
    };
  }
  
  // Check description
  const descMatch = calculateConfidence(columnName, DESCRIPTION_PATTERNS);
  if (descMatch.confidence > 0.6) {
    return {
      field: 'itemDescription',
      confidence: descMatch.confidence,
      reasoning: `Column name matches description patterns (${descMatch.matchedPattern})`,
    };
  }
  
  // Check modifier group
  const modGroupMatch = calculateConfidence(columnName, MODIFIER_GROUP_PATTERNS);
  if (modGroupMatch.confidence > 0.6) {
    return {
      field: 'modifierGroupName',
      confidence: modGroupMatch.confidence,
      reasoning: `Column name matches modifier group patterns (${modGroupMatch.matchedPattern})`,
    };
  }
  
  // Check modifier name
  const modNameMatch = calculateConfidence(columnName, MODIFIER_NAME_PATTERNS);
  if (modNameMatch.confidence > 0.6) {
    return {
      field: 'modifierName',
      confidence: modNameMatch.confidence,
      reasoning: `Column name matches modifier name patterns (${modNameMatch.matchedPattern})`,
    };
  }
  
  // Check modifier price
  const modPriceMatch = calculateConfidence(columnName, MODIFIER_PRICE_PATTERNS);
  if (modPriceMatch.confidence > 0.6) {
    return {
      field: 'modifierPrice',
      confidence: modPriceMatch.confidence,
      reasoning: `Column name matches modifier price patterns (${modPriceMatch.matchedPattern})`,
    };
  }
  
  // Check required
  const requiredMatch = calculateConfidence(columnName, REQUIRED_PATTERNS);
  if (requiredMatch.confidence > 0.6) {
    return {
      field: 'modifierRequired',
      confidence: requiredMatch.confidence,
      reasoning: `Column name matches required patterns (${requiredMatch.matchedPattern})`,
    };
  }
  
  // Check min selection
  const minMatch = calculateConfidence(columnName, MIN_SELECTION_PATTERNS);
  if (minMatch.confidence > 0.6) {
    return {
      field: 'minSelection',
      confidence: minMatch.confidence,
      reasoning: `Column name matches min selection patterns (${minMatch.matchedPattern})`,
    };
  }
  
  // Check max selection
  const maxMatch = calculateConfidence(columnName, MAX_SELECTION_PATTERNS);
  if (maxMatch.confidence > 0.6) {
    return {
      field: 'maxSelection',
      confidence: maxMatch.confidence,
      reasoning: `Column name matches max selection patterns (${maxMatch.matchedPattern})`,
    };
  }
  
  // Default to ignore
  return {
    field: 'ignore',
    confidence: 0.5,
    reasoning: 'No clear pattern match found',
  };
}

/**
 * Column statistics computed from data
 */
interface ColumnStats {
  nonEmptyCount: number;
  numericRatio: number; // Ratio of values parseable as number or currency
  avgTextLength: number; // Average text length of non-empty values
  uniquenessRatio: number; // #unique / #non-empty
}

/**
 * Compute column statistics from first N rows
 */
function computeColumnStats(
  columnName: string,
  rows: RawRow[],
  sampleSize: number = 50
): ColumnStats {
  const sampleRows = rows.slice(0, sampleSize);
  const values = sampleRows
    .map((row) => row[columnName])
    .filter((v) => v !== null && v !== undefined && v !== '');
  
  const nonEmptyCount = values.length;
  
  if (nonEmptyCount === 0) {
    return {
      nonEmptyCount: 0,
      numericRatio: 0,
      avgTextLength: 0,
      uniquenessRatio: 0,
    };
  }
  
  // Calculate numeric ratio (values parseable as number or currency)
  let numericCount = 0;
  let totalTextLength = 0;
  const uniqueValues = new Set<string>();
  
  values.forEach((v) => {
    const str = String(v).trim();
    if (str === '') return;
    
    // Check if numeric (including currency)
    const numStr = str.replace(/[$,€£¥]/g, '').trim();
    const num = parseFloat(numStr);
    if (!isNaN(num) && isFinite(num)) {
      numericCount++;
    }
    
    // Calculate text length
    totalTextLength += str.length;
    
    // Track unique values (case-insensitive)
    uniqueValues.add(str.toLowerCase());
  });
  
  const numericRatio = numericCount / nonEmptyCount;
  const avgTextLength = totalTextLength / nonEmptyCount;
  const uniquenessRatio = uniqueValues.size / nonEmptyCount;
  
  return {
    nonEmptyCount,
    numericRatio,
    avgTextLength,
    uniquenessRatio,
  };
}

/**
 * Analyze column data to improve inference
 * Enhanced with modifier-specific data analysis
 */
function analyzeColumnData(
  columnName: string,
  rows: RawRow[],
  headers: string[]
): { confidenceBoost: number; additionalReasoning: string } {
  const columnIndex = headers.indexOf(columnName);
  if (columnIndex === -1) return { confidenceBoost: 0, additionalReasoning: '' };
  
  const values = rows
    .map((row) => row[columnName])
    .filter((v) => v !== null && v !== undefined && v !== '')
    .slice(0, 50); // Sample first 50 rows for better analysis
  
  if (values.length === 0) {
    return { confidenceBoost: -0.1, additionalReasoning: 'Column appears empty' };
  }
  
  const normalizedColumnName = columnName.toLowerCase();
  
  // Check if values look like prices (numbers, currency symbols)
  const priceLike = values.every((v) => {
    const str = String(v);
    return /^\$?\d+\.?\d*$/.test(str) || !isNaN(parseFloat(str));
  });
  
  if (priceLike && (normalizedColumnName.includes('price') || normalizedColumnName.includes('cost'))) {
    return { confidenceBoost: 0.1, additionalReasoning: 'Values appear to be numeric prices' };
  }
  
  // Check if values are boolean-like
  const booleanLike = values.every((v) => {
    const str = String(v).toLowerCase();
    return ['yes', 'no', 'true', 'false', '1', '0', 'y', 'n'].includes(str);
  });
  
  if (booleanLike && (normalizedColumnName.includes('required') || normalizedColumnName.includes('mandatory'))) {
    return { confidenceBoost: 0.1, additionalReasoning: 'Values appear to be boolean (required/optional)' };
  }
  
  // Modifier-specific analysis
  const uniqueValues = new Set(values.map(v => String(v).toLowerCase().trim()));
  const uniquenessRatio = uniqueValues.size / values.length;
  const numericRatio = values.filter(v => {
    const str = String(v).replace(/[$,€£¥]/g, '').trim();
    return !isNaN(parseFloat(str)) && isFinite(parseFloat(str));
  }).length / values.length;
  
  // Check for modifier group name patterns (low uniqueness, repeated values)
  const hasGroupHint = MODIFIER_GROUP_SYNONYMS.some(syn => normalizedColumnName.includes(syn.toLowerCase()));
  if (hasGroupHint) {
    const isTextual = values.some(v => {
      const str = String(v).trim();
      return str.length > 0 && isNaN(parseFloat(str)) && !/^\$/.test(str);
    });
    if (isTextual && uniquenessRatio < 0.5) {
      return {
        confidenceBoost: 0.15,
        additionalReasoning: `Values appear to be modifier groups (${uniqueValues.size} unique values, ${Math.round(uniquenessRatio * 100)}% uniqueness, repeated values)`,
      };
    }
  }
  
  // Check for modifier name patterns (medium uniqueness, mostly text)
  const hasModifierHint = MODIFIER_ITEM_SYNONYMS.some(syn => normalizedColumnName.includes(syn.toLowerCase()));
  if (hasModifierHint) {
    const isTextual = values.some(v => {
      const str = String(v).trim();
      return str.length > 0 && isNaN(parseFloat(str)) && !/^\$/.test(str);
    });
    if (isTextual && uniquenessRatio > 0.3 && uniquenessRatio < 0.9 && numericRatio < 0.3) {
      return {
        confidenceBoost: 0.12,
        additionalReasoning: `Values appear to be modifier names (${uniqueValues.size} unique values, ${Math.round(uniquenessRatio * 100)}% uniqueness, mostly text)`,
      };
    }
  }
  
  // Check for modifier price patterns (high numeric ratio, but often sparse)
  const hasPriceHint = MODIFIER_PRICE_SYNONYMS.some(syn => normalizedColumnName.includes(syn.toLowerCase()));
  if (hasPriceHint && numericRatio >= 0.6) {
    return {
      confidenceBoost: 0.1,
      additionalReasoning: `Values appear to be modifier prices (${Math.round(numericRatio * 100)}% numeric)`,
    };
  }
  
  // Check if values look like categories (textual, repeated values, not numeric)
  const categoryLike = values.some((v) => {
    const str = String(v).trim();
    return str.length > 0 && isNaN(parseFloat(str)) && !/^\$/.test(str);
  });
  
  // If it looks like categories (textual, some repetition) and column name hints at category
  const categoryHints = ['category', 'type', 'section', 'group', 'class', 'department', 'division', 'segment', 'family', 'line', 'collection'];
  const hasCategoryHint = categoryHints.some(hint => normalizedColumnName.includes(hint));
  
  if (categoryLike && hasCategoryHint && uniquenessRatio < 0.8) {
    return { 
      confidenceBoost: 0.15, 
      additionalReasoning: `Values appear to be categories (${uniqueValues.size} unique values in ${values.length} rows, ${Math.round(uniquenessRatio * 100)}% uniqueness)` 
    };
  }
  
  return { confidenceBoost: 0, additionalReasoning: '' };
}

/**
 * Fallback inference based on column data statistics
 * Used when pattern matching fails or has low confidence
 */
function inferFromColumnData(
  headers: string[],
  rows: RawRow[],
  existingInferences: Map<string, ColumnInference>
): Map<string, ColumnInference> {
  const fallbackInferences = new Map<string, ColumnInference>();
  
  // Compute stats for all columns
  const columnStatsMap = new Map<string, ColumnStats>();
  headers.forEach((header) => {
    columnStatsMap.set(header, computeColumnStats(header, rows, 50));
  });
  
  // Find itemName: highest uniquenessRatio among mostly-text columns (numericRatio < 0.3)
  // Prefer avgTextLength between 3 and 60
  let bestNameColumn: string | null = null;
  let bestNameScore = -1;
  
  headers.forEach((header) => {
    const stats = columnStatsMap.get(header)!;
    const existing = existingInferences.get(header);
    
    // Skip if already has high confidence mapping
    if (existing && existing.confidence >= 0.8) return;
    
    // Must be mostly text (numericRatio < 0.3)
    if (stats.numericRatio >= 0.3) return;
    
    // Must have reasonable text length
    if (stats.avgTextLength < 3 || stats.avgTextLength > 60) return;
    
    // Score based on uniqueness and text length preference
    let score = stats.uniquenessRatio * 10;
    
    // Bonus for text length in sweet spot (10-40 chars)
    if (stats.avgTextLength >= 10 && stats.avgTextLength <= 40) {
      score += 2;
    }
    
    if (score > bestNameScore) {
      bestNameScore = score;
      bestNameColumn = header;
    }
  });
  
  if (bestNameColumn) {
    const stats = columnStatsMap.get(bestNameColumn)!;
    fallbackInferences.set(bestNameColumn, {
      columnName: bestNameColumn,
      inferredField: 'itemName',
      confidence: Math.min(0.7, 0.4 + stats.uniquenessRatio * 0.3),
      reasoning: `Fallback inferred from column values: high uniqueness (${(stats.uniquenessRatio * 100).toFixed(1)}%), mostly text (${(stats.numericRatio * 100).toFixed(1)}% numeric), avg length ${stats.avgTextLength.toFixed(1)} chars`,
    });
  }
  
  // Find itemPrice: highest numericRatio column (>=0.6 preferred)
  let bestPriceColumn: string | null = null;
  let bestPriceRatio = -1;
  
  headers.forEach((header) => {
    const stats = columnStatsMap.get(header)!;
    const existing = existingInferences.get(header);
    
    // Skip if already has high confidence mapping
    if (existing && existing.confidence >= 0.8) return;
    
    // Skip if already mapped to itemName
    if (fallbackInferences.get(header)?.inferredField === 'itemName') return;
    
    if (stats.numericRatio > bestPriceRatio && stats.numericRatio >= 0.6) {
      bestPriceRatio = stats.numericRatio;
      bestPriceColumn = header;
    }
  });
  
  if (bestPriceColumn) {
    const stats = columnStatsMap.get(bestPriceColumn)!;
    fallbackInferences.set(bestPriceColumn, {
      columnName: bestPriceColumn,
      inferredField: 'itemPrice',
      confidence: Math.min(0.75, 0.5 + stats.numericRatio * 0.25),
      reasoning: `Fallback inferred from column values: high numeric ratio (${(stats.numericRatio * 100).toFixed(1)}%), ${stats.nonEmptyCount} non-empty values`,
    });
  }
  
  // Find itemCategory: lowest uniquenessRatio among text columns excluding name
  let bestCategoryColumn: string | null = null;
  let bestCategoryScore = Infinity;
  
  headers.forEach((header) => {
    const stats = columnStatsMap.get(header)!;
    const existing = existingInferences.get(header);
    
    // Skip if already has high confidence mapping
    if (existing && existing.confidence >= 0.8) return;
    
    // Skip if already mapped to itemName or itemPrice
    if (fallbackInferences.get(header)?.inferredField === 'itemName' ||
        fallbackInferences.get(header)?.inferredField === 'itemPrice') return;
    
    // Must be mostly text (numericRatio < 0.3)
    if (stats.numericRatio >= 0.3) return;
    
    // Prefer lower uniqueness (more repeated values)
    // Score = uniquenessRatio (lower is better for categories)
    if (stats.uniquenessRatio < bestCategoryScore && stats.uniquenessRatio < 0.7) {
      bestCategoryScore = stats.uniquenessRatio;
      bestCategoryColumn = header;
    }
  });
  
  if (bestCategoryColumn) {
    const stats = columnStatsMap.get(bestCategoryColumn)!;
    fallbackInferences.set(bestCategoryColumn, {
      columnName: bestCategoryColumn,
      inferredField: 'itemCategory',
      confidence: Math.min(0.65, 0.4 + (1 - stats.uniquenessRatio) * 0.25),
      reasoning: `Fallback inferred from column values: low uniqueness (${(stats.uniquenessRatio * 100).toFixed(1)}%, repeated values), mostly text (${(stats.numericRatio * 100).toFixed(1)}% numeric)`,
    });
  }
  
  // Find itemDescription: highest avgTextLength among text columns excluding name/category
  let bestDescColumn: string | null = null;
  let bestDescLength = -1;
  
  headers.forEach((header) => {
    const stats = columnStatsMap.get(header)!;
    const existing = existingInferences.get(header);
    
    // Skip if already has high confidence mapping
    if (existing && existing.confidence >= 0.8) return;
    
    // Skip if already mapped
    if (fallbackInferences.has(header)) return;
    
    // Must be mostly text (numericRatio < 0.3)
    if (stats.numericRatio >= 0.3) return;
    
    // Prefer longer text (descriptions are usually longer)
    if (stats.avgTextLength > bestDescLength && stats.avgTextLength > 20) {
      bestDescLength = stats.avgTextLength;
      bestDescColumn = header;
    }
  });
  
  if (bestDescColumn) {
    const stats = columnStatsMap.get(bestDescColumn)!;
    fallbackInferences.set(bestDescColumn, {
      columnName: bestDescColumn,
      inferredField: 'itemDescription',
      confidence: Math.min(0.6, 0.3 + Math.min(stats.avgTextLength / 100, 0.3)),
      reasoning: `Fallback inferred from column values: long text (avg ${stats.avgTextLength.toFixed(1)} chars), mostly text (${(stats.numericRatio * 100).toFixed(1)}% numeric)`,
    });
  }
  
  return fallbackInferences;
}

/**
 * Infer schema from headers and sample data
 * Uses pattern matching first, then fallback data analysis for missing mappings
 */
export function inferSchema(
  headers: string[],
  rows: RawRow[]
): ColumnInference[] {
  // Normalize headers to avoid empty/duplicate keys from arbitrary CSVs.
  let safeHeaders = (headers || []).map((header, index) => {
    const trimmed = String(header ?? '').trim();
    return trimmed || `Column_${index + 1}`;
  });

  const seenHeaders = new Set<string>();
  safeHeaders = safeHeaders.map((header) => {
    let candidate = header;
    let suffix = 1;
    while (seenHeaders.has(candidate)) {
      candidate = `${header}_${suffix}`;
      suffix += 1;
    }
    seenHeaders.add(candidate);
    return candidate;
  });

  if (safeHeaders.length === 0 && rows.length > 0) {
    safeHeaders = Object.keys(rows[0]).map((header, index) => {
      const trimmed = String(header ?? '').trim();
      return trimmed || `Column_${index + 1}`;
    });
  }

  if (safeHeaders.length === 0) {
    return [];
  }

  // First pass: pattern-based inference
  const patternInferences: ColumnInference[] = [];
  const patternInferenceMap = new Map<string, ColumnInference>();
  
  for (const header of safeHeaders) {
    const nameInference = inferFieldFromName(header);
    const dataAnalysis = analyzeColumnData(header, rows, safeHeaders);
    
    const finalConfidence = Math.min(
      1.0,
      Math.max(0, nameInference.confidence + dataAnalysis.confidenceBoost)
    );
    
    const reasoning = `${nameInference.reasoning}. ${dataAnalysis.additionalReasoning}`.trim();
    
    const inference: ColumnInference = {
      columnName: header,
      inferredField: nameInference.field,
      confidence: finalConfidence,
      reasoning,
    };
    
    patternInferences.push(inference);
    patternInferenceMap.set(header, inference);
  }
  
  // Second pass: fallback inference from column data
  // Only fills in missing canonical fields or low-confidence mappings
  const fallbackInferences = inferFromColumnData(safeHeaders, rows, patternInferenceMap);
  
  // Merge results: keep high-confidence pattern matches, use fallback for others
  const mergedInferences: ColumnInference[] = [];
  const usedFields = new Set<CanonicalField>();
  
  // First, add high-confidence pattern matches (>= 0.8)
  patternInferences.forEach((inference) => {
    if (inference.confidence >= 0.8 && inference.inferredField !== 'ignore') {
      mergedInferences.push(inference);
      usedFields.add(inference.inferredField);
    }
  });
  
  // Then, add fallback inferences for fields not yet mapped
  fallbackInferences.forEach((fallback) => {
    // Only use fallback if:
    // 1. The field is not already mapped with high confidence, OR
    // 2. The pattern-based inference was 'ignore' or low confidence
    const patternInference = patternInferenceMap.get(fallback.columnName);
    const shouldUseFallback = 
      !usedFields.has(fallback.inferredField) &&
      (!patternInference || 
       patternInference.confidence < 0.8 || 
       patternInference.inferredField === 'ignore');
    
    if (shouldUseFallback) {
      mergedInferences.push(fallback);
      usedFields.add(fallback.inferredField);
    }
  });

  // Final safety net for arbitrary CSVs:
  // ensure at least one itemName and one itemPrice candidate are available.
  if (!usedFields.has('itemName')) {
    const bestNameHeader = safeHeaders.find((header) => {
      const stats = computeColumnStats(header, rows, 50);
      return stats.nonEmptyCount > 0 && stats.numericRatio < 0.6;
    });
    if (bestNameHeader) {
      mergedInferences.push({
        columnName: bestNameHeader,
        inferredField: 'itemName',
        confidence: 0.45,
        reasoning: 'Safety-net inference: selected as best available text-like identifier column',
      });
      usedFields.add('itemName');
    }
  }

  if (!usedFields.has('itemPrice')) {
    let bestPriceHeader: string | null = null;
    let bestNumericRatio = -1;
    safeHeaders.forEach((header) => {
      const stats = computeColumnStats(header, rows, 50);
      if (stats.numericRatio > bestNumericRatio && stats.numericRatio >= 0.3) {
        bestNumericRatio = stats.numericRatio;
        bestPriceHeader = header;
      }
    });
    if (bestPriceHeader) {
      mergedInferences.push({
        columnName: bestPriceHeader,
        inferredField: 'itemPrice',
        confidence: 0.4,
        reasoning: `Safety-net inference: selected highest numeric-ratio column (${Math.round(bestNumericRatio * 100)}% numeric)`,
      });
      usedFields.add('itemPrice');
    }
  }
  
  // Finally, add remaining columns as 'ignore' if not yet mapped
  safeHeaders.forEach((header) => {
    const alreadyMapped = mergedInferences.some(inf => inf.columnName === header);
    if (!alreadyMapped) {
      const patternInference = patternInferenceMap.get(header);
      mergedInferences.push({
        columnName: header,
        inferredField: 'ignore',
        confidence: patternInference?.confidence || 0.3,
        reasoning: patternInference?.reasoning || 'No clear pattern match or data-based inference found',
      });
    }
  });
  
  // Sort by confidence (highest first)
  return mergedInferences.sort((a, b) => b.confidence - a.confidence);
}




