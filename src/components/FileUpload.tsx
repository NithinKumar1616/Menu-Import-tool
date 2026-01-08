/**
 * File Upload Component
 * Handles CSV and Excel file uploads
 */
import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, FileText } from 'lucide-react';
import { parseCSV } from '../parsers/csvParser';
import { parseExcel, ExcelSheet } from '../parsers/excelParser';
import { ParsedFile, SheetData } from '../types';

interface FileUploadProps {
  onFileParsed: (parsedFile: ParsedFile) => void;
}

export function FileUpload({ onFileParsed }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError(null);

    try {
      const fileName = file.name;
      const fileExtension = fileName.split('.').pop()?.toLowerCase();

      if (!fileExtension || !['csv', 'xlsx', 'xls'].includes(fileExtension)) {
        throw new Error('Unsupported file type. Please upload CSV, XLS, or XLSX files.');
      }

      let sheets: SheetData[] = [];

      if (fileExtension === 'csv') {
        const result = await parseCSV(file);
        sheets = [
          {
            name: 'Sheet1',
            headers: result.headers,
            rows: result.rows,
          },
        ];
      } else {
        const excelSheets = await parseExcel(file);
        sheets = excelSheets.map((sheet) => ({
          name: sheet.name,
          headers: sheet.headers,
          rows: sheet.rows,
        }));
      }

      if (sheets.length === 0) {
        throw new Error('No data found in file');
      }

      const parsedFile: ParsedFile = {
        fileName,
        fileType: fileExtension as 'csv' | 'xlsx' | 'xls',
        sheets,
        selectedSheetIndex: 0,
      };

      onFileParsed(parsedFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse file');
    } finally {
      setIsProcessing(false);
    }
  }, [onFileParsed]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        processFile(file);
      }
    },
    [processFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        processFile(file);
      }
    },
    [processFile]
  );

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          border-3 border-dashed rounded-2xl p-16 text-center transition-all duration-300 shadow-xl
          ${isDragging 
            ? 'border-purple-500 bg-gradient-to-br from-purple-100 via-pink-100 to-indigo-100 scale-105 shadow-2xl shadow-purple-300' 
            : 'border-purple-300 bg-gradient-to-br from-white via-purple-50/30 to-pink-50/30 hover:border-purple-400 hover:shadow-2xl'
          }
          ${isProcessing ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileInput}
          disabled={isProcessing}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <div className="flex flex-col items-center gap-6">
            {isProcessing ? (
              <>
                <div className="relative">
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-200"></div>
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-transparent border-t-purple-600 absolute top-0 left-0"></div>
                </div>
                <p className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
                  Processing file...
                </p>
              </>
            ) : (
              <>
                <div className="flex gap-6">
                  <div className="p-4 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl shadow-lg transform hover:scale-110 transition-transform">
                    <FileSpreadsheet className="w-12 h-12 text-white" />
                  </div>
                  <div className="p-4 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl shadow-lg transform hover:scale-110 transition-transform">
                    <FileText className="w-12 h-12 text-white" />
                  </div>
                </div>
                <div>
                  <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 mb-2">
                    Drop your menu file here or click to browse
                  </p>
                  <p className="text-sm text-gray-600 mt-2 font-medium">
                    Supports CSV, XLS, and XLSX formats
                  </p>
                </div>
                <div className="mt-4 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all">
                  Choose File
                </div>
              </>
            )}
          </div>
        </label>
      </div>

      {error && (
        <div className="mt-6 p-5 bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-300 rounded-xl shadow-lg">
          <p className="text-red-700 font-semibold">{error}</p>
        </div>
      )}
    </div>
  );
}

