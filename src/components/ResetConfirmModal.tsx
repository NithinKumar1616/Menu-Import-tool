/**
 * Reset Confirmation Modal
 * Confirms before clearing all import data
 */
import React from 'react';
import { X, AlertTriangle } from 'lucide-react';

interface ResetConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ResetConfirmModal({ isOpen, onClose, onConfirm }: ResetConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-red-100 to-orange-100 flex items-center justify-between">
          <h3 className="text-xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
            Reset Import
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-lg transition-colors" title="Close">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-1" />
            <p className="text-red-800 text-sm">
              This will clear the current sheet and all progress. All uploaded data, categories, modifiers, and refId mappings will be removed.
            </p>
          </div>

          <p className="text-gray-700">
            Are you sure you want to reset? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transition-all"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className="px-5 py-2 bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-600 hover:to-orange-700 text-white rounded-xl font-bold shadow-md hover:shadow-lg transition-all"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

