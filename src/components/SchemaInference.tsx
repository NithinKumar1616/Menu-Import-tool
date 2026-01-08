/**
 * Schema Inference Component
 * Displays inferred column mappings with confidence scores
 */
import { useMemo } from 'react';
import { Brain, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { ColumnInference, CanonicalField, RawRow } from '../types';
import { inferSchema } from '../inference/schemaInference';

interface SchemaInferenceProps {
  headers: string[];
  rows: RawRow[];
  onContinue: () => void;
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

const CONFIDENCE_COLORS = {
  high: 'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-50 border-emerald-300 shadow-emerald-200',
  medium: 'text-amber-700 bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-300 shadow-amber-200',
  low: 'text-rose-700 bg-gradient-to-br from-rose-50 to-red-50 border-rose-300 shadow-rose-200',
};

function getConfidenceLevel(confidence: number): 'high' | 'medium' | 'low' {
  if (confidence >= 0.75) return 'high';
  if (confidence >= 0.5) return 'medium';
  return 'low';
}

function getConfidenceBadge(confidence: number) {
  const level = getConfidenceLevel(confidence);
  const percentage = Math.round(confidence * 100);
  
  return (
    <span
      className={`
        px-3 py-1.5 rounded-lg text-xs font-bold border-2 shadow-md
        ${CONFIDENCE_COLORS[level]}
      `}
    >
      {percentage}%
    </span>
  );
}

export function SchemaInference({ headers, rows, onContinue }: SchemaInferenceProps) {
  const inferences = useMemo(() => {
    return inferSchema(headers, rows);
  }, [headers, rows]);

  const highConfidence = inferences.filter((i) => i.confidence >= 0.75).length;
  const mediumConfidence = inferences.filter(
    (i) => i.confidence >= 0.5 && i.confidence < 0.75
  ).length;
  const lowConfidence = inferences.filter((i) => i.confidence < 0.5).length;

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-indigo-50/50 to-purple-50/50 rounded-2xl shadow-xl p-8 border border-indigo-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl shadow-lg">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600">
            Schema Inference
          </h2>
        </div>
        <p className="text-gray-700 text-lg font-medium">
          We've automatically analyzed your columns and inferred their meanings. Review the
          mappings below and adjust if needed.
        </p>

        {/* Confidence Summary */}
        <div className="mt-8 grid grid-cols-3 gap-4">
          <div className="p-6 bg-gradient-to-br from-emerald-400 to-green-500 rounded-xl shadow-lg text-white transform hover:scale-105 transition-transform">
            <div className="text-4xl font-bold mb-2">{highConfidence}</div>
            <div className="text-sm font-semibold opacity-90">High Confidence</div>
          </div>
          <div className="p-6 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl shadow-lg text-white transform hover:scale-105 transition-transform">
            <div className="text-4xl font-bold mb-2">{mediumConfidence}</div>
            <div className="text-sm font-semibold opacity-90">Medium Confidence</div>
          </div>
          <div className="p-6 bg-gradient-to-br from-rose-400 to-red-500 rounded-xl shadow-lg text-white transform hover:scale-105 transition-transform">
            <div className="text-4xl font-bold mb-2">{lowConfidence}</div>
            <div className="text-sm font-semibold opacity-90">Low Confidence</div>
          </div>
        </div>
      </div>

      {/* Column Mappings */}
      <div className="bg-gradient-to-br from-white to-indigo-50/30 rounded-2xl shadow-xl p-6 border border-indigo-200">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 mb-6">
          Column Mappings
        </h3>
        
        <div className="space-y-4">
          {inferences.map((inference, index) => {
            const confidenceLevel = getConfidenceLevel(inference.confidence);
            const isIgnored = inference.inferredField === 'ignore';
            
            return (
              <div
                key={index}
                className={`
                  p-5 border-2 rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl
                  ${isIgnored
                    ? 'border-gray-300 bg-gradient-to-br from-gray-50 to-gray-100'
                    : confidenceLevel === 'high'
                    ? 'border-emerald-300 bg-gradient-to-br from-emerald-50 to-green-50 hover:scale-[1.02]'
                    : confidenceLevel === 'medium'
                    ? 'border-amber-300 bg-gradient-to-br from-amber-50 to-yellow-50 hover:scale-[1.02]'
                    : 'border-rose-300 bg-gradient-to-br from-rose-50 to-red-50 hover:scale-[1.02]'
                  }
                `}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <span className="font-bold text-lg text-gray-800">{inference.columnName}</span>
                      {getConfidenceBadge(inference.confidence)}
                      {isIgnored && (
                        <span className="px-3 py-1 bg-gradient-to-r from-gray-400 to-gray-500 text-white rounded-lg text-xs font-bold shadow-md">
                          IGNORED
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-sm font-semibold text-gray-600">Mapped to:</span>
                      <span className="px-3 py-1 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-lg font-bold text-sm shadow-md">
                        {FIELD_LABELS[inference.inferredField]}
                      </span>
                    </div>
                    
                    <div className="flex items-start gap-2 mt-3 p-3 bg-white/60 rounded-lg">
                      <Info className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-gray-600 font-medium">{inference.reasoning}</p>
                    </div>
                  </div>
                  
                  <div className="flex-shrink-0">
                    {confidenceLevel === 'high' && !isIgnored && (
                      <div className="p-2 bg-gradient-to-br from-emerald-400 to-green-500 rounded-full shadow-lg">
                        <CheckCircle className="w-6 h-6 text-white" />
                      </div>
                    )}
                    {confidenceLevel === 'low' && !isIgnored && (
                      <div className="p-2 bg-gradient-to-br from-rose-400 to-red-500 rounded-full shadow-lg">
                        <AlertCircle className="w-6 h-6 text-white" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Next Steps */}
      <div className="bg-gradient-to-br from-indigo-100 via-purple-100 to-pink-100 border-2 border-indigo-300 rounded-2xl p-6 shadow-lg">
        <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 to-purple-700 mb-3">
          Next Steps
        </h3>
        <ul className="list-disc list-inside space-y-2 text-sm font-semibold text-indigo-800">
          <li>Review the inferred mappings above</li>
          <li>In the next step, you can override any mappings you disagree with</li>
          <li>You can also merge columns, set defaults, and create reusable templates</li>
        </ul>
      </div>

      {/* Continue Button */}
      <div className="flex justify-end">
        <button
          onClick={onContinue}
          className="px-8 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white rounded-xl font-bold shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300"
        >
          Continue to Mapping UI
        </button>
      </div>
    </div>
  );
}

