/**
 * Upload Orchestrator
 * Coordinates category creation and item uploads
 */
import { MenuItem, UploadScope, CategoryRefMap, UploadLogEntry, ImportTemplate, ModifierGroup, Modifier } from '../types';
import { normalizeCategoryKey, normalizeCategoryKeyLegacy } from '../utils/categoryKey';
import { createEnterpriseCategory } from './enterpriseCategory';
import { createLocationCategory } from './locationCategory';
import { createEnterpriseModifierType } from './enterpriseModifierType';
import { addEnterpriseModifiers, convertModifierToEnterprisePayload } from './enterpriseModifiers';
import { createLocationModifierType } from './locationModifierType';
import { addLocationModifier, convertModifierToLocationPayload } from './locationModifiers';
import { uploadEnterpriseItem, buildEnterpriseItemUrl } from './enterpriseItem';
import { uploadLocationItem, buildLocationItemUrl } from './locationItem';
import { generateEnterpriseCatalogJSON } from './enterpriseJsonGenerator';
import { generateCatalogJSON } from './jsonGenerator';
import { sanitizeModifierGroups } from './modifierSanitizer';
import { APIConfig } from './headers';
import {
  ENTERPRISE_CATEGORY_ENDPOINT,
  ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
  ENTERPRISE_MODIFIERS_BASE_URL,
  LOCATION_CATEGORY_ENDPOINT,
  LOCATION_MODIFIER_TYPE_ENDPOINT,
  LOCATION_MODIFIERS_BASE_URL,
} from './endpoints';

const ENTERPRISE_CATEGORY_MAP_KEY = 'menuImport_enterpriseCategoryRefMap';
const LOCATION_CATEGORY_MAP_KEY = 'menuImport_locationCategoryRefMap';
const ENTERPRISE_MODIFIER_TYPE_MAP_KEY = 'menuImport_enterpriseModifierTypeRefMap';
const ENTERPRISE_MODIFIER_NAME_MAP_KEY = 'menuImport_enterpriseModifierNameMap';
const LOCATION_MODIFIER_TYPE_MAP_KEY = 'menuImport_locationModifierTypeRefMap';
const LOCATION_MODIFIER_NAME_MAP_KEY = 'menuImport_locationUploadedModifiersMap';

/**
 * Load category refId map from localStorage
 * Supports both new and legacy normalization keys
 */
function loadCategoryRefMap(scope: 'enterprise' | 'location'): CategoryRefMap {
  const key = scope === 'enterprise' ? ENTERPRISE_CATEGORY_MAP_KEY : LOCATION_CATEGORY_MAP_KEY;
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {};
}

/**
 * Get category refId from map with legacy fallback
 * Migrates legacy keys to new format if found
 */
function getCategoryRefId(map: CategoryRefMap, categoryName: string, scope: 'enterprise' | 'location' = 'enterprise'): string | undefined {
  const newKey = normalizeCategoryKey(categoryName);
  const legacyKey = normalizeCategoryKeyLegacy(categoryName);
  
  // Try new key first
  if (map[newKey]) {
    return map[newKey];
  }
  
  // Try legacy key (for backward compatibility)
  if (map[legacyKey] && legacyKey !== newKey) {
    // Migrate to new key
    map[newKey] = map[legacyKey];
    delete map[legacyKey];
    // Save migrated map
    saveCategoryRefMap(scope, map);
    return map[newKey];
  }
  
  return undefined;
}

/**
 * Save category refId map to localStorage
 */
function saveCategoryRefMap(scope: 'enterprise' | 'location', map: CategoryRefMap): void {
  const key = scope === 'enterprise' ? ENTERPRISE_CATEGORY_MAP_KEY : LOCATION_CATEGORY_MAP_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save category ref map:', error);
  }
}

/**
 * Modifier Type Map (similar to CategoryRefMap)
 */
export interface ModifierTypeRefMap {
  [normalizedGroupName: string]: string; // normalized name -> modifierTypeId
}

/**
 * Modifier Name Map (tracks uploaded modifier names per group to prevent duplicates)
 */
export interface ModifierNameMap {
  [normalizedGroupName: string]: string[]; // normalized group name -> array of modifier names (lowercase)
}

/**
 * Load modifier type refId map from localStorage
 */
