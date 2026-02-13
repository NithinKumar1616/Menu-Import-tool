/**
 * Upload Section
 * Postman-like automated upload interface
 */
import { useState, useRef, useEffect } from 'react';
import { Upload, CheckCircle, XCircle, Loader, ChevronDown, ChevronRight, Play, FolderTree, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import { MenuItem, UploadScope, UploadLogEntry, ImportTemplate } from '../types';
import { uploadEnterpriseEverything, uploadLocationEverything, uploadBothEverything, createEnterpriseCategories, LogCallback } from '../api/uploader';

interface UploadSectionProps {
  items: MenuItem[] | null;
  defaults: ImportTemplate['defaults'] | null;
  apiConfig: any;
  menuItemsCount: number;
  categoriesCount: number;
  onRefresh?: () => void;
  canRefresh?: boolean;
}

export function UploadSection({ 
  items, 
  defaults, 
  apiConfig, 
  menuItemsCount, 
  categoriesCount,
  onRefresh,
  canRefresh
}: UploadSectionProps) {
  const [uploadScope, setUploadScope] = useState<UploadScope>('enterprise');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [uploadLog, setUploadLog] = useState<UploadLogEntry[]>([]);
  const [expandedLogEntries, setExpandedLogEntries] = useState<Set<number>>(new Set());
  const logEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [uploadLog]);

  // Validate API config
  const validateConfig = (): string | null => {
    if (!apiConfig) {
      return 'API configuration is required. Please configure API settings above.';
    }
    if (!apiConfig.apiKey) {
      return 'API key (Bearer token) is required.';
    }
    if (uploadScope === 'location' || uploadScope === 'both') {
      if (!apiConfig.restaurantRefId) {
        return 'Restaurant Ref ID is required for location upload.';
      }
    }
    if (!items || items.length === 0) {
      return 'No menu items to upload. Please import a file first.';
    }
    if (!defaults) {
      return 'Default settings are required. Please complete the import process.';
    }
    return null;
  };

  // Log callback
  const handleLog: LogCallback = (entry: UploadLogEntry) => {
    setUploadLog((prev) => [...prev, entry]);
    
    // Update progress for items
    if (entry.type === 'item') {
      setUploadProgress((prev) => ({
        current: prev.current + 1,
        total: prev.total,
      }));
    }
  };

  // Upload categories only (Enterprise)
  const handleUploadCategories = async () => {
    const error = validateConfig();
    if (error) {
      alert(`⚠️ ${error}`);
      return;
    }

    if (uploadScope !== 'enterprise' && uploadScope !== 'both') {
      alert('⚠️ Category upload is only available for Enterprise scope.');
      return;
    }

    setIsUploading(true);
    setUploadLog([]);

    try {
      await createEnterpriseCategories(apiConfig, items!, handleLog);
    } catch (error) {
      alert(`❌ Error uploading categories: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsUploading(false);
    }
  };

  // Upload items only
  const handleUploadItems = async () => {
    const error = validateConfig();
    if (error) {
      alert(`⚠️ ${error}`);
      return;
    }

    setIsUploading(true);
    setUploadLog([]);
    setUploadProgress({ current: 0, total: items?.length || 0 });

    try {
      if (uploadScope === 'enterprise') {
        await uploadEnterpriseEverything(apiConfig, items!, defaults!, handleLog);
      } else if (uploadScope === 'location') {
        await uploadLocationEverything(apiConfig, items!, defaults!, handleLog);
      } else if (uploadScope === 'both') {
        await uploadBothEverything(apiConfig, items!, defaults!, handleLog);
      }
    } catch (error) {
      alert(`❌ Error uploading items: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsUploading(false);
      setUploadProgress({ current: 0, total: 0 });
    }
  };

  // Upload everything
  const handleUploadEverything = async () => {
    const error = validateConfig();
    if (error) {
      alert(`⚠️ ${error}`);
      return;
    }

    setIsUploading(true);
    setUploadLog([]);
    setUploadProgress({ current: 0, total: items?.length || 0 });

    try {
      if (uploadScope === 'enterprise' || uploadScope === 'both') {
        await uploadEnterpriseEverything(apiConfig, items!, defaults!, handleLog);
      }
      
      if (uploadScope === 'location' || uploadScope === 'both') {
        await uploadLocationEverything(apiConfig, items!, defaults!, handleLog);
      }
    } catch (error) {
      alert(`❌ Error uploading: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsUploading(false);
      setUploadProgress({ current: 0, total: 0 });
    }
  };

  const toggleLogEntry = (index: number) => {
    setExpandedLogEntries((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const successCount = uploadLog.filter((e) => e.status === 'success').length;
  const errorCount = uploadLog.filter((e) => e.status === 'error').length;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-white via-blue-50 to-indigo-50 rounded-2xl shadow-2xl p-6 border-4 border-blue-300">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
              <Upload className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Upload to API
              </h2>
              <p className="text-gray-600 mt-1 font-semibold">Automated Postman-like upload workflow</p>
            </div>
          </div>
          <div>
            {canRefresh && onRefresh && (
              <button
                onClick={onRefresh}
                className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
                title="Refresh this section from uploaded sheet data"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-5 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-2xl border-4 border-blue-300 shadow-xl">
            <div className="flex items-center gap-3 mb-2">
              <FileText className="w-6 h-6 text-white drop-shadow-lg" />
              <span className="font-bold text-white">Menu Items</span>
            </div>
            <p className="text-4xl font-bold text-white drop-shadow-lg">{menuItemsCount}</p>
          </div>
          <div className="p-5 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl border-4 border-green-300 shadow-xl">
            <div className="flex items-center gap-3 mb-2">
              <FolderTree className="w-6 h-6 text-white drop-shadow-lg" />
              <span className="font-bold text-white">Categories</span>
            </div>
            <p className="text-4xl font-bold text-white drop-shadow-lg">{categoriesCount}</p>
          </div>
        </div>

        {/* Scope Selector */}
        <div className="mb-6">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Upload Scope
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setUploadScope('location')}
              disabled={isUploading}
              className={`px-4 py-2 rounded-xl font-bold transition-all ${
                uploadScope === 'location'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Location
            </button>
            <button
              onClick={() => setUploadScope('enterprise')}
              disabled={isUploading}
              className={`px-4 py-2 rounded-xl font-bold transition-all ${
                uploadScope === 'enterprise'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Enterprise
            </button>
            <button
              onClick={() => setUploadScope('both')}
              disabled={isUploading}
              className={`px-4 py-2 rounded-xl font-bold transition-all ${
                uploadScope === 'both'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Both
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 mb-6">
          {(uploadScope === 'enterprise' || uploadScope === 'both') && (
            <button
              onClick={handleUploadCategories}
              disabled={isUploading}
              className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <FolderTree className="w-5 h-5" />
              Upload Categories
            </button>
          )}
          <button
            onClick={handleUploadItems}
            disabled={isUploading}
            className="px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <FileText className="w-5 h-5" />
            Upload Items
          </button>
          <button
            onClick={handleUploadEverything}
            disabled={isUploading}
            className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            Upload Everything
          </button>
        </div>

        {/* Progress Indicator */}
        {isUploading && (
          <div className="mb-4 p-4 bg-blue-50 border-2 border-blue-300 rounded-xl">
            <div className="flex items-center gap-3">
              <Loader className="w-5 h-5 text-blue-600 animate-spin" />
              <span className="font-semibold text-blue-800">
                {uploadProgress.total > 0
                  ? `Uploading ${uploadProgress.current}/${uploadProgress.total} items...`
                  : 'Uploading...'}
              </span>
            </div>
          </div>
        )}

        {/* Validation Error */}
        {validateConfig() && !isUploading && (
          <div className="mb-4 p-4 bg-amber-50 border-2 border-amber-300 rounded-xl">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <p className="text-amber-800 font-semibold">{validateConfig()}</p>
            </div>
          </div>
        )}

        {/* Run Log */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-800">Run Log</h3>
            {uploadLog.length > 0 && (
              <div className="flex items-center gap-4 text-sm">
                <span className="text-green-600 font-semibold">
                  ✓ {successCount} success
                </span>
                <span className="text-red-600 font-semibold">
                  ✗ {errorCount} errors
                </span>
              </div>
            )}
          </div>

          <div className="bg-gray-900 rounded-xl p-4 max-h-96 overflow-y-auto">
            {uploadLog.length === 0 ? (
              <p className="text-gray-400 text-sm">No uploads yet. Click a button above to start.</p>
            ) : (
              <div className="space-y-2">
                {uploadLog.map((entry, index) => {
                  const isExpanded = expandedLogEntries.has(index);
                  const isSuccess = entry.status === 'success';
                  
                  return (
                    <div
                      key={index}
                      className={`border-l-4 rounded p-3 ${
                        isSuccess
                          ? 'bg-green-900/20 border-green-500'
                          : 'bg-red-900/20 border-red-500'
                      }`}
                    >
                      <div
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => toggleLogEntry(index)}
                      >
                        <div className="flex items-center gap-3 flex-1">
                          {isSuccess ? (
                            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
                          ) : (
                            <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-1 rounded text-xs font-bold ${
                                entry.scope === 'enterprise' ? 'bg-purple-600 text-white' :
                                entry.scope === 'location' ? 'bg-blue-600 text-white' :
                                'bg-gray-600 text-white'
                              }`}>
                                {entry.scope}
                              </span>
                              <span className={`px-2 py-1 rounded text-xs font-bold ${
                                entry.type === 'category' ? 'bg-yellow-600 text-white' : 'bg-cyan-600 text-white'
                              }`}>
                                {entry.type}
                              </span>
                              <span className="text-white font-semibold truncate">{entry.name}</span>
                            </div>
                            <p className="text-gray-400 text-xs mt-1 truncate">{entry.endpoint}</p>
                            {entry.message && (
                              <p className={`text-xs mt-1 ${
                                isSuccess ? 'text-green-300' : 'text-red-300'
                              }`}>
                                {entry.message}
                              </p>
                            )}
                            {entry.httpStatus && (
                              <span className="text-gray-500 text-xs">HTTP {entry.httpStatus}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex-shrink-0 ml-2">
                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                      </div>
                      
                      {isExpanded && entry.responseSnippet && (
                        <div className="mt-3 p-3 bg-gray-800 rounded border border-gray-700">
                          <pre className="text-green-400 text-xs overflow-x-auto">
                            {JSON.stringify(entry.responseSnippet, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={logEndRef} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
