/**
 * Modifiers Section
 * Accordion view of modifiers grouped by groupName, similar to Menu Items
 * Supports both Enterprise and Location modes
 */
import { useState, useMemo } from 'react';
import { Settings, Upload, CheckCircle, XCircle, Loader, Eye, X, ChevronDown, ChevronRight, Copy, AlertTriangle, RefreshCw } from 'lucide-react';
import { MenuItem } from '../types';
import { createEnterpriseModifierType } from '../api/enterpriseModifierType';
import { addEnterpriseModifiers } from '../api/enterpriseModifiers';
import { buildEnterpriseModifiersPayload } from '../api/modifierPayload';
import { createLocationModifierType } from '../api/locationModifierType';
import { addLocationModifier, convertModifierToLocationPayload } from '../api/locationModifiers';
import { buildLocationModifierTypePayload, buildLocationModifierPayload } from '../api/locationModifierPayload';
import { normalizeCategoryKey } from '../utils/categoryKey';
import { extractModifierGroupsFromMenuItems, ExtractedModifierGroup } from '../utils/modifierExtraction';

interface ModifiersSectionProps {
  apiConfig: any;
  items: MenuItem[] | null;
  mode: 'enterprise' | 'location';
  onRefresh?: () => void;
  canRefresh?: boolean;
}

// Storage keys
const ENTERPRISE_MODIFIER_TYPE_MAP_KEY = 'menuImport_enterpriseModifierTypeRefMap';
const ENTERPRISE_UPLOADED_MODIFIERS_MAP_KEY = 'menuImport_enterpriseUploadedModifiersMap';
const LOCATION_MODIFIER_TYPE_MAP_KEY = 'menuImport_locationModifierTypeRefMap';
const LOCATION_UPLOADED_MODIFIERS_MAP_KEY = 'menuImport_locationUploadedModifiersMap';

/**
 * Load modifier type refId map from localStorage
 */
function loadModifierTypeRefMap(mode: 'enterprise' | 'location'): Record<string, string> {
  const key = mode === 'enterprise' ? ENTERPRISE_MODIFIER_TYPE_MAP_KEY : LOCATION_MODIFIER_TYPE_MAP_KEY;
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {};
}

/**
 * Save modifier type refId map to localStorage
 */
function saveModifierTypeRefMap(mode: 'enterprise' | 'location', map: Record<string, string>): void {
  const key = mode === 'enterprise' ? ENTERPRISE_MODIFIER_TYPE_MAP_KEY : LOCATION_MODIFIER_TYPE_MAP_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save modifier type ref map:', error);
  }
}

/**
 * Load uploaded modifiers map from localStorage
 */
function loadUploadedModifiersMap(mode: 'enterprise' | 'location'): Record<string, string[]> {
  const key = mode === 'enterprise' ? ENTERPRISE_UPLOADED_MODIFIERS_MAP_KEY : LOCATION_UPLOADED_MODIFIERS_MAP_KEY;
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {};
}

/**
 * Save uploaded modifiers map to localStorage
 */
function saveUploadedModifiersMap(mode: 'enterprise' | 'location', map: Record<string, string[]>): void {
  const key = mode === 'enterprise' ? ENTERPRISE_UPLOADED_MODIFIERS_MAP_KEY : LOCATION_UPLOADED_MODIFIERS_MAP_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save uploaded modifiers map:', error);
  }
}

/**
 * Resolve modifier type ID (Enterprise - creates if needed)
 */
async function resolveEnterpriseModifierTypeId(
  apiConfig: any,
  groupName: string
): Promise<string | null> {
  if (!groupName || groupName.trim() === '') {
    return null;
  }

  const map = loadModifierTypeRefMap('enterprise');
  const normalizedKey = normalizeCategoryKey(groupName);

  if (map[normalizedKey]) {
    return map[normalizedKey];
  }

  try {
    const result = await createEnterpriseModifierType(apiConfig, groupName);
    map[normalizedKey] = result.id;
    saveModifierTypeRefMap('enterprise', map);
    return result.id;
  } catch (error: any) {
    if (error?.status === 409 || error?.message?.includes('409') || 
        error?.message?.includes('duplicate') || error?.message?.includes('already exists')) {
      let id: string | undefined;
      if (error.responseJson) {
        id = error.responseJson.refId || error.responseJson.id || 
             error.responseJson.data?.refId || error.responseJson.data?.id;
      }
      if (!id && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          id = parsed.refId || parsed.id || parsed.data?.refId || parsed.data?.id;
        } catch {}
      }
      if (id) {
        map[normalizedKey] = id;
        saveModifierTypeRefMap('enterprise', map);
        return id;
      }
      throw new Error(`Modifier type "${groupName}" already exists but its ID could not be resolved.`);
    }
    throw error;
  }
}