function loadModifierTypeRefMap(scope: 'enterprise' | 'location' = 'enterprise'): ModifierTypeRefMap {
  const key = scope === 'enterprise' ? ENTERPRISE_MODIFIER_TYPE_MAP_KEY : LOCATION_MODIFIER_TYPE_MAP_KEY;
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
function saveModifierTypeRefMap(map: ModifierTypeRefMap, scope: 'enterprise' | 'location' = 'enterprise'): void {
  const key = scope === 'enterprise' ? ENTERPRISE_MODIFIER_TYPE_MAP_KEY : LOCATION_MODIFIER_TYPE_MAP_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save modifier type ref map:', error);
  }
}

/**
 * Load modifier name map from localStorage
 */
function loadModifierNameMap(scope: 'enterprise' | 'location' = 'enterprise'): ModifierNameMap {
  const key = scope === 'enterprise' ? ENTERPRISE_MODIFIER_NAME_MAP_KEY : LOCATION_MODIFIER_NAME_MAP_KEY;
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {};
}

/**
 * Save modifier name map to localStorage
 */
function saveModifierNameMap(map: ModifierNameMap, scope: 'enterprise' | 'location' = 'enterprise'): void {
  const key = scope === 'enterprise' ? ENTERPRISE_MODIFIER_NAME_MAP_KEY : LOCATION_MODIFIER_NAME_MAP_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save modifier name map:', error);
  }
}

/**
 * Get modifier type id from map with legacy fallback
 */
function getModifierTypeId(
  map: ModifierTypeRefMap,
  groupName: string,
  scope: 'enterprise' | 'location' = 'enterprise'
): string | undefined {
  const newKey = normalizeCategoryKey(groupName);
  const legacyKey = normalizeCategoryKeyLegacy(groupName);
  
  // Try new key first
  if (map[newKey]) {
    return map[newKey];
  }
  
  // Try legacy key (for backward compatibility)
  if (map[legacyKey] && legacyKey !== newKey) {
    // Migrate to new key
    map[newKey] = map[legacyKey];
    delete map[legacyKey];
    saveModifierTypeRefMap(map, scope);
    return map[newKey];
  }
  
  return undefined;
}

/**
 * Log entry callback type
 */
export type LogCallback = (entry: UploadLogEntry) => void;

/**
 * Create enterprise categories only
 * Returns the category refId map
 */
export async function createEnterpriseCategories(
  apiConfig: APIConfig,
  items: MenuItem[],
  onLog: LogCallback
): Promise<CategoryRefMap> {
  // Validate API config
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required for Enterprise upload');
  }

  // Load existing category map
  const categoryRefMap = loadCategoryRefMap('enterprise');

  // Extract unique category names
  const categoryNames = new Set<string>();
  items.forEach((item) => {
    const category = item.category?.trim();
    if (category && category !== '') {
      categoryNames.add(category);
    }
  });

  // Create categories (skip if already in map)
  for (const categoryName of categoryNames) {
    // Check if already exists (with legacy fallback)
    const existingRefId = getCategoryRefId(categoryRefMap, categoryName, 'enterprise');
    if (existingRefId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'category',
        name: categoryName,
        endpoint: ENTERPRISE_CATEGORY_ENDPOINT,
        status: 'success',
        message: `Category already exists (using cached refId: ${existingRefId})`,
      });
      continue;
    }

    try {
      const result = await createEnterpriseCategory(apiConfig, categoryName);
      const normalizedKey = normalizeCategoryKey(categoryName);
      categoryRefMap[normalizedKey] = result.refId;
      saveCategoryRefMap('enterprise', categoryRefMap);

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'category',
        name: categoryName,
        endpoint: ENTERPRISE_CATEGORY_ENDPOINT,
        status: 'success',
        httpStatus: 200,
        message: `Category created successfully`,
        responseSnippet: { refId: result.refId },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Check if it's a duplicate error - try to continue
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        onLog({
          ts: new Date().toISOString(),
          scope: 'enterprise',
          type: 'category',
          name: categoryName,
          endpoint: ENTERPRISE_CATEGORY_ENDPOINT,
          status: 'error',
          httpStatus: 409,
          message: `Category already exists: ${errorMessage}`,
        });
      } else {
        onLog({
          ts: new Date().toISOString(),
          scope: 'enterprise',
          type: 'category',
          name: categoryName,
          endpoint: ENTERPRISE_CATEGORY_ENDPOINT,
          status: 'error',
          message: `Failed to create category: ${errorMessage}`,
        });
      }
    }
  }

  return categoryRefMap;
}

