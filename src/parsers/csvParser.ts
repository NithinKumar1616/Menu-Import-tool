/**
 * CSV Parser using papaparse
 */
import Papa from 'papaparse';

export interface ParseResult {
  headers: string[];
  rows: Record<string, string | number | null>[];
}

export function parseCSV(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
      transform: (value: string) => {
        const trimmed = value.trim();
        // Try to parse as number if it looks like a number
        if (trimmed && !isNaN(trimmed as any) && trimmed !== '') {
          const num = parseFloat(trimmed);
          if (!isNaN(num)) return num;
        }
        return trimmed || null;
      },
      complete: (results) => {
        if (results.errors.length > 0) {
          console.warn('CSV parsing warnings:', results.errors);
        }
        
        const headers = results.meta.fields || [];
        const rows = results.data as Record<string, string | number | null>[];
        
        resolve({ headers, rows });
      },
      error: (error) => {
        reject(new Error(`CSV parsing failed: ${error.message}`));
      },
    });
  });
}




