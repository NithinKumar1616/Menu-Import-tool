/**
 * Postman Collection Export
 * Generates Postman collection format for easy import
 */
import { CatalogAPIItem } from '../types';

export interface PostmanRequest {
  name: string;
  request: {
    method: string;
    header: Array<{ key: string; value: string; type: string }>;
    body: {
      mode: string;
      raw: string;
      options?: {
        raw: {
          language: string;
        };
      };
    };
    url: {
      raw: string;
      protocol?: string;
      host?: string[];
      path?: string[];
    };
  };
}

function parseUrl(url: string): { protocol?: string; host?: string[]; path?: string[]; raw: string } {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(p => p);
    
    return {
      protocol: urlObj.protocol.replace(':', ''),
      host: [urlObj.hostname],
      path: pathParts,
      raw: url,
    };
  } catch (e) {
    // If URL parsing fails, return raw URL
    return {
      raw: url,
    };
  }
}

export function generatePostmanRequest(
  item: CatalogAPIItem,
  endpoint: string,
  headers: Record<string, string>
): PostmanRequest {
  const urlParts = parseUrl(endpoint);
  
  return {
    name: item.name || 'Menu Item',
    request: {
      method: 'POST',
      header: Object.entries(headers).map(([key, value]) => ({
        key,
        value,
        type: 'text',
      })),
      body: {
        mode: 'raw',
        raw: JSON.stringify(item, null, 2),
        options: {
          raw: {
            language: 'json',
          },
        },
      },
      url: urlParts,
    },
  };
}

export function generatePostmanCollection(
  items: CatalogAPIItem[],
  endpoint: string,
  headers: Record<string, string>,
  collectionName: string = 'Menu Import Tool'
) {
  if (!items || items.length === 0) {
    throw new Error('No items to export. Please ensure you have menu items ready.');
  }

  return {
    info: {
      name: collectionName,
      description: 'Menu items exported from Menu Import Tool',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      _postman_id: generateUUID(),
    },
    item: items.map((item, index) => ({
      ...generatePostmanRequest(item, endpoint, headers),
      _postman_id: generateUUID(),
    })),
  };
}

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function downloadPostmanCollection(
  collection: any,
  filename: string = 'menu-import-postman.json'
): void {
  const jsonString = JSON.stringify(collection, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