/**
 * Extract and deduplicate modifier groups from MenuItem[]
 * Returns a map of groupName -> { group, modifiers: Modifier[] }
 */
function extractModifierGroupsFromItems(items: MenuItem[]): Map<string, { group: ModifierGroup; modifiers: Modifier[] }> {
  const groupsMap = new Map<string, { group: ModifierGroup; modifiers: Modifier[] }>();
  const modifierNameSets = new Map<string, Set<string>>(); // groupName -> Set of modifier names (lowercase)

  items.forEach((item) => {
    // Sanitize modifier groups first
    const cleanGroups = sanitizeModifierGroups(item.modifierGroups || []);
    
    cleanGroups.forEach((group) => {
      const groupName = group.name.trim();
      if (!groupName || groupName === '') {
        return; // Skip empty group names
      }

      // Initialize modifier name set for this group if not exists
      if (!modifierNameSets.has(groupName)) {
        modifierNameSets.set(groupName, new Set<string>());
      }
      const nameSet = modifierNameSets.get(groupName)!;

      // Collect unique modifiers for this group
      const uniqueModifiers: Modifier[] = [];
      group.modifiers.forEach((mod) => {
        const modName = mod.name.trim();
        if (!modName || modName === '') {
          return; // Skip empty modifier names
        }
        
        const normalizedName = modName.toLowerCase();
        if (!nameSet.has(normalizedName)) {
          nameSet.add(normalizedName);
          uniqueModifiers.push({
            name: modName,
            price: typeof mod.price === 'number' ? mod.price : parseFloat(String(mod.price || '0')) || 0,
          });
        }
      });

      // If group already exists, merge modifiers (deduplicated)
      if (groupsMap.has(groupName)) {
        const existing = groupsMap.get(groupName)!;
        // Add new unique modifiers
        uniqueModifiers.forEach((mod) => {
          const normalizedName = mod.name.toLowerCase();
          const exists = existing.modifiers.some((m) => m.name.toLowerCase() === normalizedName);
          if (!exists) {
            existing.modifiers.push(mod);
          }
        });
        // Update group metadata (use most restrictive settings)
        existing.group.required = existing.group.required || group.required;
        existing.group.min = Math.max(existing.group.min, group.min);
        existing.group.max = Math.min(existing.group.max, group.max);
      } else {
        groupsMap.set(groupName, {
          group: {
            name: groupName,
            required: group.required,
            min: group.min,
            max: group.max,
            modifiers: uniqueModifiers,
          },
          modifiers: uniqueModifiers,
        });
      }
    });
  });

  return groupsMap;
}

/**
 * Upload enterprise modifier types and modifiers
 * Creates modifier types first, then uploads modifiers to each type
 */
export interface EnterpriseModifierUploadSummary {
  modifierTypesCreated: number;
  modifiersAdded: number;
  modifiersSkipped: number;
  modifiersFailed: number;
}

