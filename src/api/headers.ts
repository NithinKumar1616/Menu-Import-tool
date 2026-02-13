/**
 * Header Builder
 * Centralized header construction for API requests
 */

export interface APIConfig {
  endpoint?: string;
  restaurantRefId?: string;
  locationId?: string;
  accountId?: string;
  applicationName?: string;
  apiKey?: string;
  performedBy?: string;
}

/**
 * Build headers for API requests
 * Returns shared headers used across all API calls
 */
export function buildHeaders(apiConfig: APIConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  };

  const restaurantRefId = String(apiConfig.restaurantRefId || '').trim();
  if (restaurantRefId) {
    headers['restaurantrefid'] = restaurantRefId;
    // IMPORTANT: Use restaurantRefId for both restaurantrefid and location-id
    headers['location-id'] = restaurantRefId;
  }

  if (apiConfig.accountId) {
    headers['account-id'] = apiConfig.accountId;
  }

  if (apiConfig.applicationName) {
    headers['application-name'] = apiConfig.applicationName;
  }

  if (apiConfig.apiKey) {
    const rawToken = String(apiConfig.apiKey).trim();
    const token = rawToken.toLowerCase().startsWith('bearer ')
      ? rawToken.slice(7).trim()
      : rawToken;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

/**
 * Build RMS headers (alias for buildHeaders)
 * Kept for backward compatibility and clarity
 */
export function buildRmsHeaders(apiConfig: APIConfig): Record<string, string> {
  return buildHeaders(apiConfig);
}

