/**
 * Excel Parser using xlsx
 * Handles non-standard sheets with junk rows and multi-row headers
 */
import * as XLSX from 'xlsx';

export interface ExcelSheet {
  name: string;
  headers: string[];
  rows: Record<string, string | number | null>[];
}

/**
 * Check if a value is string-like (not primarily numeric)
 */
function isStringLike(value: any): boolean {
  if (value === null || value === undefined || value === '') {
    return false;
  }
  const str = String(value).trim();
  if (str === '') return false;
  
  // If it's already a number type, it's not string-like
  if (typeof value === 'number') return false;
  
  // Try to parse as number
  const num = parseFloat(str);
  // If it parses to a number AND the string representation matches, it's numeric
  if (!isNaN(num) && String(num) === str) {
    return false;
  }
  
  // Contains letters or special characters that suggest it's a label/header
  return /[a-zA-Z]/.test(str) || str.length > 10;
}

/**
 * Count non-empty cells in a row
 */
function countNonEmpty(row: any[]): number {
  return row.filter((cell) => {
    const val = cell;
    return val !== null && val !== undefined && String(val).trim() !== '';
  }).length;
}

/**
 * Calculate uniqueness ratio of cell values in a row
 * Returns ratio of unique values to total non-empty cells
 */
function calculateUniquenessRatio(row: any[]): number {
  const nonEmpty = row.filter((cell) => {
    const val = cell;
    return val !== null && val !== undefined && String(val).trim() !== '';
  });
  
  if (nonEmpty.length === 0) return 0;
  
  const unique = new Set(nonEmpty.map((cell) => String(cell).trim().toLowerCase()));
  return unique.size / nonEmpty.length;
}

/**
 * Detect the best header row from an array-of-arrays
 * Scans first 30 rows and scores them based on header-like characteristics
 */
function detectHeaderRow(aoa: any[][]): number {
  if (aoa.length === 0) return 0;
  
  const maxRowsToScan = Math.min(30, aoa.length);
  let bestRowIndex = 0;
  let bestScore = -1;
  
  for (let i = 0; i < maxRowsToScan; i++) {
    const row = aoa[i] || [];
    let score = 0;
    
    // Must have at least 2 non-empty cells
    const nonEmptyCount = countNonEmpty(row);
    if (nonEmptyCount < 2) {
      continue; // Skip rows with too few cells
    }
    
    // Base score from number of non-empty cells (more is better, up to a point)
    score += Math.min(nonEmptyCount, 10) * 2;
    
    // Count string-like vs numeric-like cells
    let stringLikeCount = 0;
    let numericLikeCount = 0;
    
    row.forEach((cell) => {
      if (cell === null || cell === undefined || String(cell).trim() === '') {
        return;
      }
      if (isStringLike(cell)) {
        stringLikeCount++;
      } else {
        numericLikeCount++;
      }
    });
    
    // Prefer rows with more string-like cells (headers are usually text)
    if (stringLikeCount > numericLikeCount) {
      score += (stringLikeCount - numericLikeCount) * 3;
    }
    
    // Higher uniqueness ratio is better (headers are usually unique labels)
    const uniquenessRatio = calculateUniquenessRatio(row);
    score += uniquenessRatio * 10;
    
    // Prefer earlier rows (but score can override this)
    score += (maxRowsToScan - i) * 0.1;
    
    if (score > bestScore) {
      bestScore = score;
      bestRowIndex = i;
    }
  }
  
  return bestRowIndex;
}

/**
 * Process headers: trim, deduplicate empty ones
 */
function processHeaders(headerRow: any[]): string[] {
  const headers: string[] = [];
  let columnCounter = 1;
  
  headerRow.forEach((cell) => {
    const header = String(cell || '').trim();
    
    if (header === '') {
      // Assign default name for empty headers
      headers.push(`Column_${columnCounter}`);
      columnCounter++;
    } else {
      headers.push(header);
      columnCounter++;
    }
  });
  
  // Ensure no duplicate header names (handle edge case)
  const seen = new Set<string>();
  const deduplicated: string[] = [];
  
  headers.forEach((header, index) => {
    let finalHeader = header;
    let counter = 1;
    
    while (seen.has(finalHeader)) {
      finalHeader = `${header}_${counter}`;
      counter++;
    }
    
    seen.add(finalHeader);
    deduplicated.push(finalHeader);
  });
  
  return deduplicated;
}

/**
 * Normalize cell value: empty strings to null, keep numbers if clean, otherwise string
 */
function normalizeCellValue(value: any): string | number | null {
  if (value === null || value === undefined) {
    return null;
  }
  
  const str = String(value).trim();
  if (str === '') {
    return null;
  }
  
  // If it's already a number type, keep it
  if (typeof value === 'number') {
    return value;
  }
  
  // Try to parse as number
  const num = parseFloat(str);
  if (!isNaN(num) && isFinite(num)) {
    // Check if the string representation matches (clean number)
    const numStr = String(num);
    // Allow for decimal precision differences
    if (Math.abs(num - parseFloat(str)) < 0.0001) {
      return num;
    }
  }
  
  // Otherwise keep as string
  return str;
}

export function parseExcel(file: File): Promise<ExcelSheet[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        const sheets: ExcelSheet[] = workbook.SheetNames.map((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          
          // Convert to array-of-arrays (AOA) format
          const aoa = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            raw: false,
            defval: '',
          }) as any[][];
          
          if (aoa.length === 0) {
            return {
              name: sheetName,
              headers: [],
              rows: [],
            };
          }
          
          // Detect the best header row
          const headerRowIndex = detectHeaderRow(aoa);
          const headerRow = aoa[headerRowIndex] || [];
          
          // Process headers: trim, deduplicate empty ones
          const headers = processHeaders(headerRow);
          
          // Get data rows (everything after the header row)
          const dataRows = aoa.slice(headerRowIndex + 1);
          
          // Convert rows to objects
          const rows = dataRows
            .filter((row) => {
              // Filter out completely empty rows
              return row && row.some((cell) => {
                const val = normalizeCellValue(cell);
                return val !== null;
              });
            })
            .map((row) => {
              const rowObj: Record<string, string | number | null> = {};
              headers.forEach((header, index) => {
                const cellValue = row[index];
                rowObj[header] = normalizeCellValue(cellValue);
              });
              return rowObj;
            });
          
          return {
            name: sheetName,
            headers,
            rows,
          };
        });
        
        resolve(sheets);
      } catch (error) {
        reject(new Error(`Excel parsing failed: ${(error as Error).message}`));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read Excel file'));
    };
    
    reader.readAsArrayBuffer(file);
  });
}