export async function uploadEnterpriseModifierTypesAndModifiers(
  apiConfig: APIConfig,
  items: MenuItem[],
  defaults: ImportTemplate['defaults'],
  onLog: LogCallback
): Promise<{
  modifierTypeRefMap: ModifierTypeRefMap;
  summary: EnterpriseModifierUploadSummary;
}> {
  // Validate API config
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required for Enterprise modifier upload');
  }

  const summary: EnterpriseModifierUploadSummary = {
    modifierTypesCreated: 0,
    modifiersAdded: 0,
    modifiersSkipped: 0,
    modifiersFailed: 0,
  };

  // Load existing maps
  const modifierTypeRefMap = loadModifierTypeRefMap('enterprise');
  const modifierNameMap = loadModifierNameMap('enterprise');

  // Extract and deduplicate modifier groups
  const groupsMap = extractModifierGroupsFromItems(items);

  if (groupsMap.size === 0) {
    onLog({
      ts: new Date().toISOString(),
      scope: 'enterprise',
      type: 'modifierType',
      name: 'N/A',
      endpoint: ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
      status: 'success',
      message: 'No modifier groups found in items',
    });
    return { modifierTypeRefMap, summary };
  }

  // Step 1: Create modifier types (groups)
  for (const [groupName, { group }] of groupsMap.entries()) {
    const normalizedKey = normalizeCategoryKey(groupName);
    
    // Check if modifier type already exists
    const existingId = getModifierTypeId(modifierTypeRefMap, groupName, 'enterprise');
    if (existingId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifierType',
        name: groupName,
        endpoint: ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
        status: 'success',
        message: `Modifier type already exists (using cached id: ${existingId})`,
      });
      continue;
    }

    try {
      const result = await createEnterpriseModifierType(apiConfig, groupName);
      modifierTypeRefMap[normalizedKey] = result.id;
      saveModifierTypeRefMap(modifierTypeRefMap, 'enterprise');
      summary.modifierTypesCreated += 1;

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifierType',
        name: groupName,
        endpoint: ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
        status: 'success',
        httpStatus: 200,
        message: `Modifier type created successfully (id: ${result.id})`,
        responseSnippet: { id: result.id },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const httpStatus = (error as any)?.status;

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifierType',
        name: groupName,
        endpoint: ENTERPRISE_MODIFIER_TYPE_ENDPOINT,
        status: 'error',
        httpStatus,
        message: `Failed to create modifier type: ${errorMessage}`,
        responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
      });
      // Continue with other groups even if one fails
    }
  }

  // Step 2: Upload modifiers to each modifier type
  for (const [groupName, { modifiers }] of groupsMap.entries()) {
    const normalizedKey = normalizeCategoryKey(groupName);
    const modifierTypeId = getModifierTypeId(modifierTypeRefMap, groupName, 'enterprise');

    if (!modifierTypeId) {
      summary.modifiersFailed += modifiers.length;
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifier',
        name: `${modifiers.length} modifiers in "${groupName}"`,
        endpoint: `${ENTERPRISE_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
        status: 'error',
        message: `Cannot upload modifiers: modifier type "${groupName}" creation failed or id not found`,
      });
      continue;
    }

    // Get already uploaded modifier names for this group
    const uploadedNames = modifierNameMap[normalizedKey] || [];
    const uploadedNamesSet = new Set(uploadedNames.map((n) => n.toLowerCase()));

    // Filter out modifiers that have already been uploaded
    const newModifiers = modifiers.filter((mod) => {
      const normalizedName = mod.name.toLowerCase();
      return !uploadedNamesSet.has(normalizedName);
    });

    if (newModifiers.length === 0) {
      summary.modifiersSkipped += modifiers.length;
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifier',
        name: `${modifiers.length} modifiers in "${groupName}"`,
        endpoint: `${ENTERPRISE_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
        status: 'success',
        message: `All modifiers already uploaded (${modifiers.length} total)`,
      });
      continue;
    }

    try {
      // Convert modifiers to enterprise payload format
      const currency = defaults?.currency || 'USD';
      const enterpriseModifiers = newModifiers.map((mod) =>
        convertModifierToEnterprisePayload(mod, currency)
      );

      const endpoint = `${ENTERPRISE_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`;
      await addEnterpriseModifiers(apiConfig, modifierTypeId, enterpriseModifiers);

      // Update modifier name map
      const newNames = newModifiers.map((mod) => mod.name.toLowerCase());
      modifierNameMap[normalizedKey] = [...uploadedNames, ...newNames];
      saveModifierNameMap(modifierNameMap, 'enterprise');
      summary.modifiersAdded += newModifiers.length;

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifier',
        name: `${newModifiers.length} modifiers in "${groupName}"`,
        endpoint: endpoint,
        status: 'success',
        httpStatus: 200,
        message: `Uploaded ${newModifiers.length} modifier(s) to "${groupName}" (${modifiers.length} total in group)`,
        responseSnippet: { modifierTypeId, count: newModifiers.length, totalInGroup: modifiers.length },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const httpStatus = (error as any)?.status;

      summary.modifiersFailed += newModifiers.length;
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'modifier',
        name: `${newModifiers.length} modifiers in "${groupName}"`,
        endpoint: `${ENTERPRISE_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
        status: 'error',
        httpStatus,
        message: `Failed to upload modifiers: ${errorMessage}`,
        responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
      });
      // Continue with other groups even if one fails
    }
  }

  return { modifierTypeRefMap, summary };
}

export interface LocationModifierUploadSummary {
  modifierTypesCreated: number;
  modifiersAdded: number;
  modifiersSkipped: number;
  modifiersFailed: number;
}

/**
 * Upload location modifier types and modifiers in bulk.
 * Creates missing modifier types, then uploads modifiers one-by-one.
 */
export async function uploadLocationModifierTypesAndModifiers(
  apiConfig: APIConfig,
  items: MenuItem[],
  defaults: ImportTemplate['defaults'],
  onLog: LogCallback
): Promise<LocationModifierUploadSummary> {
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required for Location modifier upload');
  }
  if (!apiConfig.restaurantRefId) {
    throw new Error('Restaurant Ref ID is required for Location modifier upload');
  }

  const summary: LocationModifierUploadSummary = {
    modifierTypesCreated: 0,
    modifiersAdded: 0,
    modifiersSkipped: 0,
    modifiersFailed: 0,
  };

  const modifierTypeRefMap = loadModifierTypeRefMap('location');
  const modifierNameMap = loadModifierNameMap('location');
  const groupsMap = extractModifierGroupsFromItems(items);

  if (groupsMap.size === 0) {
    onLog({
      ts: new Date().toISOString(),
      scope: 'location',
      type: 'modifierType',
      name: 'N/A',
      endpoint: LOCATION_MODIFIER_TYPE_ENDPOINT,
      status: 'success',
      message: 'No modifier groups found in items',
    });
    return summary;
  }

  // Step 1: Create/resolve location modifier types
  for (const [groupName] of groupsMap.entries()) {
    const normalizedKey = normalizeCategoryKey(groupName);
    const existingId = getModifierTypeId(modifierTypeRefMap, groupName, 'location');
    if (existingId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'modifierType',
        name: groupName,
        endpoint: LOCATION_MODIFIER_TYPE_ENDPOINT,
        status: 'success',
        message: `Modifier type already exists (using cached id: ${existingId})`,
      });
      continue;
    }

    try {
      const result = await createLocationModifierType(apiConfig, groupName);
      modifierTypeRefMap[normalizedKey] = result.id;
      saveModifierTypeRefMap(modifierTypeRefMap, 'location');
      summary.modifierTypesCreated += 1;
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'modifierType',
        name: groupName,
        endpoint: LOCATION_MODIFIER_TYPE_ENDPOINT,
        status: 'success',
        httpStatus: 200,
        message: `Modifier type created successfully (id: ${result.id})`,
        responseSnippet: { id: result.id },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const httpStatus = (error as any)?.status;
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'modifierType',
        name: groupName,
        endpoint: LOCATION_MODIFIER_TYPE_ENDPOINT,
        status: 'error',
        httpStatus,
        message: `Failed to create modifier type: ${errorMessage}`,
        responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
      });
    }
  }

  // Step 2: Upload modifiers one-by-one (location API constraint)
  for (const [groupName, { modifiers }] of groupsMap.entries()) {
    const normalizedKey = normalizeCategoryKey(groupName);
    const modifierTypeId = getModifierTypeId(modifierTypeRefMap, groupName, 'location');
    if (!modifierTypeId) {
      summary.modifiersFailed += modifiers.length;
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'modifier',
        name: `${modifiers.length} modifiers in "${groupName}"`,
        endpoint: `${LOCATION_MODIFIERS_BASE_URL}/MISSING/modifiers`,
        status: 'error',
        message: `Cannot upload modifiers: modifier type "${groupName}" id not found`,
      });
      continue;
    }

    const uploadedNames = modifierNameMap[normalizedKey] || [];
    const uploadedNamesSet = new Set(uploadedNames.map((n) => n.toLowerCase()));
    const currency = defaults?.currency || 'USD';

    for (const mod of modifiers) {
      const normalizedName = mod.name.toLowerCase();
      if (uploadedNamesSet.has(normalizedName)) {
        summary.modifiersSkipped += 1;
        onLog({
          ts: new Date().toISOString(),
          scope: 'location',
          type: 'modifier',
          name: mod.name,
          endpoint: `${LOCATION_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
          status: 'success',
          message: `Modifier already uploaded (skipped)`,
        });
        continue;
      }

      try {
        const payload = convertModifierToLocationPayload(mod, currency);
        await addLocationModifier(apiConfig, modifierTypeId, payload);
        modifierNameMap[normalizedKey] = [...(modifierNameMap[normalizedKey] || []), normalizedName];
        saveModifierNameMap(modifierNameMap, 'location');
        uploadedNamesSet.add(normalizedName);
        summary.modifiersAdded += 1;
        onLog({
          ts: new Date().toISOString(),
          scope: 'location',
          type: 'modifier',
          name: mod.name,
          endpoint: `${LOCATION_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
          status: 'success',
          httpStatus: 200,
          message: `Modifier uploaded successfully`,
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const httpStatus = (error as any)?.status;
        const isDuplicate = errorMessage.toLowerCase().includes('duplicate') || errorMessage.toLowerCase().includes('already');
        if (isDuplicate) {
          modifierNameMap[normalizedKey] = [...(modifierNameMap[normalizedKey] || []), normalizedName];
          saveModifierNameMap(modifierNameMap, 'location');
          uploadedNamesSet.add(normalizedName);
          summary.modifiersSkipped += 1;
          onLog({
            ts: new Date().toISOString(),
            scope: 'location',
            type: 'modifier',
            name: mod.name,
            endpoint: `${LOCATION_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
            status: 'success',
            httpStatus: httpStatus || 409,
            message: `Modifier already exists (skipped)`,
          });
          continue;
        }

        summary.modifiersFailed += 1;
        onLog({
          ts: new Date().toISOString(),
          scope: 'location',
          type: 'modifier',
          name: mod.name,
          endpoint: `${LOCATION_MODIFIERS_BASE_URL}/${modifierTypeId}/modifiers`,
          status: 'error',
          httpStatus,
          message: `Failed to upload modifier: ${errorMessage}`,
          responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
        });
      }
    }
  }

  return summary;
}

