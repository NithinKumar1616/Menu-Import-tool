/**
 * Menu Items Section
 * Simplified UI for menu item creation
 */
import { useState, useMemo, useRef } from 'react';
import { FileText, Upload, CheckCircle, XCircle, Loader, Download, Copy, AlertTriangle, Info, Eye, X, ChevronDown, ChevronRight } from 'lucide-react';
import { MenuItem, ImportTemplate } from '../types';
import { generateAllCatalogJSON, generateCatalogJSON, formatJSONForDisplay, downloadJSONFile } from '../api/jsonGenerator';
import { parseCSV } from '../parsers/csvParser';
import { parseExcel } from '../parsers/excelParser';
import { inferSchema } from '../inference/schemaInference';
import { normalizeRows } from '../normalizers/normalizationEngine';
import { validateMenuItems } from '../validators/validationEngine';

interface MenuItemsSectionProps {
  items: MenuItem[] | null;
  defaults: ImportTemplate['defaults'] | null;
  apiConfig: any;
  onFileUploaded: (items: MenuItem[], defaults: ImportTemplate['defaults']) => void;
  isProcessing: boolean;
  setIsProcessing: (processing: boolean) => void;
}

export function MenuItemsSection({ 
  items, 
  defaults, 
  apiConfig, 
  onFileUploaded,
  isProcessing,
  setIsProcessing 
}: MenuItemsSectionProps) {
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [payloadModalIndex, setPayloadModalIndex] = useState<number | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    itemName: string;
    status: 'success' | 'error' | 'pending';
    error?: string;
  }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allJSON = useMemo(() => {
    if (!items || !defaults) return [];
    return generateAllCatalogJSON(items, {
      ...defaults,
      performedBy: apiConfig?.performedBy || '<USER_ID>',
    });
  }, [items, defaults, apiConfig?.performedBy]);

  // Group items by category
  type CategoryGroup = {
    category: string;
    items: Array<{ item: MenuItem; originalIndex: number }>;
  };

  const groupedByCategory = useMemo(() => {
    if (!items || items.length === 0) return [];
    
    const groups = new Map<string, Array<{ item: MenuItem; originalIndex: number }>>();
    
    items.forEach((item, index) => {
      const category = item.category && item.category.trim() 
        ? item.category.trim() 
        : 'Uncategorized';
      
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category)!.push({ item, originalIndex: index });
    });
    
    // Convert to array and sort: alphabetical, but "Uncategorized" last
    const sortedGroups: CategoryGroup[] = Array.from(groups.entries())
      .map(([category, items]) => ({ category, items }))
      .sort((a, b) => {
        if (a.category === 'Uncategorized') return 1;
        if (b.category === 'Uncategorized') return -1;
        return a.category.localeCompare(b.category);
      });
    
    return sortedGroups;
  }, [items]);

  // Expand/Collapse handlers
  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const expandAll = () => {
    const allCategories = new Set(groupedByCategory.map(g => g.category));
    setExpandedCategories(allCategories);
  };

  const collapseAll = () => {
    setExpandedCategories(new Set());
  };

  // Automatic file processing pipeline
  const handleFileSelected = async (file: File) => {
    setIsProcessing(true);
    try {
      // 1. Parse file
      const fileName = file.name;
      const fileExtension = fileName.split('.').pop()?.toLowerCase();
      
      if (!fileExtension || !['csv', 'xlsx', 'xls'].includes(fileExtension)) {
        throw new Error('Unsupported file type. Please upload CSV, XLS, or XLSX files.');
      }

      let sheets: any[] = [];
      if (fileExtension === 'csv') {
        const result = await parseCSV(file);
        sheets = [{ name: 'Sheet1', headers: result.headers, rows: result.rows }];
      } else {
        const excelSheets = await parseExcel(file);
        sheets = excelSheets.map((sheet) => ({
          name: sheet.name,
          headers: sheet.headers,
          rows: sheet.rows,
        }));
      }

      if (sheets.length === 0) {
        throw new Error('No data found in file');
      }

      // Auto-select best sheet (first non-empty one)
      const selectedSheet = sheets[0];
      const { headers, rows } = selectedSheet;

      // 2. Run inference (silently)
      const inferences = inferSchema(headers, rows);
      
      // Convert inferences to SchemaMapping format
      const schemaMapping: any = {};
      inferences.forEach((inf) => {
        schemaMapping[inf.columnName] = {
          canonicalField: inf.inferredField,
          confidence: inf.confidence,
          reasoning: inf.reasoning,
        };
      });

      // 3. Normalize with defaults
      const defaultValues: ImportTemplate['defaults'] = {
        currency: 'USD',
        availabilitySettings: ['POS', 'MA', 'Kiosk', 'HandHeld', 'WOO', '3RD_PARTY'],
        color: '#ffffff',
        taxSetting: { value: false, forAllOrders: false, deliveryAndTakeout: false },
      };

      const normalizedItems = normalizeRows(rows, headers, schemaMapping, defaultValues);
      
      // Log inference results for debugging
      const categoryInference = inferences.find(inf => inf.inferredField === 'itemCategory');
      console.log('Processed file:', {
        headers,
        rowCount: rows.length,
        inferences: inferences.length,
        normalizedItems: normalizedItems.length,
        categoryColumn: categoryInference ? {
          column: categoryInference.columnName,
          confidence: categoryInference.confidence,
          reasoning: categoryInference.reasoning,
        } : 'No category column detected',
        categoriesFound: normalizedItems.filter(item => item.category).length,
      });

      // 4. Run validation and attach errors/warnings
      const validationResult = validateMenuItems(normalizedItems);
      const itemsWithValidation = normalizedItems.map((item, index) => {
        const itemErrors = validationResult.errors.filter(e => e.rowIndex === index);
        const itemWarnings = validationResult.warnings.filter(w => w.rowIndex === index);
        return {
          ...item,
          errors: itemErrors.map(e => e.message),
          warnings: itemWarnings.map(w => w.message),
        };
      });

      // 5. Callback with results
      console.log('File processed successfully:', {
        itemsCount: itemsWithValidation.length,
        errorsCount: itemsWithValidation.filter(i => i.errors && i.errors.length > 0).length,
        warningsCount: itemsWithValidation.filter(i => i.warnings && i.warnings.length > 0).length,
      });
      
      onFileUploaded(itemsWithValidation, defaultValues);
      
      // Show success message
      const successCount = itemsWithValidation.length;
      const errorCount = itemsWithValidation.filter(i => i.errors && i.errors.length > 0).length;
      const warningCount = itemsWithValidation.filter(i => i.warnings && i.warnings.length > 0).length;
      
      if (errorCount > 0) {
        alert(`✅ Processed ${successCount} items!\n⚠️ ${errorCount} items have errors (upload blocked)\n⚠️ ${warningCount} items have warnings`);
      } else if (warningCount > 0) {
        alert(`✅ Processed ${successCount} items!\n⚠️ ${warningCount} items have warnings (can still upload)`);
      } else {
        alert(`✅ Successfully processed ${successCount} items! Ready to upload.`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`❌ Error processing file: ${errorMessage}\n\nPlease check:\n- File format (CSV, XLS, XLSX)\n- File has headers\n- File has data rows\n\nCheck browser console for details.`);
      console.error('File processing error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadItem = async (index: number) => {
    if (!apiConfig?.endpoint || !apiConfig?.restaurantRefId) {
      alert('⚠️ Please configure API settings first. Go to "Upload to API" section in the sidebar.');
      return;
    }

    const item = allJSON[index];
    
    // Check for errors that block upload
    if (items && items[index] && items[index].errors && items[index].errors.length > 0) {
      alert(`⚠️ Cannot upload item with errors:\n${items[index].errors.join('\n')}`);
      return;
    }

    setUploadResults((prev) => {
      const existing = prev.find((r) => r.index === index);
      if (!existing) {
        return [...prev, { index, itemName: item.name, status: 'pending' }];
      }
      return prev.map((r) => (r.index === index ? { ...r, status: 'pending' } : r));
    });

    try {
      // Build headers matching the cURL command
      const headers: Record<string, string> = {
        'accept': 'application/json, text/plain, */*',
        'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'content-type': 'application/json',
        'cache-control': 'no-store, no-cache, must-revalidate',
        'pragma': 'no-cache',
        'expires': '0',
        'restaurantrefid': apiConfig.restaurantRefId,
        ...(apiConfig.locationId && { 'location-id': apiConfig.locationId }),
        ...(apiConfig.accountId && { 'account-id': apiConfig.accountId }),
        ...(apiConfig.applicationName && { 'application-name': apiConfig.applicationName }),
        ...(apiConfig.apiKey && { 'authorization': `Bearer ${apiConfig.apiKey}` }),
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'cross-site',
      };

      const response = await fetch(apiConfig.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(item),
      });

      if (response.ok) {
        setUploadResults((prev) =>
          prev.map((r) => (r.index === index ? { ...r, status: 'success' } : r))
        );
      } else {
        const errorText = await response.text();
        setUploadResults((prev) =>
          prev.map((r) => (r.index === index ? { ...r, status: 'error', error: errorText } : r))
        );
      }
    } catch (error) {
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'error', error: 'Network error' } : r))
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-white via-blue-50 to-indigo-50 rounded-2xl shadow-2xl p-6 border-4 border-blue-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
              <FileText className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Menu Items
              </h2>
              <p className="text-gray-600 mt-1 font-semibold">
                {items && items.length > 0 ? `${items.length} items ready to upload` : 'No items imported yet'}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="px-5 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  {items && items.length > 0 ? 'Import New File' : 'Upload Menu File'}
                </>
              )}
            </button>
            {items && items.length > 0 && (
              <>
                <button
                  onClick={() => {
                    const jsonString = formatJSONForDisplay(allJSON);
                    navigator.clipboard.writeText(jsonString);
                    alert('✅ Copied to clipboard!');
                  }}
                  className="px-5 py-3 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Copy className="w-5 h-5" />
                  Copy All
                </button>
                <button
                  onClick={() => downloadJSONFile(allJSON, 'menu-items.json')}
                  className="px-5 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Download
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Items List or Empty State */}
      {!items || items.length === 0 ? (
        <div className="bg-gradient-to-br from-white to-blue-50/30 rounded-2xl shadow-2xl border-4 border-blue-200 p-12 text-center">
          <FileText className="w-16 h-16 text-blue-400 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-700 mb-2">No Menu Items Yet</h3>
          <p className="text-gray-600 mb-6">Upload a CSV or Excel file to get started</p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all"
          >
            Upload Menu File
          </button>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-white to-blue-50/30 rounded-2xl shadow-2xl border-4 border-blue-200">
          <div className="p-6 border-b-2 border-blue-200 bg-gradient-to-r from-blue-100 to-indigo-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Menu Items by Category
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
            {groupedByCategory.map((group) => {
              const isExpanded = expandedCategories.has(group.category);
              const itemCount = group.items.length;
              
              return (
                <div key={group.category} className="border-b border-gray-200">
                  {/* Category Header */}
                  <button
                    onClick={() => toggleCategory(group.category)}
                    className="w-full p-4 bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 transition-colors flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-indigo-600" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-indigo-600" />
                      )}
                      <h4 className="text-lg font-bold text-indigo-700">
                        {group.category}
                      </h4>
                      <span className="px-2 py-1 bg-indigo-200 text-indigo-800 rounded-full text-xs font-semibold">
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  </button>
                  
                  {/* Category Items (only render if expanded) */}
                  {isExpanded && (
                    <div className="bg-white">
                      {group.items.map(({ item: menuItem, originalIndex }) => {
                        const result = uploadResults.find((r) => r.index === originalIndex);
                        const apiItem = allJSON[originalIndex];
                        const hasErrors = menuItem.errors && menuItem.errors.length > 0;
                        const hasWarnings = menuItem.warnings && menuItem.warnings.length > 0;
                        
                        return (
                          <div
                            key={originalIndex}
                            className={`p-6 hover:bg-gray-50 transition-colors border-l-4 border-indigo-100 ${
                              selectedItemIndex === originalIndex ? 'bg-blue-50' : ''
                            } ${hasErrors ? 'border-l-red-500' : ''}`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3">
                                  <h4 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                                    {menuItem.name}
                                  </h4>
                                  {hasErrors && (
                                    <AlertTriangle className="w-5 h-5 text-red-500" title="Has errors - upload blocked" />
                                  )}
                                  {hasWarnings && !hasErrors && (
                                    <Info className="w-5 h-5 text-yellow-500" title="Has warnings" />
                                  )}
                                  {result?.status === 'success' && (
                                    <CheckCircle className="w-6 h-6 text-green-500 drop-shadow-lg" />
                                  )}
                                  {result?.status === 'error' && (
                                    <XCircle className="w-6 h-6 text-red-500 drop-shadow-lg" />
                                  )}
                                  {result?.status === 'pending' && (
                                    <Loader className="w-6 h-6 text-blue-500 animate-spin drop-shadow-lg" />
                                  )}
                                </div>
                                <div className="mt-2 flex gap-4 text-sm font-semibold">
                                  <span className="text-blue-600">Price: ${menuItem.price}</span>
                                  <span className="text-purple-600">Modifiers: {menuItem.modifierGroups.length}</span>
                                </div>
                                {hasErrors && (
                                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                                    <p className="text-xs font-semibold text-red-700 mb-1">Errors (upload blocked):</p>
                                    {menuItem.errors.map((err, i) => (
                                      <p key={i} className="text-xs text-red-600">• {err}</p>
                                    ))}
                                  </div>
                                )}
                                {hasWarnings && (
                                  <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                                    <p className="text-xs font-semibold text-yellow-700 mb-1">Warnings:</p>
                                    {menuItem.warnings.map((warn, i) => (
                                      <p key={i} className="text-xs text-yellow-600">• {warn}</p>
                                    ))}
                                  </div>
                                )}
                                {result?.error && (
                                  <p className="text-xs text-red-600 mt-2 font-semibold bg-red-50 p-2 rounded">{result.error}</p>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => setPayloadModalIndex(originalIndex)}
                                  className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                                  title="View API payload that will be posted"
                                >
                                  <Eye className="w-4 h-4" />
                                  View Payload
                                </button>
                                <button
                                  onClick={() => setSelectedItemIndex(originalIndex === selectedItemIndex ? null : originalIndex)}
                                  className="px-4 py-2 bg-gradient-to-r from-gray-300 to-gray-400 hover:from-gray-400 hover:to-gray-500 text-gray-800 rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all"
                                >
                                  {selectedItemIndex === originalIndex ? 'Hide' : 'View'} JSON
                                </button>
                                <button
                                  onClick={() => handleUploadItem(originalIndex)}
                                  disabled={result?.status === 'pending' || hasErrors}
                                  className="px-5 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                  title={hasErrors ? 'Cannot upload: item has errors' : ''}
                                >
                                  <Upload className="w-5 h-5" />
                                  Upload
                                </button>
                              </div>
                            </div>
                            {selectedItemIndex === originalIndex && apiItem && (
                              <div className="mt-4 space-y-3">
                                {/* Show warnings/errors above JSON */}
                                {(hasErrors || hasWarnings) && (
                                  <div className="p-3 bg-gray-100 rounded-lg border-2 border-gray-300">
                                    {hasErrors && (
                                      <div className="mb-2">
                                        <p className="text-xs font-bold text-red-700 mb-1">❌ ERRORS (Upload Blocked):</p>
                                        {menuItem.errors.map((err, i) => (
                                          <p key={i} className="text-xs text-red-600 ml-2">• {err}</p>
                                        ))}
                                      </div>
                                    )}
                                    {hasWarnings && (
                                      <div>
                                        <p className="text-xs font-bold text-yellow-700 mb-1">⚠️ WARNINGS:</p>
                                        {menuItem.warnings.map((warn, i) => (
                                          <p key={i} className="text-xs text-yellow-600 ml-2">• {warn}</p>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                                {/* JSON Preview */}
                                <div className="p-4 bg-gray-900 rounded-lg overflow-x-auto">
                                  <pre className="text-green-400 text-xs">
                                    {JSON.stringify(apiItem, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Payload Modal */}
      {payloadModalIndex !== null && items && items[payloadModalIndex] && defaults && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalIndex(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  API Payload Preview
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  {items[payloadModalIndex].name} - Full RMS Catalog API Payload
                </p>
              </div>
              <button
                onClick={() => setPayloadModalIndex(null)}
                className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                title="Close"
              >
                <X className="w-6 h-6 text-gray-600" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-auto flex-1">
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800 font-semibold">
                  📋 This is the exact JSON payload that will be posted to the RMS Catalog API
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  Generated using the template-based generator with all required fields included
                </p>
              </div>
              
              <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                <pre className="text-green-400 text-sm font-mono">
                  {JSON.stringify(
                    generateCatalogJSON(items[payloadModalIndex], {
                      currency: defaults.currency || 'USD',
                      measurementType: defaults.measurementType || 'unit',
                      availabilitySettings: defaults.availabilitySettings || [],
                      color: defaults.color || '#ffffff',
                      performedBy: apiConfig?.performedBy || '<USER_ID>',
                    }),
                    null,
                    2
                  )}
                </pre>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => {
                    const payload = generateCatalogJSON(items[payloadModalIndex], {
                      currency: defaults.currency || 'USD',
                      measurementType: defaults.measurementType || 'unit',
                      availabilitySettings: defaults.availabilitySettings || [],
                      color: defaults.color || '#ffffff',
                      performedBy: apiConfig?.performedBy || '<USER_ID>',
                    });
                    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
                    alert('✅ Payload copied to clipboard!');
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  Copy Payload
                </button>
                <button
                  onClick={() => {
                    const payload = generateCatalogJSON(items[payloadModalIndex], {
                      currency: defaults.currency || 'USD',
                      measurementType: defaults.measurementType || 'unit',
                      availabilitySettings: defaults.availabilitySettings || [],
                      color: defaults.color || '#ffffff',
                      performedBy: apiConfig?.performedBy || '<USER_ID>',
                    });
                    downloadJSONFile([payload], `payload-${items[payloadModalIndex].name.replace(/[^a-z0-9]/gi, '_')}.json`);
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Payload
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

