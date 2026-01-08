/**
 * Modifier Groups Section
 * Simplified UI for modifier group creation
 */
import { useState } from 'react';
import { Tags, Upload, CheckCircle, XCircle, Loader, Plus } from 'lucide-react';

interface ModifierGroup {
  name: string;
  required: boolean;
  min: number;
  max: number;
}

interface ModifierGroupsSectionProps {
  apiConfig: any;
}

export function ModifierGroupsSection({ apiConfig }: ModifierGroupsSectionProps) {
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [newGroup, setNewGroup] = useState({ name: '', required: false, min: 0, max: 999 });
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);

  const handleAddGroup = () => {
    if (newGroup.name.trim()) {
      setGroups([...groups, { ...newGroup }]);
      setNewGroup({ name: '', required: false, min: 0, max: 999 });
    }
  };

  const handleUploadGroup = async (index: number) => {
    if (!apiConfig || !apiConfig.endpoint || !apiConfig.restaurantRefId) {
      alert('⚠️ Please configure API settings first');
      return;
    }

    const group = groups[index];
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
      <div className="bg-gradient-to-br from-white via-purple-50 to-pink-50 rounded-2xl shadow-2xl p-6 border-4 border-purple-300">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-4 bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl shadow-lg">
            <Tags className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Modifier Groups
            </h2>
            <p className="text-gray-600 mt-1 font-semibold">{groups.length} groups created</p>
          </div>
        </div>

        <div className="space-y-4 p-4 bg-gray-50 rounded-xl">
          <h3 className="font-semibold text-gray-800">Add New Modifier Group</h3>
          <input
            type="text"
            value={newGroup.name}
            onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })}
            placeholder="Group name (e.g., Size, Toppings)"
            className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <div className="grid grid-cols-3 gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newGroup.required}
                onChange={(e) => setNewGroup({ ...newGroup, required: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm font-medium">Required</span>
            </label>
            <input
              type="number"
              value={newGroup.min}
              onChange={(e) => setNewGroup({ ...newGroup, min: parseInt(e.target.value) || 0 })}
              placeholder="Min"
              className="px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <input
              type="number"
              value={newGroup.max}
              onChange={(e) => setNewGroup({ ...newGroup, max: parseInt(e.target.value) || 999 })}
              placeholder="Max"
              className="px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <button
            onClick={handleAddGroup}
            className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Group
          </button>
        </div>
      </div>

      {groups.length > 0 && (
        <div className="bg-gradient-to-br from-white to-purple-50/30 rounded-2xl shadow-2xl border-4 border-purple-200">
          <div className="p-6 border-b-2 border-purple-200 bg-gradient-to-r from-purple-100 to-pink-100">
            <h3 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              All Modifier Groups
            </h3>
          </div>
          <div className="divide-y-2 divide-purple-200">
            {groups.map((group, index) => {
              const result = uploadResults.find((r) => r.index === index);
              return (
                <div key={index} className="p-6 hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50 transition-all border-l-4 border-transparent hover:border-purple-400">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-gray-800">{group.name}</h4>
                      <div className="mt-2 flex gap-4 text-sm text-gray-600">
                        <span>Required: {group.required ? 'Yes' : 'No'}</span>
                        <span>Min: {group.min}</span>
                        <span>Max: {group.max}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {result?.status === 'success' && <CheckCircle className="w-5 h-5 text-green-500" />}
                      {result?.status === 'error' && <XCircle className="w-5 h-5 text-red-500" />}
                      {result?.status === 'pending' && <Loader className="w-5 h-5 text-blue-500 animate-spin" />}
                      <button
                        onClick={() => handleUploadGroup(index)}
                        disabled={result?.status === 'pending'}
                        className="px-5 py-2 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 flex items-center gap-2"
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

