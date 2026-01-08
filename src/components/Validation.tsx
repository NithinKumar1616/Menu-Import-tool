/**
 * Validation Component
 * Displays validation errors and warnings with ability to fix issues
 */
import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Shield,
  FileX,
} from 'lucide-react';
import { MenuItem, ValidationError } from '../types';
import { validateMenuItems, ValidationResult } from '../validators/validationEngine';

interface ValidationProps {
  items: MenuItem[];
  onContinue: (items: MenuItem[]) => void;
}

export function Validation({ items, onContinue }: ValidationProps) {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [fixedItems, setFixedItems] = useState<Set<number>>(new Set());

  const validationResult: ValidationResult = useMemo(() => {
    return validateMenuItems(items);
  }, [items]);

  const toggleItem = (itemIndex: number) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemIndex)) {
        next.delete(itemIndex);
      } else {
        next.add(itemIndex);
      }
      return next;
    });
  };

  const getItemErrors = (itemIndex: number): ValidationError[] => {
    return validationResult.errors.filter((e) => e.rowIndex === itemIndex);
  };

  const getItemWarnings = (itemIndex: number): ValidationError[] => {
    return validationResult.warnings.filter((w) => w.rowIndex === itemIndex);
  };

  const handleFixItem = (itemIndex: number) => {
    // Mark item as fixed (in a real app, this would apply actual fixes)
    setFixedItems((prev) => new Set(prev).add(itemIndex));
  };

  const itemsWithIssues = new Set([
    ...validationResult.errors.map((e) => e.rowIndex),
    ...validationResult.warnings.map((w) => w.rowIndex),
  ]);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-green-50/50 to-emerald-50/50 rounded-2xl shadow-xl p-8 border border-green-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl shadow-lg">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600">
            Data Validation
          </h2>
        </div>
        <p className="text-gray-700 text-lg font-medium">
          Review validation results and fix any issues before exporting.
        </p>

        {/* Validation Summary */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div
            className={`p-5 rounded-xl shadow-lg text-white ${
              validationResult.isValid
                ? 'bg-gradient-to-br from-green-400 to-emerald-500'
                : 'bg-gradient-to-br from-red-400 to-rose-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              {validationResult.isValid ? (
                <CheckCircle className="w-6 h-6" />
              ) : (
                <XCircle className="w-6 h-6" />
              )}
              <div className="text-2xl font-bold">
                {validationResult.isValid ? 'Valid' : 'Invalid'}
              </div>
            </div>
            <div className="text-sm font-semibold opacity-90">
              {validationResult.isValid
                ? 'All checks passed'
                : 'Issues found'}
            </div>
          </div>

          <div className="p-5 bg-gradient-to-br from-red-400 to-rose-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{validationResult.summary.totalErrors}</div>
            <div className="text-sm font-semibold opacity-90">Errors</div>
          </div>

          <div className="p-5 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{validationResult.summary.totalWarnings}</div>
            <div className="text-sm font-semibold opacity-90">Warnings</div>
          </div>

          <div className="p-5 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{items.length}</div>
            <div className="text-sm font-semibold opacity-90">Total Items</div>
          </div>
        </div>
      </div>

      {/* Validation Results */}
      {validationResult.isValid && validationResult.summary.totalWarnings === 0 ? (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl shadow-xl p-8 border-2 border-green-300">
          <div className="flex items-center justify-center gap-4">
            <CheckCircle className="w-16 h-16 text-green-600" />
            <div>
              <h3 className="text-2xl font-bold text-green-700 mb-2">All Validations Passed!</h3>
              <p className="text-green-600">Your menu data is ready to export.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-white to-green-50/30 rounded-2xl shadow-xl p-6 border border-green-200">
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-emerald-600 mb-6">
            Validation Results
          </h3>

          <div className="space-y-4">
            {items.map((item, itemIndex) => {
              const itemErrors = getItemErrors(itemIndex);
              const itemWarnings = getItemWarnings(itemIndex);
              const hasIssues = itemErrors.length > 0 || itemWarnings.length > 0;
              const isExpanded = expandedItems.has(itemIndex);
              const isFixed = fixedItems.has(itemIndex);

              if (!hasIssues && !isFixed) return null;

              return (
                <div
                  key={itemIndex}
                  className={`border-2 rounded-xl overflow-hidden transition-all ${
                    itemErrors.length > 0
                      ? 'border-red-300 bg-gradient-to-r from-red-50 to-rose-50'
                      : itemWarnings.length > 0
                      ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50'
                      : 'border-green-300 bg-gradient-to-r from-green-50 to-emerald-50'
                  }`}
                >
                  {/* Item Header */}
                  <div
                    className="p-5 cursor-pointer"
                    onClick={() => toggleItem(itemIndex)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="text-xl font-bold text-gray-800">{item.name}</h4>
                          {itemErrors.length > 0 && (
                            <span className="px-3 py-1 bg-red-500 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                              <XCircle className="w-3 h-3" />
                              {itemErrors.length} Error{itemErrors.length !== 1 ? 's' : ''}
                            </span>
                          )}
                          {itemWarnings.length > 0 && (
                            <span className="px-3 py-1 bg-amber-500 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              {itemWarnings.length} Warning{itemWarnings.length !== 1 ? 's' : ''}
                            </span>
                          )}
                          {isFixed && (
                            <span className="px-3 py-1 bg-green-500 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              Fixed
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">
                          Price: ${item.price.toFixed(2)} | Category: {item.category || 'N/A'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {hasIssues && !isFixed && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFixItem(itemIndex);
                            }}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors text-sm"
                          >
                            Mark as Fixed
                          </button>
                        )}
                        {isExpanded ? (
                          <ChevronDown className="w-6 h-6 text-gray-600" />
                        ) : (
                          <ChevronRight className="w-6 h-6 text-gray-600" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <div className="p-5 bg-white border-t border-gray-200">
                      {/* Errors */}
                      {itemErrors.length > 0 && (
                        <div className="mb-4">
                          <h5 className="font-bold text-red-700 mb-3 flex items-center gap-2">
                            <XCircle className="w-5 h-5" />
                            Errors ({itemErrors.length})
                          </h5>
                          <div className="space-y-2">
                            {itemErrors.map((error, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-red-50 border-l-4 border-red-500 rounded"
                              >
                                <p className="text-sm font-semibold text-red-800">
                                  {error.field}: {error.message}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Warnings */}
                      {itemWarnings.length > 0 && (
                        <div>
                          <h5 className="font-bold text-amber-700 mb-3 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5" />
                            Warnings ({itemWarnings.length})
                          </h5>
                          <div className="space-y-2">
                            {itemWarnings.map((warning, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-amber-50 border-l-4 border-amber-500 rounded"
                              >
                                <p className="text-sm font-semibold text-amber-800">
                                  {warning.field}: {warning.message}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Continue Button */}
      <div className="flex justify-end gap-4">
        {validationResult.summary.totalErrors > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border-2 border-red-200 rounded-xl">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="text-red-700 font-semibold">
              {validationResult.summary.totalErrors} error{validationResult.summary.totalErrors !== 1 ? 's' : ''} must be fixed
            </span>
          </div>
        )}
        <button
          onClick={() => onContinue(items)}
          disabled={validationResult.summary.totalErrors > 0}
          className={`px-8 py-4 rounded-xl font-bold shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center gap-2 ${
            validationResult.summary.totalErrors > 0
              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
              : 'bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 text-white hover:shadow-2xl'
          }`}
        >
          Continue to Export
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}




