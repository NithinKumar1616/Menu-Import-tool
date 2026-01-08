/**
 * Modifiers Section
 * Simplified UI for modifier creation
 */
import { useState } from 'react';
import { Settings, Upload, CheckCircle, XCircle, Loader, Plus } from 'lucide-react';

interface Modifier {
  name: string;
  price: number;
  groupName: string;
}

interface ModifiersSectionProps {
  apiConfig: any;
}

export function ModifiersSection({ apiConfig }: ModifiersSectionProps) {
  const [modifiers, setModifiers] = useState<Modifier[]>([]);
  const [newModifier, setNewModifier] = useState({ name: '', price: 0, groupName: '' });
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);

  const handleAddModifier = () => {
    if (newModifier.name.trim() && newModifier.groupName.trim()) {
      setModifiers([...modifiers, { ...newModifier }]);
      setNewModifier({ name: '', price: 0, groupName: '' });
    }
  };

  const handleUploadModifier = async (index: number) => {
    if (!apiConfig || !apiConfig.endpoint || !apiConfig.restaurantRefId) {
      alert('⚠️ Please configure API settings first');
      return;
    }

    const modifier = modifiers[index];
    setUploadResults((prev) => {
      const existing = prev.find((r) => r.index === index);
      if (!existing) {
        return [...prev, { index, status: 'pending' }];
      }
      return prev.map((r) => (r.index === index ? { ...r, status: 'pending' } : r));
    });

    // TODO: Implement actual API call when endpoint is known
    setTimeout(() => {
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'success' } : r))
      );
    }, 1000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-white via-orange-50 to-amber-50 rounded-2xl shadow-2xl p-6 border-4 border-orange-300">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-4 bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl shadow-lg">
            <Settings className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
              Modifiers
            </h2>
            <p className="text-gray-600 mt-1 font-semibold">{modifiers.length} modifiers created</p>
          </div>
        </div>

        <div className="space-y-4 p-4 bg-gray-50 rounded-xl">
          <h3 className="font-semibold text-gray-800">Add New Modifier</h3>
          <input
            type="text"
            value={newModifier.name}
            onChange={(e) => setNewModifier({ ...newModifier, name: e.target.value })}
            placeholder="Modifier name (e.g., Large, Extra Cheese)"
            className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <div className="grid grid-cols-2 gap-4">
            <input
              type="text"
              value={newModifier.groupName}
              onChange={(e) => setNewModifier({ ...newModifier, groupName: e.target.value })}
              placeholder="Group name"
              className="px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <input
              type="number"
              value={newModifier.price}
              onChange={(e) => setNewModifier({ ...newModifier, price: parseFloat(e.target.value) || 0 })}
              placeholder="Price"
              step="0.01"
              className="px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <button
            onClick={handleAddModifier}
            className="px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-semibold flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Modifier
          </button>
        </div>
      </div>

      {modifiers.length > 0 && (
        <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl shadow-2xl border-4 border-orange-200">
          <div className="p-6 border-b-2 border-orange-200 bg-gradient-to-r from-orange-100 to-amber-100">
            <h3 className="text-xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
              All Modifiers
            </h3>
          </div>
          <div className="divide-y-2 divide-orange-200">
            {modifiers.map((modifier, index) => {
              const result = uploadResults.find((r) => r.index === index);
              return (
                <div key={index} className="p-6 hover:bg-gradient-to-r hover:from-orange-50 hover:to-amber-50 transition-all border-l-4 border-transparent hover:border-orange-400">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-gray-800">{modifier.name}</h4>
                      <div className="mt-2 flex gap-4 text-sm text-gray-600">
                        <span>Group: {modifier.groupName}</span>
                        <span>Price: ${modifier.price}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {result?.status === 'success' && <CheckCircle className="w-5 h-5 text-green-500" />}
                      {result?.status === 'error' && <XCircle className="w-5 h-5 text-red-500" />}
                      {result?.status === 'pending' && <Loader className="w-5 h-5 text-blue-500 animate-spin" />}
                      <button
                        onClick={() => handleUploadModifier(index)}
                        disabled={result?.status === 'pending'}
                        className="px-5 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 flex items-center gap-2"
                      >
                        <Upload className="w-5 h-5" />
                        Upload
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