/**
 * Create location modifier type (separate button, doesn't auto-create)
 */
async function createLocationModifierTypeGroup(
  apiConfig: any,
  groupName: string
): Promise<string | null> {
  if (!groupName || groupName.trim() === '') {
    return null;
  }

  const map = loadModifierTypeRefMap('location');
  const normalizedKey = normalizeCategoryKey(groupName);

  // Check if already exists
  if (map[normalizedKey]) {
    // Show toast
    const notification = document.createElement('div');
    notification.textContent = `Group "${groupName}" already created`;
    notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: #fff; padding: 12px 16px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; max-width: 400px; font-size: 14px;';
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
    return map[normalizedKey];
  }

  try {
    const result = await createLocationModifierType(apiConfig, groupName);
    map[normalizedKey] = result.id;
    saveModifierTypeRefMap('location', map);
    return result.id;
  } catch (error: any) {
    if (error?.status === 409 || error?.message?.includes('409') || 
        error?.message?.includes('duplicate') || error?.message?.includes('already exists')) {
      let id: string | undefined;
      if (error.responseJson) {
        id = error.responseJson.refId || error.responseJson.id || 
             error.responseJson.data?.refId || error.responseJson.data?.id;
      }
      if (!id && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          id = parsed.refId || parsed.id || parsed.data?.refId || parsed.data?.id;
        } catch {}
      }
      if (id) {
        map[normalizedKey] = id;
        saveModifierTypeRefMap('location', map);
        return id;
      }
      throw new Error(`Modifier type "${groupName}" already exists but its ID could not be resolved.`);
    }
    throw error;
  }
}

