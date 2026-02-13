/**
 * Category RefId Prompt Modal
 * Minimal overlay modal for entering category refId when category already exists
 */
import { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

interface CategoryRefIdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (refId: string) => void;
  categoryName: string;
}

export function CategoryRefIdModal({ isOpen, onClose, onConfirm, categoryName }: CategoryRefIdModalProps) {
  const [refId, setRefId] = useState('');

  if (!isOpen) return null;

  const handleConfirm = () => {
    const trimmed = refId.trim();
    if (trimmed) {
      onConfirm(trimmed);
      setRefId('');
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <AlertCircle className="w-6 h-6 text-amber-600" />
          <h3 className="text-xl font-bold text-gray-800">Category Already Exists</h3>
          <button
            onClick={onClose}
            className="ml-auto p-1 hover:bg-gray-200 rounded transition-colors"
            title="Close"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>
        
        <p className="text-gray-600 mb-2">
          Category <strong>{categoryName}</strong> already exists in RMS.
        </p>
        <p className="text-sm text-gray-500 mb-4">
          Please enter the category refId to upload items to this category:
        </p>
        
        <input
          type="text"
          value={refId}
          onChange={(e) => setRefId(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleConfirm()}
          placeholder="Enter category refId..."
          className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4"
          autoFocus
        />
        
        <div className="flex gap-3">
          <button
            onClick={handleConfirm}
            disabled={!refId.trim()}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            Confirm
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-semibold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

