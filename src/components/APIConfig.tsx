/**
 * API Configuration Component
 * Simple form for API settings
 */
import { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';
import { APIConfig as APIConfigType } from '../api/headers';

interface APIConfigProps {
  onConfigChange: (config: APIConfigType) => void;
}

function normalizeConfig(input: Partial<APIConfigType> | null | undefined): APIConfigType {
  const restaurantRefId = String(input?.restaurantRefId || '').trim();
  return {
    restaurantRefId,
    // Requirement: location-id must always match restaurantRefId.
    locationId: restaurantRefId,
    accountId: String(input?.accountId || '').trim(),
    applicationName: String(input?.applicationName || 'BakeIt360.Web').trim(),
    apiKey: String(input?.apiKey || '').trim(),
    performedBy: String(input?.performedBy || '').trim(),
  };
}

export function APIConfig({ onConfigChange }: APIConfigProps) {
  const [config, setConfig] = useState<APIConfigType>(() => {
    try {
      const saved = localStorage.getItem('menuImport_apiConfig');
      if (saved) return normalizeConfig(JSON.parse(saved));
    } catch {}
    return normalizeConfig({});
  });

  useEffect(() => {
    onConfigChange(config);
  }, [config, onConfigChange]);

  const handleSave = () => {
    const trimmedConfig = normalizeConfig(config);
    localStorage.setItem('menuImport_apiConfig', JSON.stringify(trimmedConfig));
    setConfig(trimmedConfig);
    alert('✅ Settings saved!');
  };

  return (
    <div className="bg-gradient-to-br from-white via-amber-50 to-orange-50 rounded-2xl shadow-2xl p-6 border-4 border-amber-300">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-lg">
          <Settings className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-2xl font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">
          API Configuration
        </h2>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Restaurant Ref ID <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={config.restaurantRefId}
              onChange={(e) => {
                const restaurantRefId = e.target.value;
                setConfig({ ...config, restaurantRefId, locationId: restaurantRefId });
              }}
              placeholder="Enter restaurantRefId"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Location ID (same as Restaurant Ref ID)
            </label>
            <input
              type="text"
              value={config.locationId}
              readOnly
              placeholder="Auto-filled from restaurantRefId"
              className="w-full px-5 py-3 border-4 border-amber-200 rounded-xl bg-amber-50 text-gray-600 font-semibold shadow-md cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Account ID
            </label>
            <input
              type="text"
              value={config.accountId}
              onChange={(e) => setConfig({ ...config, accountId: e.target.value })}
              placeholder="Enter account-id"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Authorization Token <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              placeholder="Enter bearer token"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Application Name
          </label>
          <input
            type="text"
            value={config.applicationName}
            onChange={(e) => setConfig({ ...config, applicationName: e.target.value })}
            placeholder="BakeIt360.Web"
            className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Performed By (User ID) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={config.performedBy}
            onChange={(e) => setConfig({ ...config, performedBy: e.target.value })}
            placeholder="cabd252d-5c3e-45d3-ac27-0a6a8e4ef537"
            className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
          />
          <p className="text-xs text-gray-500 mt-1">Your user ID from the RMS system</p>
        </div>

        <button
          onClick={handleSave}
          className="w-full px-6 py-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-2"
        >
          <Save className="w-5 h-5" />
          Save Settings
        </button>
      </div>
    </div>
  );
}