/**
 * Upload everything for Enterprise
 * Creates categories first, then modifier types/modifiers, then uploads items
 */
export async function uploadEnterpriseEverything(
  apiConfig: APIConfig,
  items: MenuItem[],
  defaults: ImportTemplate['defaults'],
  onLog: LogCallback
): Promise<CategoryRefMap> {
  // Validate API config
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required for Enterprise upload');
  }

  // Step 1: Create categories first
  const categoryRefMap = await createEnterpriseCategories(apiConfig, items, onLog);

  // Step 2: Create modifier types and upload modifiers
  await uploadEnterpriseModifierTypesAndModifiers(apiConfig, items, defaults, onLog);

  // Step 3: Upload items
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const category = item.category?.trim() || '';
    
    // Skip items without category (enterprise requires category refId in URL)
    if (!category || category === '') {
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: 'N/A',
        status: 'error',
        message: 'Missing category; category is required for Enterprise upload',
      });
      continue;
    }

    // Get category refId (with legacy fallback)
    const categoryRefId = getCategoryRefId(categoryRefMap, category, 'enterprise');

    if (!categoryRefId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: buildEnterpriseItemUrl('MISSING'),
        status: 'error',
        message: `Missing category refId; category "${category}" creation failed or category missing on item`,
      });
      continue;
    }

    try {
      const payload = generateEnterpriseCatalogJSON(item, defaults);
      const url = buildEnterpriseItemUrl(categoryRefId);
      
      const response = await uploadEnterpriseItem(apiConfig, categoryRefId, payload);

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: url,
        status: 'success',
        httpStatus: 200,
        message: 'Item uploaded successfully',
        responseSnippet: response,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const httpStatus = (error as any)?.status;

      onLog({
        ts: new Date().toISOString(),
        scope: 'enterprise',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: buildEnterpriseItemUrl(categoryRefId),
        status: 'error',
        httpStatus,
        message: `Failed to upload item: ${errorMessage}`,
        responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
      });
    }
  }

  return categoryRefMap;
}

