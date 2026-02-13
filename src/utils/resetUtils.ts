/**
 * Reset Utilities
 * Functions for resetting and refreshing application state
 */

/**
 * All localStorage keys used by the application
 */
export const STORAGE_KEYS = {
  // Core state
  currentStep: 'menuImport_currentStep',
  parsedFile: 'menuImport_parsedFile',
  schemaMapping: 'menuImport_schemaMapping',
  defaults: 'menuImport_defaults',
  normalizedItems: 'menuImport_normalizedItems',
  apiConfig: 'menuImport_apiConfig',
  
  // Category refId maps
  enterpriseCategoryRefMap: 'menuImport_enterpriseCategoryRefMap',
  locationCategoryRefMap: 'menuImport_locationCategoryRefMap',
  
  // Modifier type refId maps
  enterpriseModifierTypeRefMap: 'menuImport_enterpriseModifierTypeRefMap',
  locationModifierTypeRefMap: 'menuImport_locationModifierTypeRefMap',
  
  // Uploaded modifiers maps
  enterpriseUploadedModifiersMap: 'menuImport_enterpriseUploadedModifiersMap',
  locationUploadedModifiersMap: 'menuImport_locationUploadedModifiersMap',
  
  // Import templates (optional - may want to preserve)
  importTemplates: 'importTemplates',
};

/**
 * Clear all import-related data from localStorage
 * This includes parsed files, normalized items, refId maps, and upload status
 * Does NOT clear importTemplates (user may want to keep those)
 */
export function clearAllImportData(): void {
  try {
    // Clear core state
    localStorage.removeItem(STORAGE_KEYS.currentStep);
    localStorage.removeItem(STORAGE_KEYS.parsedFile);
    localStorage.removeItem(STORAGE_KEYS.schemaMapping);
    localStorage.removeItem(STORAGE_KEYS.defaults);
    localStorage.removeItem(STORAGE_KEYS.normalizedItems);
    localStorage.removeItem('menuImport_sheetData'); // Raw sheet data for refresh
    
    // Clear category refId maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseCategoryRefMap);
    localStorage.removeItem(STORAGE_KEYS.locationCategoryRefMap);
    
    // Clear modifier type refId maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseModifierTypeRefMap);
    localStorage.removeItem(STORAGE_KEYS.locationModifierTypeRefMap);
    
    // Clear uploaded modifiers maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseUploadedModifiersMap);
    localStorage.removeItem(STORAGE_KEYS.locationUploadedModifiersMap);
    
    console.log('[Reset] Cleared all import data from localStorage');
  } catch (error) {
    console.error('Failed to clear import data:', error);
  }
}

/**
 * Clear only refId maps and upload status (keeps parsed data)
 * Useful for refreshing without losing the uploaded file
 */
export function clearRefIdMapsAndUploadStatus(): void {
  try {
    // Clear category refId maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseCategoryRefMap);
    localStorage.removeItem(STORAGE_KEYS.locationCategoryRefMap);
    
    // Clear modifier type refId maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseModifierTypeRefMap);
    localStorage.removeItem(STORAGE_KEYS.locationModifierTypeRefMap);
    
    // Clear uploaded modifiers maps
    localStorage.removeItem(STORAGE_KEYS.enterpriseUploadedModifiersMap);
    localStorage.removeItem(STORAGE_KEYS.locationUploadedModifiersMap);
    
    console.log('[Reset] Cleared refId maps and upload status');
  } catch (error) {
    console.error('Failed to clear refId maps:', error);
  }
}

/**
 * Get list of all storage keys for debugging
 */
export function getAllStorageKeys(): string[] {
  return Object.values(STORAGE_KEYS);
}

