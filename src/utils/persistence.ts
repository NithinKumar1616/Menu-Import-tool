/**
 * State Persistence Utilities
 * Saves and restores app state from localStorage
 */
import { ParsedFile, SchemaMapping, ImportTemplate, MenuItem, RawRow } from '../types';

const STORAGE_KEYS = {
  currentStep: 'menuImport_currentStep',
  parsedFile: 'menuImport_parsedFile',
  schemaMapping: 'menuImport_schemaMapping',
  defaults: 'menuImport_defaults',
  normalizedItems: 'menuImport_normalizedItems',
  apiConfig: 'menuImport_apiConfig',
};

export function saveState(state: {
  currentStep: string;
  parsedFile: ParsedFile | null;
  schemaMapping: SchemaMapping | null;
  defaults: ImportTemplate['defaults'] | null;
  normalizedItems: MenuItem[] | null;
  apiConfig?: any;
}) {
  try {
    if (state.currentStep) {
      localStorage.setItem(STORAGE_KEYS.currentStep, state.currentStep);
    }
    if (state.parsedFile) {
      localStorage.setItem(STORAGE_KEYS.parsedFile, JSON.stringify(state.parsedFile));
    }
    if (state.schemaMapping) {
      localStorage.setItem(STORAGE_KEYS.schemaMapping, JSON.stringify(state.schemaMapping));
    }
    if (state.defaults) {
      localStorage.setItem(STORAGE_KEYS.defaults, JSON.stringify(state.defaults));
    }
    if (state.normalizedItems) {
      localStorage.setItem(STORAGE_KEYS.normalizedItems, JSON.stringify(state.normalizedItems));
    }
    if (state.apiConfig) {
      localStorage.setItem(STORAGE_KEYS.apiConfig, JSON.stringify(state.apiConfig));
    }
  } catch (error) {
    console.error('Failed to save state:', error);
  }
}

export function loadState(): {
  currentStep: string | null;
  parsedFile: ParsedFile | null;
  schemaMapping: SchemaMapping | null;
  defaults: ImportTemplate['defaults'] | null;
  normalizedItems: MenuItem[] | null;
  apiConfig: any | null;
  sheetData: { headers: string[]; rows: RawRow[] } | null;
} {
  try {
    return {
      currentStep: localStorage.getItem(STORAGE_KEYS.currentStep),
      parsedFile: (() => {
        const data = localStorage.getItem(STORAGE_KEYS.parsedFile);
        return data ? JSON.parse(data) : null;
      })(),
      schemaMapping: (() => {
        const data = localStorage.getItem(STORAGE_KEYS.schemaMapping);
        return data ? JSON.parse(data) : null;
      })(),
      defaults: (() => {
        const data = localStorage.getItem(STORAGE_KEYS.defaults);
        return data ? JSON.parse(data) : null;
      })(),
      normalizedItems: (() => {
        const data = localStorage.getItem(STORAGE_KEYS.normalizedItems);
        return data ? JSON.parse(data) : null;
      })(),
      apiConfig: (() => {
        const data = localStorage.getItem(STORAGE_KEYS.apiConfig);
        return data ? JSON.parse(data) : null;
      })(),
      sheetData: (() => {
        const data = localStorage.getItem('menuImport_sheetData');
        return data ? JSON.parse(data) : null;
      })(),
    };
  } catch (error) {
    console.error('Failed to load state:', error);
    return {
      currentStep: null,
      parsedFile: null,
      schemaMapping: null,
      defaults: null,
      normalizedItems: null,
      apiConfig: null,
      sheetData: null,
    };
  }
}

export function clearState() {
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch (error) {
    console.error('Failed to clear state:', error);
  }
}




