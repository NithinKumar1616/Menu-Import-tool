/**
 * Export Component
 * Shows JSON preview, allows export, and optional API integration
 */
import { useState, useMemo, useEffect } from 'react';
import {
  Download,
  Upload,
  FileJson,
  CheckCircle,
  Copy,
  Eye,
  EyeOff,
  Loader,
  Send,
  XCircle,
} from 'lucide-react';
import { MenuItem, ImportTemplate, CatalogAPIItem } from '../types';
import {
  generateAllCatalogJSON,
  formatJSONForDisplay,
  downloadJSONFile,
} from '../api/jsonGenerator';
import { JSONValidator } from './JSONValidator';
import { RequestInspector } from './RequestInspector';
import {
  generatePostmanCollection,
  downloadPostmanCollection,
} from '../utils/postmanExport';
import {
  generateStandaloneUploaderHTML,
  downloadStandaloneUploader,
} from '../utils/standaloneUploader';
import {
  generateAllCategoryJSON,
  formatCategoriesForDisplay,
  downloadCategoriesJSON,
  CategoryAPIItem,
} from '../api/categoryGenerator';

interface ExportProps {
  items: MenuItem[];
  defaults: ImportTemplate['defaults'];
  onComplete?: () => void;
}

export function Export({ items, defaults, onComplete }: ExportProps) {
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [showFullJSON, setShowFullJSON] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'batch' | 'individual'>('individual');
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    itemName: string;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);
  const [uploadingItemIndex, setUploadingItemIndex] = useState<number | null>(null);
  const [previewItemIndex, setPreviewItemIndex] = useState<number | null>(null);
  const [inspectRequestIndex, setInspectRequestIndex] = useState<number | null>(null);
  
  // Category upload state
  const [isUploadingCategories, setIsUploadingCategories] = useState(false);
  const [categoryUploadResults, setCategoryUploadResults] = useState<Array<{
    index: number;
    categoryName: string;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);
  const [uploadingCategoryIndex, setUploadingCategoryIndex] = useState<number | null>(null);

  // API configuration - load from localStorage if available
  const [apiConfig, setApiConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('menuImport_apiConfig');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (error) {
      console.error('Failed to load API config:', error);
    }
    return {
      endpoint: '',
      restaurantRefId: '',
      locationId: '',
      accountId: '',
      apiKey: '',
      performedBy: '', // User ID for performedBy field
      enabled: false,
    };
  });

  // Save API config to localStorage when it changes
  useEffect(() => {
    try {
      localStorage.setItem('menuImport_apiConfig', JSON.stringify(apiConfig));
    } catch (error) {
      console.error('Failed to save API config:', error);
    }
  }, [apiConfig]);

  // Generate all JSON
  const allJSON = useMemo(() => {
    return generateAllCatalogJSON(items, {
      ...defaults,
      performedBy: apiConfig.performedBy || '<USER_ID>', // Use configured user ID
    });
  }, [items, defaults, apiConfig.performedBy]);

  // Generate all category JSON
  const allCategoriesJSON = useMemo(() => {
    return generateAllCategoryJSON(items);
  }, [items]);

  const handleCopyJSON = (index: number) => {
    const jsonString = formatJSONForDisplay(allJSON[index]);
    navigator.clipboard.writeText(jsonString);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleDownloadJSON = () => {
    setIsExporting(true);
    try {
      downloadJSONFile(allJSON, `menu-export-${new Date().toISOString().split('T')[0]}.json`);
      setTimeout(() => setIsExporting(false), 1000);
    } catch (error) {
      console.error('Export failed:', error);
      setIsExporting(false);
    }
  };

  const handleUploadSingleItem = async (itemIndex: number) => {
    if (!apiConfig.endpoint || !apiConfig.restaurantRefId) {
      setUploadError('Please provide API endpoint and Restaurant Ref ID');
      return;
    }
    
    if (!apiConfig.performedBy || apiConfig.performedBy.trim() === '' || apiConfig.performedBy === '<USER_ID>') {
      setUploadError('Please provide a valid Performed By (User ID) in the API configuration');
      return;
    }

    // Validate endpoint URL
    let endpointUrl = apiConfig.endpoint.trim();
    if (!endpointUrl.startsWith('http://') && !endpointUrl.startsWith('https://')) {
      setUploadError('API Endpoint must be a full URL starting with http:// or https://');
      return;
    }

    // Replace {groupId} placeholder if present
    if (endpointUrl.includes('{groupId}')) {
      setUploadError('Please replace {groupId} in the endpoint URL with your actual group ID');
      return;
    }

    const item = allJSON[itemIndex];
    setUploadingItemIndex(itemIndex);
    setUploadError(null);

    // Initialize result for this item if not exists
    setUploadResults((prev) => {
      const existing = prev.find((r) => r.index === itemIndex);
      if (!existing) {
        return [...prev, { index: itemIndex, itemName: item.name, status: 'pending' }];
      }
      return prev.map((r) =>
        r.index === itemIndex ? { ...r, status: 'pending' } : r
      );
    });

    try {
      // Log the payload being sent for debugging
      console.log('Uploading item:', item);
      console.log('Endpoint URL:', endpointUrl);
      console.log('Payload:', JSON.stringify(item, null, 2));

      // Build headers - only include essential ones to avoid CORS issues
      // Custom headers like restaurantrefid, location-id, account-id might need to be allowed by server
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        'accept': 'application/json, text/plain, */*',
        'restaurantrefid': apiConfig.restaurantRefId,
        ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
        ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
        ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
      };

      // Stringify payload exactly as Postman does (compact format, no extra spaces)
      const payloadString = JSON.stringify(item);
      
      // Use XMLHttpRequest for more control and to match Postman behavior exactly
      const response = await new Promise<{ ok: boolean; status: number; statusText: string; text: () => Promise<string>; json: () => Promise<any> }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', endpointUrl, true);
        
        // Set all headers exactly as Postman does
        Object.entries(headers).forEach(([key, value]) => {
          xhr.setRequestHeader(key, value);
        });
        
        xhr.onload = () => {
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            statusText: xhr.statusText,
            text: async () => xhr.responseText,
            json: async () => {
              try {
                return JSON.parse(xhr.responseText);
              } catch {
                return {};
              }
            },
          });
        };
        
        xhr.onerror = () => {
          reject(new Error('Network error'));
        };
        
        xhr.ontimeout = () => {
          reject(new Error('Request timeout'));
        };
        
        xhr.timeout = 30000; // 30 second timeout
        xhr.send(payloadString);
      });

      // Try to parse error response as JSON
      let errorMessage = '';
      if (!response.ok) {
        try {
          const responseText = await response.text();
          console.log('Response Body (text):', responseText);
          console.log('Request URL:', endpointUrl);
          console.log('Response Status:', response.status, response.statusText);
          
          let errorData;
          try {
            errorData = JSON.parse(responseText);
            console.error('API Error Response (parsed):', errorData);
          } catch (parseError) {
            console.error('Failed to parse error response as JSON:', parseError);
            errorData = { message: responseText };
          }
          
          // Extract detailed error message
          errorMessage = errorData.message || errorData.error || errorData.errorMessage || JSON.stringify(errorData);
          
          // Add URL info to error message for 404 errors
          if (response.status === 404) {
            errorMessage = `HTTP 404: Endpoint not found. Check your API endpoint URL: ${endpointUrl.substring(0, 80)}...`;
          }
          
          // Log full error details
          console.error('Full Error Details:', {
            status: response.status,
            statusText: response.statusText,
            endpoint: endpointUrl,
            error: errorData,
            payload: item,
          });
        } catch (parseError) {
          // If JSON parsing fails, get text
          const errorText = await response.text().catch(() => response.statusText);
          errorMessage = errorText || `HTTP ${response.status}: ${response.statusText}`;
          console.error('Error parsing response:', parseError);
        }
        throw new Error(`HTTP ${response.status}: ${errorMessage}`);
      }

      // Parse success response
      let responseData;
      try {
        responseData = await response.json();
        console.log('Upload success:', responseData);
      } catch (e) {
        // Response might not be JSON
        responseData = { success: true };
      }

      // Success
      setUploadResults((prev) =>
        prev.map((r) =>
          r.index === itemIndex ? { ...r, status: 'success' } : r
        )
      );
      setUploadSuccess(true);
      setUploadError(null);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setUploadResults((prev) =>
        prev.map((r) =>
          r.index === itemIndex
            ? { ...r, status: 'error', error: errorMessage }
            : r
        )
      );
      setUploadError(`Failed to upload "${item.name}": ${errorMessage}`);
      console.error(`Failed to upload item "${item.name}":`, error);
      console.error('Item payload that failed:', JSON.stringify(item, null, 2));
    } finally {
      setUploadingItemIndex(null);
    }
  };

  const handleUploadToAPI = async () => {
    if (!apiConfig.endpoint || !apiConfig.restaurantRefId) {
      setUploadError('Please provide API endpoint and Restaurant Ref ID');
      return;
    }
    
    if (!apiConfig.performedBy || apiConfig.performedBy.trim() === '' || apiConfig.performedBy === '<USER_ID>') {
      setUploadError('Please provide a valid Performed By (User ID) in the API configuration');
      return;
    }

    // Validate endpoint URL
    let endpointUrl = apiConfig.endpoint.trim();
    if (!endpointUrl.startsWith('http://') && !endpointUrl.startsWith('https://')) {
      setUploadError('API Endpoint must be a full URL starting with http:// or https://');
      return;
    }

    // Replace {groupId} placeholder if present
    if (endpointUrl.includes('{groupId}')) {
      setUploadError('Please replace {groupId} in the endpoint URL with your actual group ID');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(false);
    setUploadProgress(0);

    // Initialize results
    const initialResults = allJSON.map((item, index) => ({
      index,
      itemName: item.name,
      status: 'pending' as const,
    }));
    setUploadResults(initialResults);

    try {
      if (uploadMode === 'individual') {
        // Upload items one by one (sequential)
        let successCount = 0;
        let errorCount = 0;

        for (let i = 0; i < allJSON.length; i++) {
          const item = allJSON[i];
          
          // Update status to uploading
          setUploadResults((prev) =>
            prev.map((r) => (r.index === i ? { ...r, status: 'pending' } : r))
          );

          try {
            // Build headers - only essential ones to avoid CORS issues
            const headers: Record<string, string> = {
              'content-type': 'application/json',
              'accept': 'application/json, text/plain, */*',
              'restaurantrefid': apiConfig.restaurantRefId,
              ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
              ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
              ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
            };

            const payloadString = JSON.stringify(item);
            
            console.log('Uploading item:', item.name);
            console.log('Endpoint URL:', endpointUrl);
            
            // Use XMLHttpRequest for more control and to match Postman behavior exactly
            const response = await new Promise<{ ok: boolean; status: number; statusText: string; text: () => Promise<string> }>((resolve, reject) => {
              const xhr = new XMLHttpRequest();
              xhr.open('POST', endpointUrl, true);
              
              // Set all headers exactly as Postman does
              Object.entries(headers).forEach(([key, value]) => {
                xhr.setRequestHeader(key, value);
              });
              
              xhr.onload = () => {
                resolve({
                  ok: xhr.status >= 200 && xhr.status < 300,
                  status: xhr.status,
                  statusText: xhr.statusText,
                  text: async () => xhr.responseText,
                });
              };
              
              xhr.onerror = () => {
                reject(new Error('Network error'));
              };
              
              xhr.ontimeout = () => {
                reject(new Error('Request timeout'));
              };
              
              xhr.timeout = 30000; // 30 second timeout
              xhr.send(payloadString);
            });

            if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            // Success
            setUploadResults((prev) =>
              prev.map((r) => (r.index === i ? { ...r, status: 'success' } : r))
            );
            successCount++;
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            setUploadResults((prev) =>
              prev.map((r) =>
                r.index === i ? { ...r, status: 'error', error: errorMessage } : r
              )
            );
            errorCount++;
            console.error(`Failed to upload item "${item.name}":`, error);
          }

          // Update progress
          const progress = Math.round(((i + 1) / allJSON.length) * 100);
          setUploadProgress(progress);

          // Small delay between requests to avoid rate limiting
          if (i < allJSON.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }

        setUploadProgress(100);
        setUploadSuccess(errorCount === 0);
        setUploadError(
          errorCount > 0
            ? `Upload completed: ${successCount} succeeded, ${errorCount} failed`
            : null
        );
      } else {
        // Batch upload mode
        const batchSize = 3; // Smaller batch size to avoid rate limits
        let successCount = 0;
        let errorCount = 0;

        for (let i = 0; i < allJSON.length; i += batchSize) {
          const batch = allJSON.slice(i, i + batchSize);

          // Upload batch in parallel
          const promises = batch.map(async (item, batchIndex) => {
            const globalIndex = i + batchIndex;
            
            try {
              // Build headers - only essential ones to avoid CORS issues
              const headers: Record<string, string> = {
                'content-type': 'application/json',
                'accept': 'application/json, text/plain, */*',
                'restaurantrefid': apiConfig.restaurantRefId,
                ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
                ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
                ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
              };

              const payloadString = JSON.stringify(item);
              
              console.log('Uploading item:', item.name);
              console.log('Endpoint URL:', endpointUrl);
              
              // Use XMLHttpRequest for more control and to match Postman behavior exactly
              const response = await new Promise<{ ok: boolean; status: number; statusText: string; text: () => Promise<string> }>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('POST', endpointUrl, true);
                
                // Set all headers exactly as Postman does
                Object.entries(headers).forEach(([key, value]) => {
                  xhr.setRequestHeader(key, value);
                });
                
                xhr.onload = () => {
                  resolve({
                    ok: xhr.status >= 200 && xhr.status < 300,
                    status: xhr.status,
                    statusText: xhr.statusText,
                    text: async () => xhr.responseText,
                  });
                };
                
                xhr.onerror = () => {
                  reject(new Error('Network error'));
                };
                
                xhr.ontimeout = () => {
                  reject(new Error('Request timeout'));
                };
                
                xhr.timeout = 30000; // 30 second timeout
                xhr.send(payloadString);
              });

              if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
              }

              setUploadResults((prev) =>
                prev.map((r) => (r.index === globalIndex ? { ...r, status: 'success' } : r))
              );
              return { success: true, index: globalIndex };
            } catch (error) {
              const errorMessage = error instanceof Error ? error.message : 'Unknown error';
              setUploadResults((prev) =>
                prev.map((r) =>
                  r.index === globalIndex
                    ? { ...r, status: 'error', error: errorMessage }
                    : r
                )
              );
              console.error(`Failed to upload item "${item.name}":`, error);
              return { success: false, index: globalIndex, error: errorMessage };
            }
          });

          const results = await Promise.all(promises);
          results.forEach((result) => {
            if (result.success) {
              successCount++;
            } else {
              errorCount++;
            }
          });

          // Update progress
          const progress = Math.round(((i + batch.length) / allJSON.length) * 100);
          setUploadProgress(progress);

          // Delay between batches
          if (i + batchSize < allJSON.length) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }

        setUploadProgress(100);
        setUploadSuccess(errorCount === 0);
        setUploadError(
          errorCount > 0
            ? `Upload completed: ${successCount} succeeded, ${errorCount} failed`
            : null
        );
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed');
      setUploadSuccess(false);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-orange-50/50 to-amber-50/50 rounded-2xl shadow-xl p-8 border border-orange-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl shadow-lg">
            <FileJson className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600">
            Export Menu Data
          </h2>
        </div>
        <p className="text-gray-700 text-lg font-medium">
          Review the generated JSON and export to file or upload directly to the catalog API.
        </p>

        {/* Summary */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 bg-gradient-to-br from-orange-400 to-amber-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">{items.length}</div>
            <div className="text-sm font-semibold opacity-90">Items Ready</div>
          </div>
          <div className="p-5 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">
              {allJSON.reduce((sum, item) => sum + item.modifierTypes.length, 0)}
            </div>
            <div className="text-sm font-semibold opacity-90">Modifier Groups</div>
          </div>
          <div className="p-5 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl shadow-lg text-white">
            <div className="text-3xl font-bold mb-1">
              {Math.round(JSON.stringify(allJSON).length / 1024)} KB
            </div>
            <div className="text-sm font-semibold opacity-90">JSON Size</div>
          </div>
        </div>
      </div>

      {/* Export Actions */}
      <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl shadow-xl p-6 border border-orange-200">
        <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-amber-600 mb-6">
          Export Options
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Download JSON */}
          <button
            onClick={handleDownloadJSON}
            disabled={isExporting}
            className="p-6 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <>
                <Loader className="w-6 h-6 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-6 h-6" />
                <span>Download JSON</span>
              </>
            )}
          </button>

          {/* Copy All JSON */}
          <button
            onClick={() => {
              const jsonString = formatJSONForDisplay(allJSON);
              navigator.clipboard.writeText(jsonString);
              setCopiedIndex(-1); // Special index for "all"
              setTimeout(() => setCopiedIndex(null), 2000);
            }}
            className="p-6 bg-gradient-to-r from-amber-500 to-yellow-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-3"
          >
            <Copy className="w-6 h-6" />
            <span>{copiedIndex === -1 ? 'Copied!' : 'Copy JSON'}</span>
          </button>

          {/* Standalone HTML Uploader - EASIEST OPTION */}
          {apiConfig.endpoint && apiConfig.restaurantRefId && (
            <button
              onClick={() => {
                try {
                  if (!allJSON || allJSON.length === 0) {
                    alert('⚠️ No menu items to export. Please ensure you have completed all previous steps.');
                    return;
                  }

                  if (!apiConfig.endpoint.trim()) {
                    alert('⚠️ Please enter a valid API endpoint URL.');
                    return;
                  }

                  const headers: Record<string, string> = {
                    'content-type': 'application/json',
                    'accept': 'application/json, text/plain, */*',
                    'restaurantrefid': apiConfig.restaurantRefId,
                    ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
                    ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
                    ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
                  };
                  
                  const html = generateStandaloneUploaderHTML(
                    allJSON,
                    apiConfig.endpoint,
                    headers
                  );
                  
                  downloadStandaloneUploader(html, 'menu-uploader.html');
                  alert(`✅ Standalone uploader downloaded!\n\n1. Open the downloaded "menu-uploader.html" file\n2. Click "Upload All Items" button\n3. Done! No CORS issues!`);
                } catch (error) {
                  console.error('Error generating uploader:', error);
                  alert(`❌ Error: ${error instanceof Error ? error.message : 'Failed to generate uploader'}`);
                }
              }}
              className="p-6 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-3"
              title="Download a standalone HTML file that can upload all items with one click - No CORS issues!"
            >
              <Upload className="w-6 h-6" />
              <span>📥 Download Standalone Uploader ({allJSON.length} items)</span>
            </button>
          )}

          {/* Export to Postman */}
          {apiConfig.endpoint && apiConfig.restaurantRefId && (
            <button
              onClick={() => {
                try {
                  if (!allJSON || allJSON.length === 0) {
                    alert('⚠️ No menu items to export. Please ensure you have completed all previous steps.');
                    return;
                  }

                  if (!apiConfig.endpoint.trim()) {
                    alert('⚠️ Please enter a valid API endpoint URL.');
                    return;
                  }

                  const headers: Record<string, string> = {
                    'content-type': 'application/json',
                    'accept': 'application/json, text/plain, */*',
                    'restaurantrefid': apiConfig.restaurantRefId,
                    ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
                    ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
                    ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
                  };
                  
                  console.log('Generating Postman collection with', allJSON.length, 'items');
                  console.log('Endpoint:', apiConfig.endpoint);
                  
                  const collection = generatePostmanCollection(
                    allJSON,
                    apiConfig.endpoint,
                    headers,
                    'Menu Import Tool - Menu Items'
                  );
                  
                  console.log('Generated collection:', collection);
                  console.log('Collection items count:', collection.item?.length);
                  
                  downloadPostmanCollection(collection, 'menu-items-postman.json');
                  alert(`✅ Postman collection downloaded with ${allJSON.length} items! Import it into Postman and run the requests.`);
                } catch (error) {
                  console.error('Error generating Postman collection:', error);
                  alert(`❌ Error: ${error instanceof Error ? error.message : 'Failed to generate Postman collection'}`);
                }
              }}
              className="p-6 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-3"
              title="Export all items as a Postman collection. Import into Postman to upload items directly."
            >
              <Upload className="w-6 h-6" />
              <span>Export to Postman ({allJSON.length} items)</span>
            </button>
          )}
        </div>

        {/* Postman Alternative Section */}
        {apiConfig.endpoint && apiConfig.restaurantRefId && (
          <div className="mt-6 p-6 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-300">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                <Upload className="w-5 h-5 text-white" />
              </div>
              <h4 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
                🚀 Alternative: Use Postman (Recommended if Direct Upload Fails)
              </h4>
            </div>
            <p className="text-gray-700 mb-4">
              If you're experiencing upload errors due to CORS or browser restrictions, use Postman instead:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4 ml-2">
              <li>Click <strong>"Export to Postman"</strong> button above</li>
              <li>Open Postman and click <strong>"Import"</strong></li>
              <li>Select the downloaded <code className="bg-gray-200 px-1 rounded text-sm">menu-items-postman.json</code> file</li>
              <li>All your menu items will appear as individual requests</li>
              <li>Click <strong>"Send"</strong> on each request to upload</li>
            </ol>
            <div className="p-3 bg-purple-100 border border-purple-300 rounded-lg">
              <p className="text-sm text-purple-800">
                <strong>Why Postman?</strong> Postman doesn't have browser CORS restrictions, so it can send requests exactly as your API expects. This is the most reliable way to upload your menu items.
              </p>
            </div>
          </div>
        )}

        {/* API Upload Section */}
        <div className="mt-6 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200">
          <h4 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Direct Upload to Catalog API (Try This First)
          </h4>

          {/* Upload Mode Toggle */}
          <div className="mb-4 p-4 bg-white rounded-lg border-2 border-blue-200">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Upload Mode
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="uploadMode"
                  value="individual"
                  checked={uploadMode === 'individual'}
                  onChange={(e) => setUploadMode(e.target.value as 'individual' | 'batch')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="font-medium text-gray-700">
                  Individual (One by One)
                </span>
                <span className="text-xs text-gray-500">
                  - Recommended, avoids rate limits
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="uploadMode"
                  value="batch"
                  checked={uploadMode === 'batch'}
                  onChange={(e) => setUploadMode(e.target.value as 'individual' | 'batch')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="font-medium text-gray-700">
                  Batch (3 at a time)
                </span>
                <span className="text-xs text-gray-500">
                  - Faster but may hit rate limits
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-4">

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  API Endpoint <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={apiConfig.endpoint}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, endpoint: e.target.value })
                  }
                  placeholder="https://en.prod.novatabapi.com/catalog/api/v1/client/location/groups/12c8a482-ed81-4029-acaa-a827a2dff983/item"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  ⚠️ Must be a complete URL. Replace the group ID in the URL with your actual group ID.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Restaurant Ref ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={apiConfig.restaurantRefId}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, restaurantRefId: e.target.value })
                  }
                  placeholder="3219bfce-e5c6-47a1-962d-1f9f8594d3fd"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Location ID
                </label>
                <input
                  type="text"
                  value={apiConfig.locationId}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, locationId: e.target.value })
                  }
                  placeholder="3219bfce-e5c6-47a1-962d-1f9f8594d3fd"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Account ID
                </label>
                <input
                  type="text"
                  value={apiConfig.accountId}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, accountId: e.target.value })
                  }
                  placeholder="077b8c01-be69-4d51-b35f-f33611080b2b"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Authorization Token <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={apiConfig.apiKey}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, apiKey: e.target.value })
                  }
                  placeholder="Bearer token"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Performed By (User ID) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={apiConfig.performedBy}
                  onChange={(e) =>
                    setApiConfig({ ...apiConfig, performedBy: e.target.value })
                  }
                  placeholder="cabd252d-5c3e-45d3-ac27-0a6a8e4ef537"
                  className="w-full px-4 py-2 border-2 border-blue-300 rounded-lg font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs text-blue-800 font-semibold mb-1">Where to find this:</p>
                  <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
                    <li>Your logged-in user ID from the RMS system</li>
                    <li>User profile/settings in your dashboard</li>
                    <li>From your authentication token/user session</li>
                    <li>Ask your system administrator for your user UUID</li>
                  </ul>
                  <p className="text-xs text-blue-600 mt-2 italic">
                    This is the UUID of the user creating the menu items (required by API)
                  </p>
                </div>
              </div>
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-700">Upload Progress</span>
                  <span className="text-sm font-bold text-blue-600">{uploadProgress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 h-3 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
              </div>
            )}

            {/* Upload Results */}
            {uploadResults.length > 0 && (
              <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                <h5 className="font-semibold text-gray-700 text-sm">Upload Status:</h5>
                {uploadResults.map((result) => (
                  <div
                    key={result.index}
                    className={`p-3 rounded-lg border-2 flex items-center justify-between ${
                      result.status === 'success'
                        ? 'bg-green-50 border-green-300'
                        : result.status === 'error'
                        ? 'bg-red-50 border-red-300'
                        : 'bg-gray-50 border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {result.status === 'success' && (
                        <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                      )}
                      {result.status === 'error' && (
                        <XCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                      )}
                      {result.status === 'pending' && (
                        <Loader className="w-4 h-4 text-gray-400 animate-spin flex-shrink-0" />
                      )}
                      <span className="font-medium text-gray-800 truncate">
                        {result.itemName}
                      </span>
                    </div>
                    {result.status === 'error' && result.error && (
                      <span className="text-xs text-red-600 ml-2 flex-shrink-0" title={result.error}>
                        {result.error.length > 50 ? result.error.substring(0, 50) + '...' : result.error}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Upload Status Summary */}
            {uploadSuccess && (
              <div className="p-4 bg-green-50 border-2 border-green-300 rounded-lg flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="text-green-700 font-semibold">
                  All items uploaded successfully!
                </span>
              </div>
            )}

            {uploadError && (
              <div className="p-4 bg-red-50 border-2 border-red-300 rounded-lg">
                <p className="text-red-700 font-semibold mb-2">{uploadError}</p>
                <p className="text-xs text-red-600 mb-3">
                  Check the individual item status above for details. You can retry failed items by uploading again.
                </p>
                <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs text-blue-800 font-semibold mb-1">💡 If uploads keep failing:</p>
                  <p className="text-xs text-blue-700">
                    Try using the <strong>"Export to Postman"</strong> button above. This will create a Postman collection file that you can import into Postman and run directly. This bypasses browser CORS restrictions.
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={handleUploadToAPI}
              disabled={isUploading || !apiConfig.endpoint || !apiConfig.restaurantRefId}
              className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>Upload All Items</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Create Menu Categories Section */}
      <div className="bg-gradient-to-br from-white to-teal-50/30 rounded-2xl shadow-xl p-6 border border-teal-200 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-lg">
            <FileJson className="w-5 h-5 text-white" />
          </div>
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-cyan-600">
            Create Menu Categories
          </h3>
        </div>
        
        {allCategoriesJSON.length > 0 ? (
          <div className="mb-4 p-4 bg-teal-50 border border-teal-200 rounded-lg">
            <p className="text-sm text-teal-800">
              <strong>{allCategoriesJSON.length}</strong> unique categories found from your menu items. 
              Create them in your system before uploading menu items.
            </p>
          </div>
        ) : (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              <strong>No categories found</strong> in your menu items. Categories are extracted from the "Category" column in your Excel file. 
              If your items have categories, make sure the Category column is properly mapped in Step 4 (Mapping UI).
            </p>
          </div>
        )}

          {/* Category List */}
          {allCategoriesJSON.length > 0 ? (
            <div className="mb-4 max-h-64 overflow-y-auto border-2 border-teal-200 rounded-lg p-4 bg-white">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {allCategoriesJSON.map((category, index) => {
                const categoryResult = categoryUploadResults.find((r) => r.index === index);
                const isUploading = uploadingCategoryIndex === index;
                
                return (
                  <div
                    key={index}
                    className={`p-3 border-2 rounded-lg flex items-center justify-between ${
                      categoryResult?.status === 'success'
                        ? 'border-green-300 bg-green-50'
                        : categoryResult?.status === 'error'
                        ? 'border-red-300 bg-red-50'
                        : isUploading
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-teal-200 bg-white'
                    }`}
                  >
                    <span className="font-medium text-gray-800 text-sm">{category.name}</span>
                    {categoryResult?.status === 'success' && (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    )}
                    {categoryResult?.status === 'error' && (
                      <XCircle className="w-4 h-4 text-red-600" />
                    )}
                    {isUploading && (
                      <Loader className="w-4 h-4 text-blue-600 animate-spin" />
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          ) : (
            <div className="mb-4 p-6 border-2 border-teal-200 rounded-lg bg-white text-center">
              <p className="text-gray-600">No categories to display. Categories will appear here once they are extracted from your menu items.</p>
            </div>
          )}

          {/* Category Actions */}
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={() => {
                const jsonString = formatCategoriesForDisplay(allCategoriesJSON);
                navigator.clipboard.writeText(jsonString);
                alert('✅ Categories JSON copied to clipboard!');
              }}
              className="px-4 py-2 bg-gradient-to-r from-teal-500 to-cyan-500 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Copy className="w-4 h-4" />
              Copy JSON
            </button>
            
            <button
              onClick={() => downloadCategoriesJSON(allCategoriesJSON, 'categories.json')}
              className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download JSON
            </button>

            {apiConfig.endpoint && apiConfig.restaurantRefId && allCategoriesJSON.length > 0 && (
              <button
                onClick={async () => {
                  if (!apiConfig.endpoint || !apiConfig.restaurantRefId) {
                    alert('⚠️ Please provide API endpoint and Restaurant Ref ID');
                    return;
                  }

                  // Validate endpoint URL
                  let endpointUrl = apiConfig.endpoint.trim();
                  if (!endpointUrl.startsWith('http://') && !endpointUrl.startsWith('https://')) {
                    alert('⚠️ API Endpoint must be a full URL starting with http:// or https://');
                    return;
                  }

                  // Replace the endpoint path with category endpoint
                  try {
                    const url = new URL(endpointUrl);
                    url.pathname = '/catalog/api/v1/client/location/groups/category';
                    endpointUrl = url.toString();
                  } catch {
                    // If URL parsing fails, try to construct from endpoint
                    const baseUrl = endpointUrl.split('/catalog/api/v1/client/location/groups/')[0];
                    endpointUrl = `${baseUrl}/catalog/api/v1/client/location/groups/category`;
                  }

                  setIsUploadingCategories(true);
                  setCategoryUploadResults(
                    allCategoriesJSON.map((cat, idx) => ({
                      index: idx,
                      categoryName: cat.name,
                      status: 'pending' as const,
                    }))
                  );

                  let successCount = 0;
                  let errorCount = 0;

                  for (let i = 0; i < allCategoriesJSON.length; i++) {
                    const category = allCategoriesJSON[i];
                    setUploadingCategoryIndex(i);

                    try {
                      const headers: Record<string, string> = {
                        'content-type': 'application/json',
                        'accept': 'application/json, text/plain, */*',
                        'restaurantrefid': apiConfig.restaurantRefId,
                        ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
                        ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
                        ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
                      };

                      const payloadString = JSON.stringify(category);
                      
                      const response = await new Promise<{ ok: boolean; status: number; statusText: string; text: () => Promise<string> }>((resolve, reject) => {
                        const xhr = new XMLHttpRequest();
                        xhr.open('POST', endpointUrl, true);
                        
                        Object.entries(headers).forEach(([key, value]) => {
                          xhr.setRequestHeader(key, value);
                        });
                        
                        xhr.onload = () => {
                          resolve({
                            ok: xhr.status >= 200 && xhr.status < 300,
                            status: xhr.status,
                            statusText: xhr.statusText,
                            text: async () => xhr.responseText,
                          });
                        };
                        
                        xhr.onerror = () => reject(new Error('Network error'));
                        xhr.ontimeout = () => reject(new Error('Request timeout'));
                        xhr.timeout = 30000;
                        xhr.send(payloadString);
                      });

                      if (response.ok) {
                        setCategoryUploadResults((prev) =>
                          prev.map((r) => (r.index === i ? { ...r, status: 'success' } : r))
                        );
                        successCount++;
                      } else {
                        const errorText = await response.text();
                        let errorMsg = 'Unknown error';
                        try {
                          const errorData = JSON.parse(errorText);
                          errorMsg = errorData.message || errorData.error || errorText;
                        } catch {
                          errorMsg = errorText || `HTTP ${response.status}`;
                        }
                        setCategoryUploadResults((prev) =>
                          prev.map((r) => (r.index === i ? { ...r, status: 'error', error: errorMsg } : r))
                        );
                        errorCount++;
                      }
                    } catch (error) {
                      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                      setCategoryUploadResults((prev) =>
                        prev.map((r) => (r.index === i ? { ...r, status: 'error', error: errorMessage } : r))
                      );
                      errorCount++;
                    }

                    // Small delay between requests
                    if (i < allCategoriesJSON.length - 1) {
                      await new Promise((resolve) => setTimeout(resolve, 500));
                    }
                  }

                  setUploadingCategoryIndex(null);
                  setIsUploadingCategories(false);
                  
                  if (errorCount === 0) {
                    alert(`✅ All ${successCount} categories created successfully!`);
                  } else {
                    alert(`⚠️ Upload completed: ${successCount} succeeded, ${errorCount} failed. Check the status above.`);
                  }
                }}
                disabled={isUploadingCategories || !apiConfig.endpoint || !apiConfig.restaurantRefId}
                className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploadingCategories ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Upload All Categories
                  </>
                )}
              </button>
            )}
          </div>
      </div>

      {/* Individual Item Upload Section - Always Visible */}
      <div className="bg-gradient-to-br from-white to-purple-50/30 rounded-2xl shadow-xl p-6 border border-purple-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
            <Upload className="w-5 h-5 text-white" />
          </div>
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
            Upload Individual Items (One at a Time)
          </h3>
        </div>
        
        {!apiConfig.endpoint || !apiConfig.restaurantRefId ? (
          <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-lg">
            <p className="text-amber-800 font-semibold">
              ⚠️ Please enter API Endpoint and Restaurant Ref ID above to enable individual uploads.
            </p>
          </div>
        ) : (
          <>
            <p className="text-gray-600 mb-4">
              Upload menu items one at a time. Click "Upload This Item" on any card below.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {allJSON.map((item, index) => {
                const itemResult = uploadResults.find((r) => r.index === index);
                const isUploading = uploadingItemIndex === index;

                return (
                  <div
                    key={index}
                    className={`p-4 border-2 rounded-xl transition-all ${
                      itemResult?.status === 'success'
                        ? 'border-green-300 bg-green-50'
                        : itemResult?.status === 'error'
                        ? 'border-red-300 bg-red-50'
                        : isUploading
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-purple-200 bg-white hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-gray-800 truncate">{item.name}</h4>
                        <p className="text-xs text-gray-600 mt-1">
                          {item.modifierTypes.length} modifier{item.modifierTypes.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                      {itemResult && (
                        <div className="flex-shrink-0 ml-2">
                          {itemResult.status === 'success' && (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          )}
                          {itemResult.status === 'error' && (
                            <XCircle className="w-5 h-5 text-red-600" />
                          )}
                          {itemResult.status === 'pending' && (
                            <Loader className="w-5 h-5 text-blue-600 animate-spin" />
                          )}
                        </div>
                      )}
                    </div>
                    
                    {itemResult?.status === 'error' && itemResult.error && (
                      <p className="text-xs text-red-600 mb-2 truncate" title={itemResult.error}>
                        {itemResult.error}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => setPreviewItemIndex(index)}
                        className="px-3 py-2 bg-gray-500 text-white rounded-lg font-semibold hover:bg-gray-600 transition-colors text-sm flex items-center justify-center gap-1"
                      >
                        <Eye className="w-4 h-4" />
                        <span>JSON</span>
                      </button>
                      {apiConfig.endpoint && apiConfig.restaurantRefId && (
                        <button
                          onClick={() => setInspectRequestIndex(index)}
                          className="px-3 py-2 bg-indigo-500 text-white rounded-lg font-semibold hover:bg-indigo-600 transition-colors text-sm flex items-center justify-center gap-1"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Request</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleUploadSingleItem(index)}
                        disabled={isUploading}
                        className={`flex-1 px-3 py-2 rounded-lg font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                          itemResult?.status === 'success'
                            ? 'bg-green-500 text-white hover:bg-green-600'
                            : isUploading
                            ? 'bg-blue-500 text-white cursor-not-allowed'
                            : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600'
                        } disabled:opacity-50`}
                      >
                        {isUploading ? (
                          <>
                            <Loader className="w-4 h-4 animate-spin" />
                            <span>Uploading...</span>
                          </>
                        ) : itemResult?.status === 'success' ? (
                          <>
                            <CheckCircle className="w-4 h-4" />
                            <span>Uploaded</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            <span>Upload</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>


      {/* JSON Preview */}
      <div className="bg-gradient-to-br from-white to-orange-50/30 rounded-2xl shadow-xl p-6 border border-orange-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-amber-600">
            JSON Preview
          </h3>
          <button
            onClick={() => setShowFullJSON(!showFullJSON)}
            className="px-4 py-2 bg-orange-100 text-orange-700 rounded-lg font-semibold hover:bg-orange-200 transition-colors flex items-center gap-2"
          >
            {showFullJSON ? (
              <>
                <EyeOff className="w-4 h-4" />
                <span>Show Summary</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4" />
                <span>Show Full JSON</span>
              </>
            )}
          </button>
        </div>

        {showFullJSON ? (
          <div className="space-y-4">
            {allJSON.map((item, index) => {
              const itemResult = uploadResults.find((r) => r.index === index);
              const isUploading = uploadingItemIndex === index;
              const canUpload = apiConfig.endpoint && apiConfig.restaurantRefId;

              return (
                <div
                  key={index}
                  className="border-2 border-orange-200 rounded-xl overflow-hidden bg-white"
                >
                  <div className="p-4 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-orange-200">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-gray-800">{item.name}</h4>
                          {itemResult && (
                            <>
                              {itemResult.status === 'success' && (
                                <CheckCircle className="w-5 h-5 text-green-600" />
                              )}
                              {itemResult.status === 'error' && (
                                <XCircle className="w-5 h-5 text-red-600" />
                              )}
                              {itemResult.status === 'pending' && (
                                <Loader className="w-5 h-5 text-blue-600 animate-spin" />
                              )}
                            </>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">
                          {item.modifierTypes.length} modifier group
                          {item.modifierTypes.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyJSON(index)}
                          className="px-3 py-1.5 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors flex items-center gap-2 text-sm"
                        >
                          <Copy className="w-4 h-4" />
                          {copiedIndex === index ? 'Copied!' : 'Copy'}
                        </button>
                        {canUpload && (
                          <button
                            onClick={() => handleUploadSingleItem(index)}
                            disabled={isUploading}
                            className="px-3 py-1.5 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition-colors flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isUploading ? (
                              <>
                                <Loader className="w-4 h-4 animate-spin" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4" />
                                <span>Upload</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    {itemResult?.status === 'error' && itemResult.error && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                        {itemResult.error}
                      </div>
                    )}
                  </div>
                  <pre className="p-4 bg-gray-900 text-green-400 text-xs overflow-x-auto max-h-96 overflow-y-auto">
                    {formatJSONForDisplay(item)}
                  </pre>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {allJSON.map((item, index) => {
              const itemResult = uploadResults.find((r) => r.index === index);
              const isUploading = uploadingItemIndex === index;
              const canUpload = apiConfig.endpoint && apiConfig.restaurantRefId;

              return (
                <div
                  key={index}
                  className="p-4 bg-white border-2 border-orange-200 rounded-xl hover:border-orange-300 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-bold text-gray-800">{item.name}</h4>
                        {itemResult && (
                          <>
                            {itemResult.status === 'success' && (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            )}
                            {itemResult.status === 'error' && (
                              <XCircle className="w-4 h-4 text-red-600" />
                            )}
                            {itemResult.status === 'pending' && (
                              <Loader className="w-4 h-4 text-blue-600 animate-spin" />
                            )}
                          </>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">
                        Price: {item.price} {item.currency} | Modifiers: {item.modifierTypes.length}
                      </p>
                      {itemResult?.status === 'error' && itemResult.error && (
                        <p className="text-xs text-red-600 mt-1">{itemResult.error}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyJSON(index);
                        }}
                        className="px-3 py-1.5 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors flex items-center gap-2 text-sm"
                      >
                        <Copy className="w-4 h-4" />
                        {copiedIndex === index ? 'Copied!' : 'Copy'}
                      </button>
                      {canUpload && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUploadSingleItem(index);
                          }}
                          disabled={isUploading}
                          className="px-3 py-1.5 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition-colors flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isUploading ? (
                            <>
                              <Loader className="w-4 h-4 animate-spin" />
                              <span>Uploading...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              <span>Upload</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedItemIndex(selectedItemIndex === index ? null : index)}
                        className="px-3 py-1.5 bg-gray-500 text-white rounded-lg font-semibold hover:bg-gray-600 transition-colors text-sm"
                      >
                        {selectedItemIndex === index ? 'Hide' : 'View JSON'}
                      </button>
                    </div>
                  </div>

                  {selectedItemIndex === index && (
                    <div className="mt-4 p-4 bg-gray-900 rounded-lg">
                      <pre className="text-green-400 text-xs overflow-x-auto">
                        {formatJSONForDisplay(item)}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completion Message */}
      {uploadSuccess && (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl shadow-xl p-8 border-2 border-green-300">
          <div className="flex items-center justify-center gap-4">
            <CheckCircle className="w-16 h-16 text-green-600" />
            <div>
              <h3 className="text-2xl font-bold text-green-700 mb-2">Export Complete!</h3>
              <p className="text-green-600">
                Your menu data has been successfully exported and uploaded.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* JSON Preview Modal */}
      {previewItemIndex !== null && (
        <JSONValidator
          item={allJSON[previewItemIndex]}
          itemName={allJSON[previewItemIndex].name}
          onClose={() => setPreviewItemIndex(null)}
        />
      )}

      {/* Request Inspector Modal */}
      {inspectRequestIndex !== null && apiConfig.endpoint && apiConfig.restaurantRefId && (
        <RequestInspector
          endpoint={apiConfig.endpoint}
          headers={{
            'Content-Type': 'application/json',
            'accept': 'application/json, text/plain, */*',
            'restaurantrefid': apiConfig.restaurantRefId,
            ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
            ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
            ...(apiConfig.apiKey && { 'Authorization': `Bearer ${apiConfig.apiKey}` }),
          }}
          payload={allJSON[inspectRequestIndex]}
          onClose={() => setInspectRequestIndex(null)}
        />
      )}
    </div>
  );
}

