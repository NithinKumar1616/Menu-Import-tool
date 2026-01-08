/**
 * Upload Section
 * Final upload and summary
 */
import { Upload, CheckCircle, FileText, FolderTree, Tags, Settings } from 'lucide-react';

interface UploadSectionProps {
  menuItemsCount: number;
  categoriesCount: number;
  apiConfig: any;
}

export function UploadSection({ menuItemsCount, categoriesCount, apiConfig }: UploadSectionProps) {
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-white via-blue-50 to-indigo-50 rounded-2xl shadow-2xl p-6 border-4 border-blue-300">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <Upload className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Upload to API
            </h2>
            <p className="text-gray-600 mt-1 font-semibold">Review and upload everything to your system</p>
          </div>
        </div>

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

        <div className="p-6 bg-gray-50 rounded-xl border-2 border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-4">Upload Instructions</h3>
          <ol className="space-y-2 text-sm text-gray-700 list-decimal list-inside">
            <li>Go to <strong>Categories</strong> section and upload all categories first</li>
            <li>Go to <strong>Menu Items</strong> section and upload all items</li>
            <li>Check each section for upload status</li>
            <li>Green checkmarks indicate successful uploads</li>
          </ol>
        </div>

        {(!apiConfig || !apiConfig.endpoint || !apiConfig.restaurantRefId) && (
          <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl">
            <p className="text-amber-800 font-semibold">
              ⚠️ Please configure API settings before uploading
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