/**
 * Resolve location category ID (create if needed, return from map if exists)
 * Similar to enterprise category resolution
 */
export async function resolveLocationCategoryId(
  apiConfig: APIConfig,
  categoryName: string,
  onLog?: LogCallback
): Promise<string | null> {
  if (!categoryName || categoryName.trim() === '') {
    return null;
  }

  // Load existing category map
  const categoryRefMap = loadCategoryRefMap('location');
  const normalizedKey = normalizeCategoryKey(categoryName);
  const legacyKey = normalizeCategoryKeyLegacy(categoryName);

  // Try new key first
  if (categoryRefMap[normalizedKey]) {
    if (onLog) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'success',
        message: `Category resolved from cache (categoryId: ${categoryRefMap[normalizedKey]})`,
      });
    }
    return categoryRefMap[normalizedKey];
  }

  // Try legacy key (for backward compatibility)
  if (categoryRefMap[legacyKey] && legacyKey !== normalizedKey) {
    // Migrate to new key
    categoryRefMap[normalizedKey] = categoryRefMap[legacyKey];
    delete categoryRefMap[legacyKey];
    saveCategoryRefMap('location', categoryRefMap);
    if (onLog) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'success',
        message: `Category resolved from legacy cache (categoryId: ${categoryRefMap[normalizedKey]})`,
      });
    }
    return categoryRefMap[normalizedKey];
  }

  // Category not in map, try to create it
  try {
    const result = await createLocationCategory(apiConfig, categoryName);
    categoryRefMap[normalizedKey] = result.categoryId;
    saveCategoryRefMap('location', categoryRefMap);
    
    if (onLog) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'success',
        httpStatus: 200,
        message: `Category created successfully (categoryId: ${result.categoryId})`,
        responseSnippet: { categoryId: result.categoryId },
      });
    }
    
    return result.categoryId;
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const httpStatus = error?.status;

    if (onLog) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'error',
        httpStatus,
        message: `Failed to create/resolve category: ${errorMessage}`,
        responseSnippet: error?.responseJson || error?.responseText,
      });
    }
    
    // If it's a duplicate/409 error, try to extract categoryId from error response
    if (error?.status === 409 || errorMessage.includes('409') || 
        errorMessage.includes('duplicate') || errorMessage.includes('already exists')) {
      let categoryId: string | undefined;
      if (error.responseJson) {
        categoryId = error.responseJson.refId || 
                     error.responseJson.id || 
                     error.responseJson.groupId ||
                     error.responseJson.data?.refId ||
                     error.responseJson.data?.id ||
                     error.responseJson.data?.groupId;
      }
      if (!categoryId && error.responseText) {
        try {
          const parsed = JSON.parse(error.responseText);
          categoryId = parsed.refId || 
                       parsed.id || 
                       parsed.groupId ||
                       parsed.data?.refId ||
                       parsed.data?.id ||
                       parsed.data?.groupId;
        } catch {
          // Not JSON, ignore
        }
      }
      
      if (categoryId) {
        categoryRefMap[normalizedKey] = categoryId;
        saveCategoryRefMap('location', categoryRefMap);
        if (onLog) {
          onLog({
            ts: new Date().toISOString(),
            scope: 'location',
            type: 'category',
            name: categoryName,
            endpoint: LOCATION_CATEGORY_ENDPOINT,
            status: 'success',
            httpStatus: 409,
            message: `Category already exists, extracted categoryId: ${categoryId}`,
            responseSnippet: { categoryId },
          });
        }
        return categoryId;
      }
    }
    
    // If we can't resolve the category, return null
    return null;
  }
}

