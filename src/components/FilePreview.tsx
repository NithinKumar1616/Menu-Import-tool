/**
 * File Preview Component
 * Shows sheet selection and raw row preview
 */
import { useState } from 'react';
import { Sheet, ChevronRight } from 'lucide-react';
import { ParsedFile, SheetData } from '../types';

interface FilePreviewProps {
  parsedFile: ParsedFile;
  onSheetSelect: (sheetIndex: number) => void;
  onContinue: () => void;
}

export function FilePreview({ parsedFile, onSheetSelect, onContinue }: FilePreviewProps) {
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(parsedFile.selectedSheetIndex);
  const currentSheet = parsedFile.sheets[selectedSheetIndex];
  const previewRows = currentSheet.rows.slice(0, 20);

  const handleSheetSelect = (index: number) => {
    setSelectedSheetIndex(index);
    onSheetSelect(index);
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* File Info */}
      <div className="bg-gradient-to-br from-white via-purple-50/50 to-pink-50/50 rounded-2xl shadow-xl p-6 border border-purple-200">
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 mb-4">File Preview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl text-white shadow-lg">
            <p className="text-sm font-semibold opacity-90 mb-1">File Name</p>
            <p className="text-lg font-bold truncate">{parsedFile.fileName}</p>
          </div>
          <div className="p-4 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl text-white shadow-lg">
            <p className="text-sm font-semibold opacity-90 mb-1">File Type</p>
            <p className="text-lg font-bold">{parsedFile.fileType.toUpperCase()}</p>
          </div>
          <div className="p-4 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl text-white shadow-lg">
            <p className="text-sm font-semibold opacity-90 mb-1">Total Sheets</p>
            <p className="text-lg font-bold">{parsedFile.sheets.length}</p>
          </div>
        </div>
      </div>

      {/* Sheet Selection */}
      {parsedFile.sheets.length > 1 && (
        <div className="bg-gradient-to-br from-white to-purple-50/30 rounded-2xl shadow-xl p-6 border border-purple-200">
          <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 mb-4 flex items-center gap-2">
            <Sheet className="w-6 h-6 text-purple-600" />
            Select Sheet
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {parsedFile.sheets.map((sheet, index) => (
              <button
                key={index}
                onClick={() => handleSheetSelect(index)}
                className={`
                  p-5 border-2 rounded-xl text-left transition-all duration-300 shadow-lg
                  ${selectedSheetIndex === index
                    ? 'border-purple-500 bg-gradient-to-br from-purple-100 to-pink-100 scale-105 shadow-xl ring-4 ring-purple-200'
                    : 'border-purple-200 bg-white hover:border-purple-300 hover:shadow-xl hover:scale-[1.02]'
                  }
                `}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-bold ${selectedSheetIndex === index ? 'text-purple-700' : 'text-gray-700'}`}>
                    {sheet.name}
                  </span>
                  {selectedSheetIndex === index && (
                    <div className="p-1.5 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full">
                      <ChevronRight className="w-5 h-5 text-white" />
                    </div>
                  )}
                </div>
                <p className={`text-sm mt-2 ${selectedSheetIndex === index ? 'text-purple-600 font-semibold' : 'text-gray-500'}`}>
                  {sheet.rows.length} rows, {sheet.headers.length} columns
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Data Preview */}
      <div className="bg-gradient-to-br from-white to-indigo-50/30 rounded-2xl shadow-xl p-6 border border-indigo-200">
        <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 mb-4">
          Data Preview: {currentSheet.name}
        </h3>
        <p className="text-sm text-gray-600 mb-4 font-medium">
          Showing first 20 rows of {currentSheet.rows.length} total rows
        </p>

        <div className="overflow-x-auto border-2 border-indigo-200 rounded-xl shadow-inner bg-white">
          <table className="min-w-full divide-y divide-indigo-100">
            <thead className="bg-gradient-to-r from-indigo-500 to-purple-500">
              <tr>
                {currentSheet.headers.map((header, index) => (
                  <th
                    key={index}
                    className="px-4 py-3 text-left text-xs font-bold text-white uppercase tracking-wider border-r border-indigo-400/30 last:border-r-0"
                  >
                    {header || `Column ${index + 1}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-indigo-50">
              {previewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentSheet.headers.length}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    No data rows found
                  </td>
                </tr>
              ) : (
                previewRows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50 transition-colors">
                    {currentSheet.headers.map((header, colIndex) => (
                      <td
                        key={colIndex}
                        className="px-4 py-3 text-sm text-gray-700 border-r border-indigo-50 last:border-r-0 font-medium"
                      >
                        {row[header] !== null && row[header] !== undefined
                          ? String(row[header])
                          : <span className="text-gray-400">—</span>
                        }
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Continue Button */}
      <div className="flex justify-end">
        <button
          onClick={onContinue}
          className="px-8 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white rounded-xl font-bold shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center gap-2"
        >
          Continue to Schema Inference
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

