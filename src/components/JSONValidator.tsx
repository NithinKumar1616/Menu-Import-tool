/**
 * JSON Validator Component
 * Shows the JSON payload before upload for debugging
 */
import { useState } from 'react';
import { Eye, X } from 'lucide-react';
import { CatalogAPIItem } from '../types';
import { formatJSONForDisplay } from '../api/jsonGenerator';

interface JSONValidatorProps {
  item: CatalogAPIItem;
  itemName: string;
  onClose: () => void;
}

export function JSONValidator({ item, itemName, onClose }: JSONValidatorProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const jsonString = formatJSONForDisplay(item);
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Validate the payload
  const validationErrors: string[] = [];
  if (!item.name || item.name.trim() === '') {
    validationErrors.push('Item name is required');
  }
  if (!item.price || item.price === '0.00') {
    validationErrors.push('Item price is required and must be greater than 0');
  }
  if (!item.currency) {
    validationErrors.push('Currency is required');
  }
  if (!item.measurementType) {
    validationErrors.push('Measurement type is required');
  }
  if (!Array.isArray(item.modifierTypes)) {
    validationErrors.push('modifierTypes must be an array');
  }
  if (!Array.isArray(item.availabilitySettings)) {
    validationErrors.push('availabilitySettings must be an array');
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-purple-500 to-pink-500 text-white flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold">JSON Payload Preview</h3>
            <p className="text-purple-100 mt-1">{itemName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <div className="p-4 bg-red-50 border-b border-red-200">
            <h4 className="font-bold text-red-800 mb-2">Validation Errors:</h4>
            <ul className="list-disc list-inside space-y-1">
              {validationErrors.map((error, index) => (
                <li key={index} className="text-sm text-red-700">{error}</li>
              ))}
            </ul>
          </div>
        )}

        {/* JSON Content */}
        <div className="flex-1 overflow-auto p-6 bg-gray-900">
          <div className="flex justify-end mb-4">
            <button
              onClick={handleCopy}
              className="px-4 py-2 bg-purple-500 text-white rounded-lg font-semibold hover:bg-purple-600 transition-colors"
            >
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>
          </div>
          <pre className="text-green-400 text-sm overflow-x-auto">
            {formatJSONForDisplay(item)}
          </pre>
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-100 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}




