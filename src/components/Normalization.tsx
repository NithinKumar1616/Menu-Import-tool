/**
 * Normalization Component
 * Shows normalized menu items in canonical format
 */
import { useMemo, useState } from 'react';
import { CheckCircle, ChevronRight, ChevronDown, Package, DollarSign, Tag } from 'lucide-react';
import { RawRow, SchemaMapping, MenuItem, ImportTemplate } from '../types';
import { normalizeData } from '../normalizers/normalizationEngine';

interface NormalizationProps {
  headers: string[];
  rows: RawRow[];
  mapping: SchemaMapping;
  defaults: ImportTemplate['defaults'];
  onContinue: (items: MenuItem[]) => void;
}

export function Normalization({
  headers,
  rows,
  mapping,
  defaults,
  onContinue,
}: NormalizationProps) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const normalizedItems = useMemo(() => {
    return normalizeData(rows, mapping, { mapping, defaults }, headers);
  }, [rows, mapping, defaults, headers]);

  const toggleItem = (itemName: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemName)) {
        next.delete(itemName);
      } else {
        next.add(itemName);
      }
      return next;
    });
  };

  const totalItems = normalizedItems.length;
  const itemsWithModifiers = normalizedItems.filter((item) => item.modifierGroups.length > 0).length;
  const totalModifierGroups = normalizedItems.reduce(
    (sum, item) => sum + item.modifierGroups.length,
    0
  );
  const totalModifiers = normalizedItems.reduce(
    (sum, item) =>
      sum + item.modifierGroups.reduce((gSum, group) => gSum + group.modifiers.length, 0),
    0
  );

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-teal-50/50 to-cyan-50/50 rounded-2xl shadow-xl p-8 border border-teal-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-xl shadow-lg">
            <Package className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600">
            Data Normalization
          </h2>
        </div>
        <p className="text-gray-700 text-lg font-medium">
          Your menu data has been normalized into a structured format. Review the items below.
        </p>

        {/* Summary Stats */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-5 bg-gradient-to-br from-teal-400 to-cyan-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{totalItems}</div>
            <div className="text-sm font-semibold opacity-90">Menu Items</div>
          </div>
          <div className="p-5 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{itemsWithModifiers}</div>
            <div className="text-sm font-semibold opacity-90">Items w/ Modifiers</div>
          </div>
          <div className="p-5 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{totalModifierGroups}</div>
            <div className="text-sm font-semibold opacity-90">Modifier Groups</div>
          </div>
          <div className="p-5 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{totalModifiers}</div>
            <div className="text-sm font-semibold opacity-90">Total Modifiers</div>
          </div>
        </div>
      </div>

      {/* Normalized Items */}
      <div className="bg-gradient-to-br from-white to-teal-50/30 rounded-2xl shadow-xl p-6 border border-teal-200">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-cyan-600 mb-6">
          Normalized Menu Items
        </h3>

        <div className="space-y-4">
          {normalizedItems.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
              <p className="text-gray-600 font-medium">No items found to normalize</p>
            </div>
          ) : (
            normalizedItems.map((item, index) => {
              const isExpanded = expandedItems.has(item.name);
              const hasModifiers = item.modifierGroups.length > 0;

              return (
                <div
                  key={index}
                  className="border-2 border-teal-200 rounded-xl bg-white shadow-lg hover:shadow-xl transition-all overflow-hidden"
                >
                  {/* Item Header */}
                  <div
                    className="p-5 bg-gradient-to-r from-teal-50 to-cyan-50 cursor-pointer"
                    onClick={() => toggleItem(item.name)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="text-xl font-bold text-gray-800">{item.name}</h4>
                          {hasModifiers && (
                            <span className="px-3 py-1 bg-teal-500 text-white rounded-lg text-xs font-bold">
                              {item.modifierGroups.length} Modifier Group{item.modifierGroups.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          {item.price > 0 && (
                            <div className="flex items-center gap-1 text-teal-700 font-semibold">
                              <DollarSign className="w-4 h-4" />
                              {item.price.toFixed(2)} {defaults.currency}
                            </div>
                          )}
                          {item.category && (
                            <div className="flex items-center gap-1 text-cyan-700 font-semibold">
                              <Tag className="w-4 h-4" />
                              {item.category}
                            </div>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-sm text-gray-600 mt-2">{item.description}</p>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="w-6 h-6 text-teal-600" />
                        ) : (
                          <ChevronRight className="w-6 h-6 text-teal-600" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <div className="p-5 bg-white border-t border-teal-100">
                      {item.modifierGroups.length > 0 ? (
                        <div className="space-y-4">
                          <h5 className="font-bold text-gray-700 text-lg">Modifier Groups</h5>
                          {item.modifierGroups.map((group, groupIndex) => (
                            <div
                              key={groupIndex}
                              className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200"
                            >
                              <div className="flex items-center justify-between mb-3">
                                <h6 className="font-bold text-blue-800">{group.name}</h6>
                                <div className="flex items-center gap-2">
                                  {group.required && (
                                    <span className="px-2 py-1 bg-red-500 text-white rounded text-xs font-bold">
                                      Required
                                    </span>
                                  )}
                                  <span className="px-2 py-1 bg-blue-500 text-white rounded text-xs font-semibold">
                                    Min: {group.min} | Max: {group.max === 999 ? '∞' : group.max}
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {group.modifiers.map((modifier, modIndex) => (
                                  <div
                                    key={modIndex}
                                    className="p-3 bg-white rounded-lg border border-blue-200 flex items-center justify-between"
                                  >
                                    <span className="font-medium text-gray-700">{modifier.name}</span>
                                    {modifier.price > 0 && (
                                      <span className="text-teal-600 font-bold">
                                        +{modifier.price.toFixed(2)} {defaults.currency}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 text-center">
                          <p className="text-gray-500 font-medium">No modifiers for this item</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Continue Button */}
      <div className="flex justify-end gap-4">
        <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border-2 border-green-200 rounded-xl">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <span className="text-green-700 font-semibold">
            {normalizedItems.length} item{normalizedItems.length !== 1 ? 's' : ''} normalized
          </span>
        </div>
        <button
          onClick={() => onContinue(normalizedItems)}
          className="px-8 py-4 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 text-white rounded-xl font-bold shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center gap-2"
        >
          Continue to Validation
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}




