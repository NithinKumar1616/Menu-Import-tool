/**
 * Categories Section
 * Simplified UI for category creation
 */
import { useState } from 'react';
import { FolderTree, Upload, CheckCircle, XCircle, Loader, Download, Copy, Plus, Eye, X, RefreshCw } from 'lucide-react';
import { MenuItem } from '../types';
import { generateAllCategoryJSON, formatCategoriesForDisplay, downloadCategoriesJSON, CategoryAPIItem } from '../api/categoryGenerator';
import { generateCategoryPayload } from '../api/categoryPayload';
import { createEnterpriseCategory } from '../api/enterpriseCategory';
import { normalizeCategoryKey } from '../utils/categoryKey';

interface CategoriesSectionProps {
  items: MenuItem[];
  apiConfig: any;
  onRefresh?: () => void;
  canRefresh?: boolean;
}

export function CategoriesSection({ items, apiConfig, onRefresh, canRefresh }: CategoriesSectionProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [payloadModalCategory, setPayloadModalCategory] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    categoryName: string;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);
  const [newCategory, setNewCategory] = useState('');
  const [manualCategories, setManualCategories] = useState<string[]>([]);

  // Get categories from items - handle null/empty items
  const extractedCategories = items && items.length > 0 
    ? generateAllCategoryJSON(items)
    : [];
  
  // Combine extracted and manual categories, remove duplicates
  const allCategoriesMap = new Map<string, CategoryAPIItem>();
  
  // Add extracted categories
  extractedCategories.forEach(cat => {
    if (cat.name && cat.name.trim()) {
      allCategoriesMap.set(cat.name.trim().toLowerCase(), cat);
    }
  });
  
  // Add manual categories (don't override extracted ones)
  manualCategories.forEach(name => {
    const trimmed = name.trim();
    if (trimmed && !allCategoriesMap.has(trimmed.toLowerCase())) {
      allCategoriesMap.set(trimmed.toLowerCase(), { name: trimmed });
    }
  });
  
  const allCategories = Array.from(allCategoriesMap.values()).sort((a, b) => 
    a.name.localeCompare(b.name)
  );

  const handleAddCategory = () => {
    if (newCategory.trim() && !allCategories.some(c => c.name.toLowerCase() === newCategory.trim().toLowerCase())) {
      setManualCategories([...manualCategories, newCategory.trim()]);
      setNewCategory('');
    }
  };

  const handleUploadCategory = async (index: number) => {
    // Validate required fields
    if (!apiConfig || !apiConfig.restaurantRefId || !apiConfig.apiKey) {
      const errorMsg = 'Missing Restaurant Ref ID / Bearer Token. Go to Upload to API and set Restaurant Ref ID. Tool uses this as both restaurantrefid and location-id.';
      setUploadResults((prev) => {
        const existing = prev.find((r) => r.index === index);
        if (!existing) {
          return [...prev, { index, categoryName: allCategories[index].name, status: 'error', error: errorMsg }];
        }
        return prev.map((r) => (r.index === index ? { ...r, status: 'error', error: errorMsg } : r));
      });
      return;
    }

    const category = allCategories[index];
    setUploadResults((prev) => {
      const existing = prev.find((r) => r.index === index);
      if (!existing) {
        return [...prev, { index, categoryName: category.name, status: 'pending' }];
      }
      return prev.map((r) => (r.index === index ? { ...r, status: 'pending' } : r));
    });

    try {
      // Use enterprise category helper so we get robust refId extraction.
      const result = await createEnterpriseCategory(apiConfig, category.name);

      // Persist category refId map so item upload can reuse it (no duplicate create call).
      try {
        const key = 'menuImport_enterpriseCategoryRefMap';
        const existingRaw = localStorage.getItem(key);
        const existingMap = existingRaw ? JSON.parse(existingRaw) : {};
        existingMap[normalizeCategoryKey(category.name)] = result.refId;
        localStorage.setItem(key, JSON.stringify(existingMap));
      } catch (storageError) {
        console.warn('Failed to persist enterprise category ref map:', storageError);
      }

      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'success' } : r))
      );
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'error', error: errorMessage } : r))
      );
    }
  };

  const handleUploadAll = async () => {
    // Validate required fields
    if (!apiConfig || !apiConfig.restaurantRefId || !apiConfig.apiKey) {
      alert('⚠️ Missing Restaurant Ref ID / Bearer Token. Go to Upload to API and set Restaurant Ref ID. Tool uses this as both restaurantrefid and location-id.');
      return;
    }
    setIsUploading(true);
    for (let i = 0; i < allCategories.length; i++) {
      await handleUploadCategory(i);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    setIsUploading(false);
  };

  const handleCopyPayload = (categoryName: string) => {
    const payload = generateCategoryPayload(categoryName);
    const jsonString = JSON.stringify(payload, null, 2);
    navigator.clipboard.writeText(jsonString);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 1500);
  };

  const isCategoryNameEmpty = (categoryName: string): boolean => {
    return !categoryName || categoryName.trim() === '';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-green-50 to-emerald-50 rounded-2xl shadow-2xl p-6 border-4 border-green-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg">
              <FolderTree className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                Categories
              </h2>
              <p className="text-gray-600 mt-1 font-semibold">
                {allCategories.length} {allCategories.length === 1 ? 'category' : 'categories'} ready
                {extractedCategories.length > 0 && (
                  <span className="text-green-600 ml-2">
                    ({extractedCategories.length} from Excel, {manualCategories.length} manual)
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            {canRefresh && onRefresh && (
              <button
                onClick={onRefresh}
                className="px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
                title="Refresh this section from uploaded sheet data"
              >
                <RefreshCw className="w-5 h-5" />
                Refresh
              </button>
            )}
            <button
              onClick={() => {
                const jsonString = formatCategoriesForDisplay(allCategories);
                navigator.clipboard.writeText(jsonString);
                alert('✅ Copied to clipboard!');
              }}
              className="px-5 py-3 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Copy className="w-5 h-5" />
              Copy All
            </button>
            <button
              onClick={() => downloadCategoriesJSON(allCategories, 'categories.json')}
              className="px-5 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Download className="w-5 h-5" />
              Download
            </button>
            {allCategories.length > 0 && (
              <button
                onClick={handleUploadAll}
                disabled={isUploading}
                className="px-5 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                <Upload className="w-5 h-5" />
                Upload All
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add New Category */}
      <div className="bg-gradient-to-br from-white to-green-50/50 rounded-2xl shadow-2xl p-6 border-4 border-green-200">
        <h3 className="text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-4">
          Add New Category
        </h3>
        <div className="flex gap-3">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleAddCategory()}
            placeholder="Enter category name..."
            className="flex-1 px-5 py-3 border-4 border-green-300 rounded-xl focus:outline-none focus:ring-4 focus:ring-green-400 font-semibold shadow-md"
          />
          <button
            onClick={handleAddCategory}
            className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add
          </button>
        </div>
      </div>

      {/* Categories List */}
      <div className="bg-gradient-to-br from-white to-green-50/30 rounded-2xl shadow-2xl border-4 border-green-200">
        <div className="p-6 border-b-2 border-green-200 bg-gradient-to-r from-green-100 to-emerald-100">
          <h3 className="text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            All Categories
          </h3>
        </div>
        {allCategories.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <FolderTree className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg">No categories yet</p>
            <p className="text-sm mt-2">Add a category above or import from Excel</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {allCategories.map((category, index) => {
              const result = uploadResults.find((r) => r.index === index);
              const isEmpty = isCategoryNameEmpty(category.name);
              return (
                <div key={index} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <h4 className="text-lg font-bold text-gray-800">{category.name || '(Empty Category)'}</h4>
                      {result?.status === 'success' && (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      )}
                      {result?.status === 'error' && (
                        <XCircle className="w-5 h-5 text-red-500" />
                      )}
                      {result?.status === 'pending' && (
                        <Loader className="w-5 h-5 text-blue-500 animate-spin" />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPayloadModalCategory(category.name)}
                        className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                        title="View API payload that will be posted"
                      >
                        <Eye className="w-4 h-4" />
                        View Payload
                      </button>
                      <button
                        onClick={() => handleUploadCategory(index)}
                        disabled={result?.status === 'pending' || isEmpty}
                        className="px-5 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        title={isEmpty ? 'Cannot upload: category name is empty' : ''}
                      >
                        <Upload className="w-5 h-5" />
                        Upload
                      </button>
                    </div>
                  </div>
                  {result?.error && (
                    <p className="text-xs text-red-600 mt-2">{result.error}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Payload Modal */}
      {payloadModalCategory !== null && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalCategory(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Generated Category Payload
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  {payloadModalCategory || '(Empty Category)'} - RMS Catalog API Payload
                </p>
              </div>
              <button
                onClick={() => setPayloadModalCategory(null)}
                className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                title="Close"
              >
                <X className="w-6 h-6 text-gray-600" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-auto flex-1">
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800 font-semibold">
                  📋 This is the exact JSON payload that will be posted to the RMS Catalog API
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  Simple category format: {`{ "name": "<categoryName>" }`}
                </p>
              </div>

              {/* Warning if category name is empty */}
              {isCategoryNameEmpty(payloadModalCategory) && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded-lg">
                  <p className="text-sm text-amber-800 font-semibold">
                    ⚠️ Warning: Category name is empty
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    This payload will have an empty name field. Upload is disabled for empty categories.
                  </p>
                </div>
              )}
              
              <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                <pre className="text-green-400 text-sm font-mono">
                  {JSON.stringify(
                    generateCategoryPayload(payloadModalCategory),
                    null,
                    2
                  )}
                </pre>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => handleCopyPayload(payloadModalCategory)}
                  className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  {copySuccess ? 'Copied!' : 'Copy JSON'}
                </button>
                <button
                  onClick={() => setPayloadModalCategory(null)}
                  className="px-4 py-2 bg-gradient-to-r from-gray-300 to-gray-400 hover:from-gray-400 hover:to-gray-500 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

