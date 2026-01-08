/**
 * Request Inspector Component
 * Shows the exact request being sent for debugging
 */
import { useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { CatalogAPIItem } from '../types';

interface RequestInspectorProps {
  endpoint: string;
  headers: Record<string, string>;
  payload: CatalogAPIItem;
  onClose: () => void;
}

export function RequestInspector({ endpoint, headers, payload, onClose }: RequestInspectorProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const curlCommand = `curl --location '${endpoint}' \\
--header 'Content-Type: application/json' \\
${Object.entries(headers)
  .map(([key, value]) => `--header '${key}: ${value}'`)
  .join(' \\\n')} \\
--data '${JSON.stringify(payload, null, 2)}'`;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-blue-500 to-indigo-500 text-white flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold">Request Inspector</h3>
            <p className="text-blue-100 mt-1">Exact request being sent to API</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6 space-y-6">
          {/* Endpoint */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-gray-800">Endpoint URL</h4>
              <button
                onClick={() => handleCopy(endpoint, 'endpoint')}
                className="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-semibold hover:bg-blue-600 flex items-center gap-1"
              >
                {copied === 'endpoint' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied === 'endpoint' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="p-4 bg-gray-100 rounded-lg border-2 border-gray-300">
              <code className="text-sm text-gray-800 break-all">{endpoint}</code>
            </div>
          </div>

          {/* Headers */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-gray-800">Headers</h4>
              <button
                onClick={() => handleCopy(JSON.stringify(headers, null, 2), 'headers')}
                className="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-semibold hover:bg-blue-600 flex items-center gap-1"
              >
                {copied === 'headers' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied === 'headers' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="p-4 bg-gray-900 rounded-lg border-2 border-gray-700 overflow-x-auto">
              <pre className="text-green-400 text-xs">
                {JSON.stringify(headers, null, 2)}
              </pre>
            </div>
          </div>

          {/* Payload */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-gray-800">Request Payload</h4>
              <button
                onClick={() => handleCopy(JSON.stringify(payload, null, 2), 'payload')}
                className="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-semibold hover:bg-blue-600 flex items-center gap-1"
              >
                {copied === 'payload' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied === 'payload' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="p-4 bg-gray-900 rounded-lg border-2 border-gray-700 overflow-x-auto">
              <pre className="text-green-400 text-xs">
                {JSON.stringify(payload, null, 2)}
              </pre>
            </div>
          </div>

          {/* cURL Command */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-gray-800">cURL Command</h4>
              <button
                onClick={() => handleCopy(curlCommand, 'curl')}
                className="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-semibold hover:bg-blue-600 flex items-center gap-1"
              >
                {copied === 'curl' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied === 'curl' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="p-4 bg-gray-900 rounded-lg border-2 border-gray-700 overflow-x-auto">
              <pre className="text-green-400 text-xs whitespace-pre-wrap break-all">
                {curlCommand}
              </pre>
            </div>
          </div>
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