/**
 * Create location categories (similar to enterprise)
 * Returns the category refId map
 */
export async function createLocationCategories(
  apiConfig: APIConfig,
  items: MenuItem[],
  onLog: LogCallback
): Promise<CategoryRefMap> {
  // Validate API config
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required for Location upload');
  }
  if (!apiConfig.restaurantRefId) {
    throw new Error('Restaurant Ref ID is required for Location category creation');
  }

  // Load existing category map
  const categoryRefMap = loadCategoryRefMap('location');

  // Extract unique category names
  const categoryNames = new Set<string>();
  items.forEach((item) => {
    const category = item.category?.trim();
    if (category && category !== '') {
      categoryNames.add(category);
    }
  });

  // Create categories (skip if already in map)
  for (const categoryName of categoryNames) {
    // Check if already exists (with legacy fallback)
    const existingCategoryId = getCategoryRefId(categoryRefMap, categoryName, 'location');
    if (existingCategoryId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'success',
        message: `Category already exists (using cached categoryId: ${existingCategoryId})`,
      });
      continue;
    }

    try {
      const result = await createLocationCategory(apiConfig, categoryName);
      const normalizedKey = normalizeCategoryKey(categoryName);
      categoryRefMap[normalizedKey] = result.categoryId;
      saveCategoryRefMap('location', categoryRefMap);

      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'category',
        name: categoryName,
        endpoint: LOCATION_CATEGORY_ENDPOINT,
        status: 'success',
        httpStatus: 200,
        message: `Category created successfully`,
        responseSnippet: { categoryId: result.categoryId },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Check if it's a duplicate error - try to continue
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        onLog({
          ts: new Date().toISOString(),
          scope: 'location',
          type: 'category',
          name: categoryName,
          endpoint: LOCATION_CATEGORY_ENDPOINT,
          status: 'error',
          httpStatus: 409,
          message: `Category already exists: ${errorMessage}`,
        });
      } else {
        onLog({
          ts: new Date().toISOString(),
          scope: 'location',
          type: 'category',
          name: categoryName,
          endpoint: LOCATION_CATEGORY_ENDPOINT,
          status: 'error',
          message: `Failed to create category: ${errorMessage}`,
        });
      }
    }
  }

  return categoryRefMap;
}

