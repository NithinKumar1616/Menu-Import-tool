/**
 * Upload Scope Selection Modal
 * Minimal overlay modal for choosing Location or Enterprise upload
 */
import { X } from 'lucide-react';

interface UploadScopeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (scope: 'location' | 'enterprise') => void;
  itemName: string;
}

export function UploadScopeModal({ isOpen, onClose, onSelect, itemName }: UploadScopeModalProps) {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-gray-800">Choose Upload Target</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
            title="Close"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>
        
        <p className="text-gray-600 mb-4">
          Upload <strong>{itemName}</strong> to:
        </p>
        
        <div className="flex gap-3">
          <button
            onClick={() => {
              onSelect('location');
              onClose();
            }}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all"
          >
            Location
          </button>
          <button
            onClick={() => {
              onSelect('enterprise');
              onClose();
            }}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all"
          >
            Enterprise
          </button>
        </div>
        
        <button
          onClick={onClose}
          className="w-full mt-3 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-semibold transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

