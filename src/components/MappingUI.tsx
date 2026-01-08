/**
 * Mapping UI Component
 * Allows users to override inferred mappings, merge columns, set defaults
 */
import { useState, useMemo } from 'react';
import { Settings, Save, X, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { ColumnInference, CanonicalField, SchemaMapping, ImportTemplate } from '../types';
import { inferSchema } from '../inference/schemaInference';

interface MappingUIProps {
  headers: string[];
  rows: any[];
  onContinue: (mapping: SchemaMapping, defaults: ImportTemplate['defaults']) => void;
}

const FIELD_LABELS: Record<CanonicalField, string> = {
  itemName: 'Menu Item Name',
  itemPrice: 'Item Price',
  itemCategory: 'Item Category',
  itemDescription: 'Item Description',
  modifierGroupName: 'Modifier Group Name',
  modifierName: 'Modifier Name',
  modifierPrice: 'Modifier Price',
  modifierRequired: 'Modifier Required',
  minSelection: 'Min Selection',
  maxSelection: 'Max Selection',
  ignore: 'Ignore',
};

const CANONICAL_FIELDS: CanonicalField[] = [
  'itemName',
  'itemPrice',
  'itemCategory',
  'itemDescription',
  'modifierGroupName',
  'modifierName',
  'modifierPrice',
  'modifierRequired',
  'minSelection',
  'maxSelection',
  'ignore',
];

export function MappingUI({ headers, rows, onContinue }: MappingUIProps) {
  // Get initial inferences
  const initialInferences = useMemo(() => inferSchema(headers, rows), [headers, rows]);

  // State for mappings
  const [mappings, setMappings] = useState<SchemaMapping>(() => {
    const initial: SchemaMapping = {};
    initialInferences.forEach((inf) => {
      initial[inf.columnName] = {
        canonicalField: inf.inferredField,
        confidence: inf.confidence,
        reasoning: inf.reasoning,
        userOverride: false,
      };
    });
    return initial;
  });

  // State for merged columns
  const [mergedColumns, setMergedColumns] = useState<Record<string, string[]>>({});

  // State for defaults
  const [defaults, setDefaults] = useState<ImportTemplate['defaults']>({
    currency: 'USD',
    measurementType: 'unit',
    availabilitySettings: ['POS', 'MA', 'Kiosk', 'HandHeld', 'WOO', '3RD_PARTY'],
    color: '#ffffff',
  });

  // State for template name
  const [templateName, setTemplateName] = useState('');
  const [showDefaults, setShowDefaults] = useState(false);
  const [showTemplateSave, setShowTemplateSave] = useState(false);

  const handleFieldChange = (columnName: string, newField: CanonicalField) => {
    setMappings((prev) => ({
      ...prev,
      [columnName]: {
        ...prev[columnName],
        canonicalField: newField,
        userOverride: true,
      },
    }));
  };

  const handleMergeColumns = (targetColumn: string, sourceColumn: string) => {
    setMergedColumns((prev) => {
      const existing = prev[targetColumn] || [];
      if (!existing.includes(sourceColumn)) {
        return {
          ...prev,
          [targetColumn]: [...existing, sourceColumn],
        };
      }
      return prev;
    });
  };

  const handleRemoveMerge = (targetColumn: string, sourceColumn: string) => {
    setMergedColumns((prev) => {
      const merged = prev[targetColumn] || [];
      return {
        ...prev,
        [targetColumn]: merged.filter((col) => col !== sourceColumn),
      };
    });
  };

  const handleSaveTemplate = () => {
    if (!templateName.trim()) {
      alert('Please enter a template name');
      return;
    }

    const template: ImportTemplate = {
      id: Date.now().toString(),
      name: templateName,
      schemaMapping: mappings,
      defaults,
      createdAt: new Date().toISOString(),
    };

    // Save to localStorage
    const existingTemplates = JSON.parse(localStorage.getItem('importTemplates') || '[]');
    existingTemplates.push(template);
    localStorage.setItem('importTemplates', JSON.stringify(existingTemplates));

    alert(`Template "${templateName}" saved successfully!`);
    setTemplateName('');
    setShowTemplateSave(false);
  };

  const handleContinue = () => {
    onContinue(mappings, defaults);
  };

  const getMappedColumnsForField = (field: CanonicalField): string[] => {
    return Object.entries(mappings)
      .filter(([_, mapping]) => mapping.canonicalField === field)
      .map(([columnName]) => columnName);
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-pink-50/50 to-rose-50/50 rounded-2xl shadow-xl p-8 border border-pink-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-gradient-to-br from-pink-500 to-rose-500 rounded-xl shadow-lg">
            <Settings className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-600 via-rose-600 to-red-600">
            Column Mapping
          </h2>
        </div>
        <p className="text-gray-700 text-lg font-medium">
          Review and customize column mappings. Override inferred fields, merge columns, or set default values.
        </p>
      </div>

      {/* Column Mappings */}
      <div className="bg-gradient-to-br from-white to-pink-50/30 rounded-2xl shadow-xl p-6 border border-pink-200">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-600 to-rose-600 mb-6">
          Column Mappings
        </h3>

        <div className="space-y-4">
          {headers.map((header, index) => {
            const mapping = mappings[header];
            const isMerged = Object.values(mergedColumns).some((cols) => cols.includes(header));
            const mergedWith = Object.entries(mergedColumns).find(([_, cols]) => cols.includes(header))?.[0];

            return (
              <div
                key={index}
                className={`p-5 border-2 rounded-xl transition-all duration-300 shadow-lg ${
                  mapping?.userOverride
                    ? 'border-purple-400 bg-gradient-to-br from-purple-50 to-pink-50'
                    : 'border-pink-200 bg-white hover:border-pink-300'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="font-bold text-lg text-gray-800">{header}</span>
                      {mapping?.userOverride && (
                        <span className="px-2 py-1 bg-purple-500 text-white rounded-lg text-xs font-bold">
                          OVERRIDDEN
                        </span>
                      )}
                      {isMerged && (
                        <span className="px-2 py-1 bg-blue-500 text-white rounded-lg text-xs font-bold">
                          MERGED → {mergedWith}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-sm font-semibold text-gray-700">Map to:</label>
                      <select
                        value={mapping?.canonicalField || 'ignore'}
                        onChange={(e) => handleFieldChange(header, e.target.value as CanonicalField)}
                        className="px-4 py-2 border-2 border-pink-300 rounded-lg font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent"
                      >
                        {CANONICAL_FIELDS.map((field) => (
                          <option key={field} value={field}>
                            {FIELD_LABELS[field]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {mapping && (
                      <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                        <p className="text-xs text-gray-600">
                          <span className="font-semibold">Confidence:</span> {Math.round(mapping.confidence * 100)}% |{' '}
                          <span className="font-semibold">Reason:</span> {mapping.reasoning}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Merge Columns Section */}
      <div className="bg-gradient-to-br from-white to-blue-50/30 rounded-2xl shadow-xl p-6 border border-blue-200">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600 mb-4">
          Merge Columns
        </h3>
        <p className="text-gray-600 mb-4">Combine multiple columns into a single field</p>

        <div className="space-y-3">
          {Object.entries(mergedColumns).map(([target, sources]) => (
            <div key={target} className="p-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-300 shadow-md">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-blue-700 px-3 py-1 bg-blue-200 rounded-lg">{target}</span>
                <span className="text-blue-600 font-bold">←</span>
                {sources.map((source, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-blue-200 text-blue-800 rounded-lg font-semibold">
                      {source}
                    </span>
                    <button
                      onClick={() => handleRemoveMerge(target, source)}
                      className="p-1.5 hover:bg-red-100 rounded-lg transition-colors"
                      title="Remove merge"
                    >
                      <X className="w-4 h-4 text-red-600" />
                    </button>
                    {idx < sources.length - 1 && <span className="text-blue-600 font-bold">+</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {Object.keys(mergedColumns).length === 0 && (
            <div className="p-4 border-2 border-dashed border-blue-300 rounded-xl bg-blue-50/50">
              <p className="text-sm text-gray-600 mb-2">No columns merged yet</p>
              <p className="text-xs text-gray-500">To merge columns, you can select multiple source columns that should be combined into a target column</p>
            </div>
          )}
        </div>
      </div>

      {/* Default Values Section */}
      <div className="bg-gradient-to-br from-white to-teal-50/30 rounded-2xl shadow-xl p-6 border border-teal-200">
        <button
          onClick={() => setShowDefaults(!showDefaults)}
          className="w-full flex items-center justify-between text-left"
        >
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-cyan-600">
            Default Values
          </h3>
          {showDefaults ? (
            <ChevronUp className="w-6 h-6 text-teal-600" />
          ) : (
            <ChevronDown className="w-6 h-6 text-teal-600" />
          )}
        </button>

        {showDefaults && (
          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Currency</label>
              <select
                value={defaults.currency}
                onChange={(e) => setDefaults({ ...defaults, currency: e.target.value })}
                className="w-full px-4 py-2 border-2 border-teal-300 rounded-lg font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="INR">INR</option>
                <option value="CAD">CAD</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Measurement Type</label>
              <select
                value={defaults.measurementType}
                onChange={(e) => setDefaults({ ...defaults, measurementType: e.target.value })}
                className="w-full px-4 py-2 border-2 border-teal-300 rounded-lg font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="unit">Unit</option>
                <option value="weight">Weight</option>
                <option value="volume">Volume</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Item Color</label>
              <input
                type="color"
                value={defaults.color}
                onChange={(e) => setDefaults({ ...defaults, color: e.target.value })}
                className="w-full h-12 border-2 border-teal-300 rounded-lg cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Availability Settings</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                {['POS', 'MA', 'Kiosk', 'HandHeld', 'WOO', '3RD_PARTY'].map((setting) => (
                  <label key={setting} className="flex items-center gap-2 p-3 bg-white border-2 border-teal-200 rounded-lg cursor-pointer hover:bg-teal-50">
                    <input
                      type="checkbox"
                      checked={defaults.availabilitySettings.includes(setting)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setDefaults({
                            ...defaults,
                            availabilitySettings: [...defaults.availabilitySettings, setting],
                          });
                        } else {
                          setDefaults({
                            ...defaults,
                            availabilitySettings: defaults.availabilitySettings.filter((s) => s !== setting),
                          });
                        }
                      }}
                      className="w-4 h-4 text-teal-600"
                    />
                    <span className="font-medium text-gray-700">{setting}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Save Template Section */}
      <div className="bg-gradient-to-br from-white to-amber-50/30 rounded-2xl shadow-xl p-6 border border-amber-200">
        <button
          onClick={() => setShowTemplateSave(!showTemplateSave)}
          className="w-full flex items-center justify-between text-left"
        >
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-600 to-orange-600">
            Save as Template
          </h3>
          {showTemplateSave ? (
            <ChevronUp className="w-6 h-6 text-amber-600" />
          ) : (
            <ChevronDown className="w-6 h-6 text-amber-600" />
          )}
        </button>

        {showTemplateSave && (
          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Template Name</label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Restaurant ABC Menu Format"
                className="w-full px-4 py-2 border-2 border-amber-300 rounded-lg font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <button
              onClick={handleSaveTemplate}
              className="px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Save className="w-5 h-5" />
              Save Template
            </button>
          </div>
        )}
      </div>

      {/* Continue Button */}
      <div className="flex justify-end gap-4">
        <button
          onClick={handleContinue}
          className="px-8 py-4 bg-gradient-to-r from-pink-600 via-rose-600 to-red-600 text-white rounded-xl font-bold shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300"
        >
          Continue to Normalization
        </button>
      </div>
    </div>
  );
}

