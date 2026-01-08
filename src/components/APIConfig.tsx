/**
 * API Configuration Component
 * Simple form for API settings
 */
import { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';

interface APIConfigProps {
  onConfigChange: (config: any) => void;
}

export function APIConfig({ onConfigChange }: APIConfigProps) {
  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('menuImport_apiConfig');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      endpoint: 'https://en.prod.novatabapi.com/catalog/api/v1/client/location/groups/12c8a482-ed81-4029-acaa-a827a2dff983/item',
      restaurantRefId: '3219bfce-e5c6-47a1-962d-1f9f8594d3fd',
      locationId: '3219bfce-e5c6-47a1-962d-1f9f8594d3fd',
      accountId: '077b8c01-be69-4d51-b35f-f33611080b2b',
      applicationName: 'BakeIt360.Web',
      apiKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZXNzaW9uU2lnbmF0dXJlIjoiY2E4Y2E2NmQ4ODcyMzJiYTZmNzBmNGEzY2ExZjNlMmFlNThhMmQ2MzMzZjVhYTFiNjZmMDlmYmMyOGMxN2Q3ODcxYzI2Mjc3Y2JjNDU3NTdlOGRiZjk1ZGRkZWZjZmVkZmEwNTY0YzJhMDE1OTY3ZTg3NzNmZGMxYzNmNDJlYWE2MjMyNjc4M2FhYTBmYzlhYjM4M2RkYmE3ZjU3NmJiNzNkMjhjNjQ0YTk3ZDAzNGM3OTNjYmVmN2M4MzExYjM3MjRhMTFmZTNiMzc2NzU0OWE0YzRkZGQzMjJlZWMwMmI5YjUwZTBhMWU1MzU3MzQ4OThhODdlN2MzYWViMjlmNjFlM2E5ZWVhMjdlNTcxM2IxNGFlYjNhMzg3YmZhMTliMDM0MDc5MDFiZWNhZDJkMGZkM2M3ZTc4MjlmODQ2M2RmOTdmMTg1NDg3ZjFlNGNhZmI2ZTYxMjZlMTcwNDRmMTE1ZDkxYjY3OWJlZmRkNDRjZjUxY2Q3MWNlODJjOGNmZDgyZTQwMGU1MGNhNWEwZWViOTkwN2FlZjk1NzY2M2UyOGZkYTYxYzA4ZmI5YWNjOGU3MTIxZTBiNGVkY2E0NTcxNTJiZGIwNzBmNjNhNzZlMmFiMTU1ZmQ3NzgxMDc2ZjFkNDk5NWZkNGNhMmJiMGY1OTgxZDNjMjY0NjA5MmI0ZDAzZjYzZTYzNTVmZDM2NmY0MmRmNGM0NGYzYzE3YzVhMjVkNmY3NTk3NDA0ZTI4MTVkMjJiYzBiZTc0YjI5MjBlZjM2MWZmMDNhNjk1YjlhZDNlM2Y5NGVlYTdjMTh8MGQ1MTBlZmVhNDkzYzI0OTJkNGZiODg0OTBiODdlYWQiLCJ1c2VyU2lnbmF0dXJlIjoiODNiOGE4MzAwMDkzZWZhNzRhNzgxZjc5YzE1NTg4ZWU5NmMyZTU5MDg5NzhjZDczM2Y0OWEzMzYyMDFkZmFjM2M2ZjUwNzQ4ZmY3NDNkMmI2Mzg5ODM3MGM5ZGYyZWFhMzRkMzgwYzljMWQyMDM2MjAxNjYxZGYxYThlM2YxNmVmMzM1ZjNlYmRhMzhmNmVlMTdhY2YzNTQwZmIzZDFlYWQ5N2Y0YmMwOWYyYmRkYzM1YzNjZTJmMzhlMmMwZDFmOWJiOTRiMWUwZjA5OTIwOGU2YWU2NDczM2Y4YWE0OTQzOGUwNTcxNWZiMGUwZmQxNWI1NjRjNDcxZTgyMTkyYTdhNWNkYWUyZjc2OGIyOGVlZmVlNWM0YTVlNTk0NGM5N2FmYjRjZTU1MmVhMDQzZTRhYjY3NTU4MTNlOGFlZTNmZDliNmQ4MTExZjk3ZmM5NjIwMzEzZDE5MjFhNjA2N2JlZWZmOTg0MTIxNTI0ZGVmMDc1ZjRiNWExM2M3M2UzfDc1YTkxNDdkYTg2M2UxMTg1OTNmZGViNWNmZGY0YzJiIiwiaWF0IjoxNzY1MjM5MTQyLCJleHAiOjE3OTY3NzUxNDIsInJlc3RhdXJhbnQiOiJjMzM5MTZjOGE2NDIzNDNhMTEwNTk3NDc4YjViOGNlNTY3ZDdhZmJmYjdjMTBmOGZjYWE0ZmUxZGFkMDA4YWNjM2FmMWYyMzZiNTU4ODRmN2RhYjE4OTRhNzgzN2Y5ZTd8ZjJiNTExZTQ0MTM3ODE3ZGE4NTNhZGI3Yzk2M2UyMzAifQ.z9xkS35Epl3nVLwS9A6V2cVI5N8dOTYi6Wr0qrQKQ8Q',
      performedBy: '',
    };
  });

  useEffect(() => {
    onConfigChange(config);
  }, [config, onConfigChange]);

  const handleSave = () => {
    localStorage.setItem('menuImport_apiConfig', JSON.stringify(config));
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
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            API Endpoint <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={config.endpoint}
            onChange={(e) => setConfig({ ...config, endpoint: e.target.value })}
            placeholder="https://en.prod.novatabapi.com/catalog/api/v1/client/location/groups/{groupId}/item"
            className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Restaurant Ref ID <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={config.restaurantRefId}
              onChange={(e) => setConfig({ ...config, restaurantRefId: e.target.value })}
              placeholder="3219bfce-e5c6-47a1-962d-1f9f8594d3fd"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Location ID
            </label>
            <input
              type="text"
              value={config.locationId}
              onChange={(e) => setConfig({ ...config, locationId: e.target.value })}
              placeholder="3219bfce-e5c6-47a1-962d-1f9f8594d3fd"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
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
              placeholder="077b8c01-be69-4d51-b35f-f33611080b2b"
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
              placeholder="Bearer token"
              className="w-full px-5 py-3 border-4 border-amber-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-400 font-semibold shadow-md"
            />
          </div>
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