/**
 * Upload everything for Location
 * Creates categories first, then uploads items to category-specific endpoints
 */
export async function uploadLocationEverything(
  apiConfig: APIConfig,
  items: MenuItem[],
  defaults: ImportTemplate['defaults'],
  onLog: LogCallback
): Promise<void> {
  // Validate API config
  if (!apiConfig.apiKey) {
    throw new Error('API key (Bearer token) is required');
  }
  if (!apiConfig.restaurantRefId) {
    throw new Error('Restaurant Ref ID is required for Location upload');
  }

  // Step 1: Create categories first
  const categoryRefMap = await createLocationCategories(apiConfig, items, onLog);

  // Step 2: Upload items
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const category = item.category?.trim() || '';
    
    // Skip items without category (location requires categoryId in URL)
    if (!category || category === '') {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: 'N/A',
        status: 'error',
        message: 'Missing category; category is required for Location upload',
      });
      continue;
    }

    // Get category ID (with legacy fallback)
    const categoryId = getCategoryRefId(categoryRefMap, category, 'location');

    if (!categoryId) {
      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: buildLocationItemUrl('MISSING'),
        status: 'error',
        message: `Missing category ID; category "${category}" creation failed or category missing on item`,
      });
      continue;
    }

    try {
      const payload = generateCatalogJSON(item, {
        ...defaults,
        performedBy: apiConfig.performedBy || '<USER_ID>',
      });
      
      const url = buildLocationItemUrl(categoryId);
      
      // Debug: Log category resolution details
      const normalizedKey = normalizeCategoryKey(category);
      const debugInfo = {
        itemName: item.name,
        categoryRawLabel: category,
        normalizedCategoryKey: normalizedKey,
        resolvedCategoryId: categoryId,
        finalEndpointUrl: url,
        payloadClass: payload.class,
      };
      
      const response = await uploadLocationItem(apiConfig, categoryId, payload);

      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: url,
        status: 'success',
        httpStatus: 200,
        message: `Item uploaded successfully (category: "${category}", categoryId: ${categoryId})`,
        responseSnippet: { ...response, _debug: debugInfo },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const httpStatus = (error as any)?.status;
      const categoryId = getCategoryRefId(loadCategoryRefMap('location'), category, 'location');

      onLog({
        ts: new Date().toISOString(),
        scope: 'location',
        type: 'item',
        name: item.name || 'Unnamed Item',
        endpoint: categoryId ? buildLocationItemUrl(categoryId) : 'N/A',
        status: 'error',
        httpStatus,
        message: `Failed to upload item: ${errorMessage}`,
        responseSnippet: (error as any)?.responseJson || (error as any)?.responseText,
      });
    }
  }

  // Step 3: Upload location modifiers after items
  await uploadLocationModifierTypesAndModifiers(apiConfig, items, defaults, onLog);
}

/**
 * Upload everything for both scopes
 */
export async function uploadBothEverything(
  apiConfig: APIConfig,
  items: MenuItem[],
  defaults: ImportTemplate['defaults'],
  onLog: LogCallback
): Promise<void> {
  // Upload enterprise first (creates categories)
  await uploadEnterpriseEverything(apiConfig, items, defaults, (entry) => {
    onLog({ ...entry, scope: 'both' });
  });

  // Then upload location
  await uploadLocationEverything(apiConfig, items, defaults, (entry) => {
    onLog({ ...entry, scope: 'both' });
  });
}