export function ModifiersSection({ apiConfig, items, mode, onRefresh, canRefresh }: ModifiersSectionProps) {
  // Extract modifier groups from items
  const extractedGroups = useMemo(() => {
    if (!items || items.length === 0) {
      return [];
    }
    return extractModifierGroupsFromMenuItems(items);
  }, [items]);

  // State for accordion
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [groupUploadStatus, setGroupUploadStatus] = useState<Record<string, {
    status: 'success' | 'error' | 'pending';
    error?: string;
    httpStatus?: number;
  }>>({});
  const [modifierUploadStatus, setModifierUploadStatus] = useState<Record<string, Record<string, {
    status: 'success' | 'error' | 'pending';
    error?: string;
    httpStatus?: number;
  }>>>({});
  const [payloadModalGroup, setPayloadModalGroup] = useState<string | null>(null);
  const [payloadModalModifier, setPayloadModalModifier] = useState<{ groupName: string; modifierName: string; modifierPrice?: number } | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Expand/Collapse handlers
  const toggleGroup = (groupName: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupName)) {
        next.delete(groupName);
      } else {
        next.add(groupName);
      }
      return next;
    });
  };

  const expandAll = () => {
    const allGroups = new Set(extractedGroups.map(g => g.groupName));
    setExpandedGroups(allGroups);
  };

  const collapseAll = () => {
    setExpandedGroups(new Set());
  };

  // Enterprise: Handle upload group (bulk)
  const handleUploadGroupEnterprise = async (group: ExtractedModifierGroup) => {
    if (!apiConfig || !apiConfig.apiKey) {
      alert('⚠️ Please configure API settings first. Bearer token (API key) is required.');
      return;
    }

    const groupName = group.groupName.trim();
    if (!groupName) {
      alert('⚠️ Modifier group name is required');
      return;
    }

    const uploadedMap = loadUploadedModifiersMap('enterprise');
    const normalizedKey = normalizeCategoryKey(groupName);
    const uploadedNames = new Set((uploadedMap[normalizedKey] || []).map(n => n.toLowerCase()));

    const newModifiers = group.modifiers.filter(mod => {
      const normalizedName = mod.name.toLowerCase();
      return !uploadedNames.has(normalizedName);
    });

    if (newModifiers.length === 0) {
      const notification = document.createElement('div');
      notification.textContent = `All modifiers in "${groupName}" have already been uploaded.`;
      notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: #fff; padding: 12px 16px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; max-width: 400px; font-size: 14px;';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
      return;
    }

    setGroupUploadStatus(prev => ({
      ...prev,
      [groupName]: { status: 'pending' },
    }));

    try {
      const modifierTypeId = await resolveEnterpriseModifierTypeId(apiConfig, groupName);
      if (!modifierTypeId) {
        throw new Error(`Failed to resolve modifier type ID for group "${groupName}"`);
      }

      const validModifiers = newModifiers.filter(mod => {
        const modName = mod.name.trim();
        if (!modName || modName === '') {
          console.warn(`Skipping modifier with empty name in group "${groupName}"`);
          return false;
        }
        const price = mod.price || 0;
        if (price < 0) {
          console.warn(`Skipping modifier "${modName}" with negative price: ${price}`);
          return false;
        }
        return true;
      });

      if (validModifiers.length === 0) {
        throw new Error('No valid modifiers to upload after filtering');
      }

      const modifiersPayload = buildEnterpriseModifiersPayload(validModifiers);
      await addEnterpriseModifiers(apiConfig, modifierTypeId, modifiersPayload.modifiers);

      const uploadedNamesList = (uploadedMap[normalizedKey] || []).concat(
        validModifiers.map(m => m.name.toLowerCase())
      );
      uploadedMap[normalizedKey] = uploadedNamesList;
      saveUploadedModifiersMap('enterprise', uploadedMap);

      setGroupUploadStatus(prev => ({
        ...prev,
        [groupName]: { status: 'success' },
      }));
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      const httpStatus = error?.status;
      setGroupUploadStatus(prev => ({
        ...prev,
        [groupName]: { status: 'error', error: errorMessage, httpStatus },
      }));
    }
  };

  // Location: Handle create group
  const handleCreateGroupLocation = async (groupName: string) => {
    if (!apiConfig || !apiConfig.apiKey || !apiConfig.restaurantRefId) {
      alert('⚠️ Please configure API settings first. Bearer token and Restaurant Ref ID are required.');
      return;
    }

    setGroupUploadStatus(prev => ({
      ...prev,
      [groupName]: { status: 'pending' },
    }));

    try {
      const modifierTypeId = await createLocationModifierTypeGroup(apiConfig, groupName);
      if (modifierTypeId) {
        setGroupUploadStatus(prev => ({
          ...prev,
          [groupName]: { status: 'success' },
        }));
      } else {
        throw new Error('Failed to create modifier type group');
      }
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      const httpStatus = error?.status;
      setGroupUploadStatus(prev => ({
        ...prev,
        [groupName]: { status: 'error', error: errorMessage, httpStatus },
      }));
    }
  };

  // Location: Handle upload single modifier
  const handleUploadModifierLocation = async (groupName: string, modifier: { name: string; price?: number }) => {
    if (!apiConfig || !apiConfig.apiKey || !apiConfig.restaurantRefId) {
      alert('⚠️ Please configure API settings first. Bearer token and Restaurant Ref ID are required.');
      return;
    }

    const modName = modifier.name.trim();
    if (!modName || modName === '') {
      alert('⚠️ Modifier name is required');
      return;
    }

    const price = modifier.price || 0;
    if (price < 0) {
      alert('⚠️ Modifier price cannot be negative');
      return;
    }

    // Check if group exists
    const map = loadModifierTypeRefMap('location');
    const normalizedKey = normalizeCategoryKey(groupName);
    const modifierTypeId = map[normalizedKey];

    if (!modifierTypeId) {
      alert('⚠️ Please create the group first before uploading modifiers.');
      return;
    }

    // Check if already uploaded
    const uploadedMap = loadUploadedModifiersMap('location');
    const uploadedNames = new Set((uploadedMap[normalizedKey] || []).map(n => n.toLowerCase()));
    if (uploadedNames.has(modName.toLowerCase())) {
      const notification = document.createElement('div');
      notification.textContent = `Modifier "${modName}" has already been uploaded.`;
      notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: #fff; padding: 12px 16px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; max-width: 400px; font-size: 14px;';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
      return;
    }

    // Set pending state
    setModifierUploadStatus(prev => ({
      ...prev,
      [groupName]: {
        ...(prev[groupName] || {}),
        [modName]: { status: 'pending' },
      },
    }));

    try {
      const modifierPayload = convertModifierToLocationPayload(modifier);
      await addLocationModifier(apiConfig, modifierTypeId, modifierPayload);

      // Update uploaded map
      const uploadedNamesList = (uploadedMap[normalizedKey] || []).concat([modName.toLowerCase()]);
      uploadedMap[normalizedKey] = uploadedNamesList;
      saveUploadedModifiersMap('location', uploadedMap);

      // Set success state
      setModifierUploadStatus(prev => ({
        ...prev,
        [groupName]: {
          ...(prev[groupName] || {}),
          [modName]: { status: 'success' },
        },
      }));
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      const httpStatus = error?.status;
      setModifierUploadStatus(prev => ({
        ...prev,
        [groupName]: {
          ...(prev[groupName] || {}),
          [modName]: { status: 'error', error: errorMessage, httpStatus },
        },
      }));
    }
  };

  // Location: Handle upload entire group (all modifiers in one click, sequentially)
  const handleUploadGroupLocation = async (group: ExtractedModifierGroup) => {
    if (!apiConfig || !apiConfig.apiKey || !apiConfig.restaurantRefId) {
      alert('⚠️ Please configure API settings first. Bearer token and Restaurant Ref ID are required.');
      return;
    }

    const groupName = group.groupName.trim();
    if (!groupName) {
      alert('⚠️ Modifier group name is required');
      return;
    }

    setGroupUploadStatus(prev => ({
      ...prev,
      [groupName]: { status: 'pending' },
    }));

    try {
      // Ensure modifier type exists (create if needed)
      const modifierTypeId = await createLocationModifierTypeGroup(apiConfig, groupName);
      if (!modifierTypeId) {
        throw new Error(`Failed to create/resolve location modifier type for "${groupName}"`);
      }

      const normalizedKey = normalizeCategoryKey(groupName);
      const uploadedMap = loadUploadedModifiersMap('location');
      const uploadedNamesSet = new Set((uploadedMap[normalizedKey] || []).map(n => n.toLowerCase()));

      let successCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      for (const modifier of group.modifiers) {
        const modName = modifier.name.trim();
        if (!modName) {
          skippedCount++;
          continue;
        }

        // Skip already-uploaded modifiers
        if (uploadedNamesSet.has(modName.toLowerCase())) {
          skippedCount++;
          continue;
        }

        // Set per-modifier pending state
        setModifierUploadStatus(prev => ({
          ...prev,
          [groupName]: {
            ...(prev[groupName] || {}),
            [modName]: { status: 'pending' },
          },
        }));

        try {
          const payload = convertModifierToLocationPayload(modifier);
          await addLocationModifier(apiConfig, modifierTypeId, payload);

          uploadedNamesSet.add(modName.toLowerCase());
          uploadedMap[normalizedKey] = Array.from(uploadedNamesSet);
          saveUploadedModifiersMap('location', uploadedMap);

          setModifierUploadStatus(prev => ({
            ...prev,
            [groupName]: {
              ...(prev[groupName] || {}),
              [modName]: { status: 'success' },
            },
          }));
          successCount++;
        } catch (error: any) {
          const errorMessage = error?.message || error?.responseText || 'Network error';
          const isDuplicate =
            errorMessage.toLowerCase().includes('already') ||
            errorMessage.toLowerCase().includes('duplicate');

          if (isDuplicate) {
            uploadedNamesSet.add(modName.toLowerCase());
            uploadedMap[normalizedKey] = Array.from(uploadedNamesSet);
            saveUploadedModifiersMap('location', uploadedMap);

            setModifierUploadStatus(prev => ({
              ...prev,
              [groupName]: {
                ...(prev[groupName] || {}),
                [modName]: { status: 'success' },
              },
            }));
            skippedCount++;
            continue;
          }

          setModifierUploadStatus(prev => ({
            ...prev,
            [groupName]: {
              ...(prev[groupName] || {}),
              [modName]: { status: 'error', error: errorMessage, httpStatus: error?.status },
            },
          }));
          failedCount++;
        }
      }

      if (failedCount > 0) {
        setGroupUploadStatus(prev => ({
          ...prev,
          [groupName]: {
            status: 'error',
            error: `Uploaded: ${successCount}, Skipped: ${skippedCount}, Failed: ${failedCount}`,
          },
        }));
      } else {
        setGroupUploadStatus(prev => ({
          ...prev,
          [groupName]: { status: 'success' },
        }));
      }
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      const httpStatus = error?.status;
      setGroupUploadStatus(prev => ({
        ...prev,
        [groupName]: { status: 'error', error: errorMessage, httpStatus },
      }));
    }
  };

  // Handle copy payload
  const handleCopyPayload = (jsonString: string) => {
    navigator.clipboard.writeText(jsonString);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 1500);
  };

  const modeLabel = mode === 'enterprise' ? 'Enterprise' : 'Location';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-orange-50 to-amber-50 rounded-2xl shadow-2xl p-6 border-4 border-orange-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl shadow-lg">
              <Settings className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
                Modifiers ({modeLabel})
              </h2>
              <p className="text-gray-600 mt-1 font-semibold">
                {extractedGroups.length} {extractedGroups.length === 1 ? 'group' : 'groups'} ready
                {items && items.length > 0 && (
                  <span className="text-orange-600 ml-2">
                    (extracted from {items.length} {items.length === 1 ? 'item' : 'items'})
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
          </div>
        </div>
      </div>

      {/* Groups List or Empty State */}
      {extractedGroups.length === 0 ? (
        <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl shadow-2xl border-4 border-orange-200 p-12 text-center">
          <Settings className="w-16 h-16 text-orange-400 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-700 mb-2">No Modifier Groups Yet</h3>
          <p className="text-gray-600 mb-6">
            {items && items.length > 0 
              ? 'No modifier groups found in uploaded file'
              : 'Upload a CSV or Excel file with modifiers to get started'}
          </p>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl shadow-2xl border-4 border-orange-200">
          <div className="p-6 border-b-2 border-orange-200 bg-gradient-to-r from-orange-100 to-amber-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
                Modifiers by Group
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={expandAll}
                  className="px-3 py-1.5 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                >
                  Expand All
                </button>
                <button
                  onClick={collapseAll}
                  className="px-3 py-1.5 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                >
                  Collapse All
                </button>
              </div>
            </div>
          </div>
          
          <div className="divide-y divide-gray-200">
            {extractedGroups.map((group) => {
              const isExpanded = expandedGroups.has(group.groupName);
              const modifierCount = group.modifiers.length;
              const groupStatus = groupUploadStatus[group.groupName];
              const isGroupUploading = groupStatus?.status === 'pending';
              const map = loadModifierTypeRefMap(mode);
              const normalizedKey = normalizeCategoryKey(group.groupName);
              const groupExists = !!map[normalizedKey];
              
              return (
                <div key={group.groupName} className="border-b border-gray-200">
                  {/* Group Header */}
                  <button
                    onClick={() => toggleGroup(group.groupName)}
                    className="w-full p-4 bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 transition-colors flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-orange-600" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-orange-600" />
                      )}
                      <h4 className="text-lg font-bold text-orange-700">
                        {group.groupName}
                      </h4>
                      <span className="px-2 py-1 bg-orange-200 text-orange-800 rounded-full text-xs font-semibold">
                        {modifierCount} {modifierCount === 1 ? 'modifier' : 'modifiers'}
                      </span>
                      {groupStatus?.status === 'success' && (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      )}
                      {groupStatus?.status === 'error' && (
                        <XCircle className="w-5 h-5 text-red-500" />
                      )}
                      {isGroupUploading && (
                        <Loader className="w-5 h-5 text-blue-500 animate-spin" />
                      )}
                    </div>
                  </button>
                  
                  {/* Group Modifiers (only render if expanded) */}
                  {isExpanded && (
                    <div className="bg-white">
                      {/* Group Actions */}
                      <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between flex-wrap gap-2">
                        {mode === 'enterprise' ? (
                          <>
                            <button
                              onClick={() => setPayloadModalGroup(group.groupName)}
                              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                              title="View Enterprise API payload that will be posted"
                            >
                              <Eye className="w-4 h-4" />
                              View Payload (Enterprise)
                            </button>
                            <button
                              onClick={() => handleUploadGroupEnterprise(group)}
                              disabled={isGroupUploading || !group.groupName.trim()}
                              className="px-5 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                              <Upload className="w-5 h-5" />
                              Upload Group
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => setPayloadModalGroup(group.groupName)}
                              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                              title="View Location API payload for creating group"
                            >
                              <Eye className="w-4 h-4" />
                              View JSON (Create Group)
                            </button>
                            <button
                              onClick={() => handleCreateGroupLocation(group.groupName)}
                              disabled={isGroupUploading || !group.groupName.trim() || groupExists}
                              className="px-5 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                              {groupExists ? (
                                <>
                                  <CheckCircle className="w-5 h-5" />
                                  Group Created
                                </>
                              ) : (
                                <>
                                  <Upload className="w-5 h-5" />
                                  Create Group
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleUploadGroupLocation(group)}
                              disabled={isGroupUploading || !group.groupName.trim()}
                              className="px-5 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                              title="Upload all modifiers in this group to Location"
                            >
                              <Upload className="w-5 h-5" />
                              Upload Group
                            </button>
                          </>
                        )}
                      </div>

                      {/* Error Display for Group */}
                      {groupStatus?.error && (
                        <div className="p-4 bg-red-50 border-l-4 border-red-500">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-red-700 mb-1">
                                {mode === 'enterprise' ? 'Upload Failed' : 'Create Group Failed'}{groupStatus.httpStatus ? ` (HTTP ${groupStatus.httpStatus})` : ''}
                              </p>
                              <p className="text-xs text-red-600">{groupStatus.error}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Location: Show message if group not created */}
                      {mode === 'location' && !groupExists && !isGroupUploading && (
                        <div className="p-4 bg-amber-50 border-l-4 border-amber-500">
                          <p className="text-sm text-amber-700">
                            ⚠️ Create group first before uploading modifiers
                          </p>
                        </div>
                      )}

                      {/* Modifiers List */}
                      <div className="divide-y divide-gray-100">
                        {group.modifiers.map((modifier, modIndex) => {
                          const uploadedMap = loadUploadedModifiersMap(mode);
                          const uploadedNames = new Set((uploadedMap[normalizedKey] || []).map(n => n.toLowerCase()));
                          const isUploaded = uploadedNames.has(modifier.name.toLowerCase());
                          const modStatus = modifierUploadStatus[group.groupName]?.[modifier.name];
                          const isModUploading = modStatus?.status === 'pending';
                          
                          return (
                            <div
                              key={modIndex}
                              className="p-4 hover:bg-gray-50 transition-colors"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <h5 className="text-base font-semibold text-gray-800">
                                      {modifier.name}
                                    </h5>
                                    {isUploaded && (
                                      <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-semibold">
                                        Uploaded
                                      </span>
                                    )}
                                    {modStatus?.status === 'success' && (
                                      <CheckCircle className="w-4 h-4 text-green-500" />
                                    )}
                                    {modStatus?.status === 'error' && (
                                      <XCircle className="w-4 h-4 text-red-500" />
                                    )}
                                    {isModUploading && (
                                      <Loader className="w-4 h-4 text-blue-500 animate-spin" />
                                    )}
                                  </div>
                                  <p className="text-sm text-gray-600 mt-1">
                                    Price: ${modifier.price || 0}
                                  </p>
                                  {modStatus?.error && (
                                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                                      <p className="text-xs text-red-600">
                                        {modStatus.httpStatus ? `HTTP ${modStatus.httpStatus}: ` : ''}{modStatus.error}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                {mode === 'location' && (
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => setPayloadModalModifier({
                                        groupName: group.groupName,
                                        modifierName: modifier.name,
                                        modifierPrice: modifier.price,
                                      })}
                                      className="px-3 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-1"
                                    >
                                      <Eye className="w-3 h-3" />
                                      View JSON
                                    </button>
                                    <button
                                      onClick={() => handleUploadModifierLocation(group.groupName, modifier)}
                                      disabled={!groupExists || isModUploading || isUploaded}
                                      className="px-4 py-1.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-lg font-semibold text-sm shadow-md hover:shadow-lg transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                    >
                                      <Upload className="w-3 h-3" />
                                      Upload
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Payload Modal - Group Create (Location) */}
      {payloadModalGroup !== null && mode === 'location' && (() => {
        const group = extractedGroups.find(g => g.groupName === payloadModalGroup);
        if (!group) return null;

        const payload = buildLocationModifierTypePayload(group.groupName);
        const jsonString = JSON.stringify(payload, null, 2);

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalGroup(null)}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    Generated Payload (Location)
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {group.groupName} - Location RMS Create Modifier Type API Payload
                  </p>
                </div>
                <button onClick={() => setPayloadModalGroup(null)} className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                  <X className="w-6 h-6 text-gray-600" />
                </button>
              </div>
              <div className="p-6 overflow-auto flex-1">
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800 font-semibold">
                    📋 This is the exact JSON payload that will be posted to create the modifier type
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Endpoint: POST /client/location/groups/modifier-types
                  </p>
                </div>
                <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                  <pre className="text-green-400 text-sm font-mono">{jsonString}</pre>
                </div>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => handleCopyPayload(jsonString)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {copySuccess ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button
                    onClick={() => setPayloadModalGroup(null)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-300 to-gray-400 hover:from-gray-400 hover:to-gray-500 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Payload Modal - Enterprise Group Upload */}
      {payloadModalGroup !== null && mode === 'enterprise' && (() => {
        const group = extractedGroups.find(g => g.groupName === payloadModalGroup);
        if (!group) return null;

        const payload = buildEnterpriseModifiersPayload(group.modifiers);
        const jsonString = JSON.stringify(payload, null, 2);

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalGroup(null)}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    Generated Payload (Enterprise)
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {group.groupName} - Enterprise RMS Modifiers API Payload
                  </p>
                </div>
                <button onClick={() => setPayloadModalGroup(null)} className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                  <X className="w-6 h-6 text-gray-600" />
                </button>
              </div>
              <div className="p-6 overflow-auto flex-1">
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800 font-semibold">
                    📋 This is the exact JSON payload that will be posted to the Enterprise RMS Modifiers API
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Endpoint: POST /client/global/groups/modifier-types/{'{modifierTypeId}'}/modifiers
                  </p>
                </div>
                <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                  <pre className="text-green-400 text-sm font-mono">{jsonString}</pre>
                </div>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => handleCopyPayload(jsonString)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {copySuccess ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button
                    onClick={() => setPayloadModalGroup(null)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-300 to-gray-400 hover:from-gray-400 hover:to-gray-500 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Payload Modal - Location Modifier Upload */}
      {payloadModalModifier !== null && mode === 'location' && (() => {
        const payload = buildLocationModifierPayload({
          name: payloadModalModifier.modifierName,
          price: payloadModalModifier.modifierPrice,
        });
        const jsonString = JSON.stringify(payload, null, 2);

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalModifier(null)}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    Generated Payload (Location)
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {payloadModalModifier.modifierName} - Location RMS Modifier Upload API Payload
                  </p>
                </div>
                <button onClick={() => setPayloadModalModifier(null)} className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                  <X className="w-6 h-6 text-gray-600" />
                </button>
              </div>
              <div className="p-6 overflow-auto flex-1">
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800 font-semibold">
                    📋 This is the exact JSON payload that will be posted to add this modifier
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Endpoint: POST /client/location/groups/modifier-types/{'{modifierTypeId}'}/modifiers
                  </p>
                </div>
                <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                  <pre className="text-green-400 text-sm font-mono">{jsonString}</pre>
                </div>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => handleCopyPayload(jsonString)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {copySuccess ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button
                    onClick={() => setPayloadModalModifier(null)}
                    className="px-4 py-2 bg-gradient-to-r from-gray-300 to-gray-400 hover:from-gray-400 hover:to-gray-500 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
