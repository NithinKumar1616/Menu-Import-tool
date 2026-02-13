/**
 * API Endpoints
 * Centralized UAT endpoint definitions for RMS catalog APIs.
 */

export const API_BASE_URL = 'https://en.uat.novatabapi.com/catalog/api/v1';

// Enterprise (global) scope
export const ENTERPRISE_CATEGORY_ENDPOINT = `${API_BASE_URL}/client/global/groups/category`;
export const ENTERPRISE_ITEM_BASE_URL = `${API_BASE_URL}/client/global/groups/categories`;
export const ENTERPRISE_MODIFIER_TYPE_ENDPOINT = `${API_BASE_URL}/client/global/groups/modifier-type`;
export const ENTERPRISE_MODIFIERS_BASE_URL = `${API_BASE_URL}/client/global/groups/modifier-types`;

// Location scope
export const LOCATION_CATEGORY_ENDPOINT = `${API_BASE_URL}/client/location/groups/category`;
export const LOCATION_ITEM_BASE_URL = `${API_BASE_URL}/client/location/groups`;
export const LOCATION_MODIFIER_TYPE_ENDPOINT = `${API_BASE_URL}/client/location/groups/modifier-types`;
export const LOCATION_MODIFIERS_BASE_URL = `${API_BASE_URL}/client/location/groups/modifier-types`;
