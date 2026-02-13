/**
 * CSV Parser using papaparse
 */
import Papa from 'papaparse';

export interface ParseResult {
  headers: string[];
  rows: Record<string, string | number | null>[];
}

function normalizeCellValue(value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (str === '') return null;

  const normalizedNumeric = str.replace(/[$,]/g, '');
  const parsed = Number(normalizedNumeric);
  if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
    return parsed;
  }

  return str;
}

function countNonEmpty(row: unknown[]): number {
  let count = 0;
  row.forEach((cell) => {
    if (normalizeCellValue(cell) !== null) {
      count += 1;
    }
  });
  return count;
}

function isStringLike(value: unknown): boolean {
  const normalized = normalizeCellValue(value);
  if (normalized === null) return false;
  if (typeof normalized === 'number') return false;
  return /[a-zA-Z]/.test(normalized) || normalized.length > 8;
}

function detectHeaderRow(aoa: unknown[][]): number {
  if (!aoa.length) return 0;

  const maxRowsToScan = Math.min(30, aoa.length);
  let bestRowIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < maxRowsToScan; i++) {
    const row = aoa[i] || [];
    const nonEmpty = row.filter((cell) => normalizeCellValue(cell) !== null);
    if (nonEmpty.length < 2) continue;

    let score = Math.min(nonEmpty.length, 12) * 2;
    const stringLikeCount = nonEmpty.filter(isStringLike).length;
    const numericLikeCount = nonEmpty.length - stringLikeCount;

    if (stringLikeCount > numericLikeCount) {
      score += (stringLikeCount - numericLikeCount) * 3;
    }

    const unique = new Set(nonEmpty.map((cell) => String(cell).trim().toLowerCase()));
    const uniquenessRatio = unique.size / nonEmpty.length;
    score += uniquenessRatio * 10;

    // Prefer earlier rows when scores are close.
    score += (maxRowsToScan - i) * 0.1;

    if (score > bestScore) {
      bestScore = score;
      bestRowIndex = i;
    }
  }

  return bestRowIndex;
}

function processHeaders(headerRow: unknown[]): string[] {
  const headers = headerRow.map((cell, index) => {
    const trimmed = String(cell ?? '').trim();
    return trimmed || `Column_${index + 1}`;
  });

  const seen = new Set<string>();
  return headers.map((header) => {
    let candidate = header;
    let suffix = 1;
    while (seen.has(candidate)) {
      candidate = `${header}_${suffix}`;
      suffix += 1;
    }
    seen.add(candidate);
    return candidate;
  });
}

export function parseCSV(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        if (results.errors.length > 0) {
          console.warn('CSV parsing warnings:', results.errors);
        }

        const aoa = (results.data as unknown[][]).filter((row) => Array.isArray(row));
        if (aoa.length === 0) {
          resolve({ headers: [], rows: [] });
          return;
        }

        const headerRowIndex = detectHeaderRow(aoa);
        const headers = processHeaders(aoa[headerRowIndex] || []);
        const dataRows = aoa.slice(headerRowIndex + 1);

        const rows = dataRows
          .filter((row) => countNonEmpty(row) > 0)
          .map((row) => {
            const rowObj: Record<string, string | number | null> = {};
            headers.forEach((header, index) => {
              rowObj[header] = normalizeCellValue(row[index]);
            });
            return rowObj;
          });

        resolve({ headers, rows });
      },
      error: (error) => {
        reject(new Error(`CSV parsing failed: ${error.message}`));
      },
    });
  });
}




