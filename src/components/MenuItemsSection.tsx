/**
 * Menu Items Section
 * Simplified UI for menu item creation
 */
import { useState, useMemo, useRef } from 'react';
import { FileText, Upload, CheckCircle, XCircle, Loader, Download, Copy, AlertTriangle, Info, Eye, X, ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { MenuItem, ImportTemplate } from '../types';
import { generateAllCatalogJSON, generateCatalogJSON, formatJSONForDisplay, downloadJSONFile } from '../api/jsonGenerator';
import { generateEnterpriseCatalogJSON, validateEnterpriseItem } from '../api/enterpriseJsonGenerator';
import { parseCSV } from '../parsers/csvParser';
import { parseExcel } from '../parsers/excelParser';
import { inferSchema } from '../inference/schemaInference';
import { normalizeRows } from '../normalizers/normalizationEngine';
import { validateMenuItems } from '../validators/validationEngine';
import { uploadLocationItem, buildLocationItemUrl } from '../api/locationItem';
import { uploadEnterpriseSingleItem } from '../api/enterpriseItemUpload';
import {
  resolveLocationCategoryId,
  uploadEnterpriseModifierTypesAndModifiers,
  uploadLocationModifierTypesAndModifiers,
} from '../api/uploader';
import { createEnterpriseCategory } from '../api/enterpriseCategory';
import { normalizeCategoryKey } from '../utils/categoryKey';
import { UploadScopeModal } from './UploadScopeModal';
import { CategoryRefIdModal } from './CategoryRefIdModal';
import { RawRow } from '../types';

interface MenuItemsSectionProps {
  items: MenuItem[] | null;
  defaults: ImportTemplate['defaults'] | null;
  apiConfig: any;
  onFileUploaded: (items: MenuItem[], defaults: ImportTemplate['defaults'], sheet?: { headers: string[]; rows: RawRow[] }) => void;
  isProcessing: boolean;
  setIsProcessing: (processing: boolean) => void;
  onRefresh?: () => void;
  canRefresh?: boolean;
}

export function MenuItemsSection({ 
  items, 
  defaults, 
  apiConfig, 
  onFileUploaded,
  isProcessing,
  setIsProcessing,
  onRefresh,
  canRefresh
}: MenuItemsSectionProps) {
  const [selectedItemIndex] = useState<number | null>(null);
  const [payloadModalIndex, setPayloadModalIndex] = useState<number | null>(null);
  const [payloadModalType, setPayloadModalType] = useState<'location' | 'enterprise'>('location');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [isUploading, setIsUploading] = useState(false);
  const [bulkPhase, setBulkPhase] = useState<'items' | 'modifiers' | null>(null);
  const [isCancelRequested, setIsCancelRequested] = useState(false);
  const cancelBulkUploadRef = useRef(false);
  const [resumeInfo, setResumeInfo] = useState<{
    scope: 'location' | 'enterprise';
    nextIndex: number;
  } | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{
    current: number;
    total: number;
    scope: 'location' | 'enterprise' | null;
  }>({ current: 0, total: 0, scope: null });
  const [uploadResults, setUploadResults] = useState<Array<{
    index: number;
    itemName: string;
    status: 'success' | 'error' | 'pending' | 'skipped';
    error?: string;
  }>>([]);
  const [lastRunReport, setLastRunReport] = useState<{
    scope: 'location' | 'enterprise';
    added: number;
    skippedExisting: number;
    skippedValidation: number;
    failed: number;
    modifiersAdded: number;
    modifiersSkipped: number;
    modifiersFailed: number;
    cancelled: boolean;
  } | null>(null);
  const [modifierPhaseLiveStats, setModifierPhaseLiveStats] = useState<{
    added: number;
    skipped: number;
    failed: number;
  }>({ added: 0, skipped: 0, failed: 0 });
  const [categoryUploadStatus, setCategoryUploadStatus] = useState<Record<string, {
    status: 'pending' | 'success' | 'error';
    error?: string;
  }>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Modal states
  const [scopeModalItemIndex, setScopeModalItemIndex] = useState<number | null>(null);
  const [categoryRefIdModal, setCategoryRefIdModal] = useState<{ isOpen: boolean; categoryName: string; resolve: (refId: string | null) => void } | null>(null);

  const allJSON = useMemo(() => {
    if (!items || !defaults) return [];
    return generateAllCatalogJSON(items, {
      ...defaults,
      performedBy: apiConfig?.performedBy || '<USER_ID>',
    });
  }, [items, defaults, apiConfig?.performedBy]);

  const uploadResultByIndex = useMemo(() => {
    const map = new Map<number, { status: 'success' | 'error' | 'pending' | 'skipped'; error?: string }>();
    uploadResults.forEach((result) => {
      map.set(result.index, { status: result.status, error: result.error });
    });
    return map;
  }, [uploadResults]);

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

      // Auto-select best sheet (first one with at least one data row)
      const selectedSheet = sheets.find((sheet) => Array.isArray(sheet.rows) && sheet.rows.length > 0) || sheets[0];
      const rows = Array.isArray(selectedSheet?.rows) ? selectedSheet.rows : [];
      let headers = Array.isArray(selectedSheet?.headers) ? selectedSheet.headers : [];

      // Safety-net: derive headers from row keys if parser could not infer them.
      if (headers.length === 0 && rows.length > 0) {
        headers = Object.keys(rows[0]).map((header, index) => {
          const trimmed = String(header ?? '').trim();
          return trimmed || `Column_${index + 1}`;
        });
      }

      if (!headers || headers.length === 0) {
        throw new Error('No usable headers found. Ensure your file has at least one header-like row.');
      }

      if (!rows || rows.length === 0) {
        throw new Error('No data rows found after header detection. Please check file content and delimiter.');
      }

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

      // 5. Callback with results (include sheet data for refresh capability)
      console.log('File processed successfully:', {
        itemsCount: itemsWithValidation.length,
        errorsCount: itemsWithValidation.filter(i => i.errors && i.errors.length > 0).length,
        warningsCount: itemsWithValidation.filter(i => i.warnings && i.warnings.length > 0).length,
      });
      
      // Store sheet data for refresh capability
      onFileUploaded(itemsWithValidation, defaultValues, { headers, rows });
      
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

  // Prompt for category refId (used by enterprise upload)
  const promptCategoryRefId = (categoryName: string): Promise<string | null> => {
    return new Promise((resolve) => {
      setCategoryRefIdModal({
        isOpen: true,
        categoryName,
        resolve: (refId) => {
          setCategoryRefIdModal(null);
          resolve(refId);
        },
      });
    });
  };

  // Handle location upload
  const handleLocationUpload = async (index: number) => {
    if (!apiConfig?.restaurantRefId || !apiConfig?.apiKey) {
      alert('⚠️ Please configure API settings first. Go to "Upload to API" section in the sidebar.');
      return;
    }

    if (!items || !defaults) {
      alert('⚠️ No items or defaults available');
      return;
    }

    const item = items[index];
    
    // Check for errors that block upload
    if (item.errors && item.errors.length > 0) {
      alert(`⚠️ Cannot upload item with errors:\n${item.errors.join('\n')}`);
      return;
    }

    // Check if item has a category
    const categoryName = item.category?.trim() || '';
    if (!categoryName || categoryName === '') {
      alert('⚠️ Item must have a category to upload to Location. Please ensure the item has a category assigned.');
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
      // Step 1: Resolve location category ID (create if needed)
      const categoryId = await resolveLocationCategoryId(apiConfig, categoryName);
      
      if (!categoryId) {
        throw new Error(`Failed to resolve category ID for "${categoryName}". Category creation may have failed.`);
      }

      // Step 2: Generate payload
      const payload = generateCatalogJSON(item, {
        ...defaults,
        performedBy: apiConfig.performedBy || '<USER_ID>',
      });
      
      // Step 3: Build URL and upload
      const url = buildLocationItemUrl(categoryId);
      
      // Debug: Log category resolution details
      const normalizedKey = normalizeCategoryKey(categoryName);
      console.log(`[MenuItemsSection Location Upload] Item "${item.name}" (index ${index})`, {
        categoryRawLabel: categoryName,
        normalizedCategoryKey: normalizedKey,
        resolvedCategoryId: categoryId,
        finalEndpointUrl: url,
        payloadClass: payload.class,
      });
      
      await uploadLocationItem(apiConfig, categoryId, payload);
      
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'success' } : r))
      );
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'error', error: errorMessage } : r))
      );
    }
  };

  // Handle enterprise upload
  const handleEnterpriseUpload = async (index: number) => {
    if (!apiConfig?.apiKey) {
      alert('⚠️ Please configure API settings first. Go to "Upload to API" section in the sidebar.');
      return;
    }

    if (!items || !defaults) {
      alert('⚠️ No items or defaults available');
      return;
    }

    const item = items[index];
    
    // Check for errors that block upload
    if (item.errors && item.errors.length > 0) {
      alert(`⚠️ Cannot upload item with errors:\n${item.errors.join('\n')}`);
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
      const result = await uploadEnterpriseSingleItem(
        apiConfig,
        item,
        defaults,
        promptCategoryRefId
      );

      if (result.success) {
        setUploadResults((prev) =>
          prev.map((r) => (r.index === index ? { ...r, status: 'success' } : r))
        );
      } else {
        setUploadResults((prev) =>
          prev.map((r) => (r.index === index ? { ...r, status: 'error', error: result.error } : r))
        );
      }
    } catch (error: any) {
      const errorMessage = error?.message || 'Network error';
      setUploadResults((prev) =>
        prev.map((r) => (r.index === index ? { ...r, status: 'error', error: errorMessage } : r))
      );
    }
  };

  // Main upload handler - shows scope selection modal
  const handleUploadItem = (index: number) => {
    if (isUploading) {
      alert('⚠️ Bulk upload is running. Stop it first to upload individual items.');
      return;
    }
    if (!items || index >= items.length) return;
    
    const item = items[index];
    
    // Check for errors that block upload
    if (item.errors && item.errors.length > 0) {
      alert(`⚠️ Cannot upload item with errors:\n${item.errors.join('\n')}`);
      return;
    }

    // Show scope selection modal
    setScopeModalItemIndex(index);
  };

  // Handle scope selection from modal
  const handleScopeSelected = (scope: 'location' | 'enterprise') => {
    if (scopeModalItemIndex === null) return;
    
    const index = scopeModalItemIndex;
    setScopeModalItemIndex(null);

    if (scope === 'location') {
      handleLocationUpload(index);
    } else {
      handleEnterpriseUpload(index);
    }
  };

  const getCategoryStatusKey = (scope: 'location' | 'enterprise', categoryName: string) =>
    `${scope}:${categoryName}`;

  const handleUploadSingleCategory = async (scope: 'location' | 'enterprise', categoryName: string) => {
    const trimmedCategory = (categoryName || '').trim();
    if (!trimmedCategory || trimmedCategory === 'Uncategorized') {
      alert('⚠️ Cannot upload "Uncategorized". Please assign a real category name first.');
      return;
    }

    if (scope === 'enterprise' && !apiConfig?.apiKey) {
      alert('⚠️ Enterprise category upload requires Bearer token.');
      return;
    }
    if (scope === 'location' && (!apiConfig?.apiKey || !apiConfig?.restaurantRefId)) {
      alert('⚠️ Location category upload requires Restaurant Ref ID and Bearer token.');
      return;
    }

    const key = getCategoryStatusKey(scope, trimmedCategory);
    setCategoryUploadStatus((prev) => ({
      ...prev,
      [key]: { status: 'pending' },
    }));

    try {
      if (scope === 'enterprise') {
        const result = await createEnterpriseCategory(apiConfig, trimmedCategory);
        // Persist enterprise category map for subsequent item upload resolution.
        const mapKey = 'menuImport_enterpriseCategoryRefMap';
        const existingRaw = localStorage.getItem(mapKey);
        const existingMap = existingRaw ? JSON.parse(existingRaw) : {};
        existingMap[normalizeCategoryKey(trimmedCategory)] = result.refId;
        localStorage.setItem(mapKey, JSON.stringify(existingMap));
      } else {
        const categoryId = await resolveLocationCategoryId(apiConfig, trimmedCategory);
        if (!categoryId) {
          throw new Error(`Failed to resolve location category ID for "${trimmedCategory}"`);
        }
      }

      setCategoryUploadStatus((prev) => ({
        ...prev,
        [key]: { status: 'success' },
      }));
    } catch (error: any) {
      const errorMessage = error?.message || error?.responseText || 'Network error';
      setCategoryUploadStatus((prev) => ({
        ...prev,
        [key]: { status: 'error', error: errorMessage },
      }));
    }
  };

  // One-click bulk upload with sequential loop (RMS rate-limit friendly)
  const isAlreadyExistsError = (message: string): boolean => {
    const normalized = message.toLowerCase();
    return (
      normalized.includes('already exists') ||
      normalized.includes('already exist') ||
      normalized.includes('duplicate') ||
      normalized.includes('already added')
    );
  };

  const getSkippedReason = (error?: string): 'existing' | 'validation' | 'other' => {
    const normalized = String(error || '').toLowerCase();
    if (normalized.includes('already exists') || normalized.includes('already exist') || normalized.includes('duplicate')) {
      return 'existing';
    }
    if (normalized.includes('validation') || normalized.includes('item has validation errors')) {
      return 'validation';
    }
    return 'other';
  };

  const exportLastRunReportCSV = () => {
    if (!lastRunReport) return;
    const rows: string[] = [];
    const esc = (value: string | number) => {
      const s = String(value ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    // Summary section
    rows.push(['section', 'scope', 'added', 'skipped_existing', 'skipped_validation', 'failed', 'modifiers_added', 'modifiers_skipped', 'modifiers_failed', 'cancelled']
      .map(esc).join(','));
    rows.push([
      'summary',
      lastRunReport.scope,
      lastRunReport.added,
      lastRunReport.skippedExisting,
      lastRunReport.skippedValidation,
      lastRunReport.failed,
      lastRunReport.modifiersAdded,
      lastRunReport.modifiersSkipped,
      lastRunReport.modifiersFailed,
      lastRunReport.cancelled ? 'yes' : 'no',
    ].map(esc).join(','));
    rows.push('');

    // Per-item details
    rows.push(['section', 'index', 'item_name', 'status', 'skip_reason', 'error']
      .map(esc).join(','));
    uploadResults
      .slice()
      .sort((a, b) => a.index - b.index)
      .forEach((result) => {
        const skipReason = result.status === 'skipped' ? getSkippedReason(result.error) : '';
        rows.push([
          'item',
          result.index + 1,
          result.itemName,
          result.status,
          skipReason,
          result.error || '',
        ].map(esc).join(','));
      });

    const csv = rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `upload-report-${lastRunReport.scope}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const runBulkUpload = async (
    scope: 'location' | 'enterprise',
    startIndex: number = 0
  ) => {
    if (isUploading) {
      alert('⚠️ Bulk upload is already running.');
      return;
    }
    if (!items || !defaults) {
      alert('⚠️ No items or defaults available');
      return;
    }
    if (scope === 'location' && (!apiConfig?.restaurantRefId || !apiConfig?.apiKey)) {
      alert('⚠️ Location upload requires Restaurant Ref ID and Bearer token.');
      return;
    }
    if (scope === 'enterprise' && !apiConfig?.apiKey) {
      alert('⚠️ Enterprise upload requires Bearer token.');
      return;
    }

    const total = items.length;
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let skippedExistingCount = 0;
    let skippedValidationCount = 0;
    let modifiersAdded = 0;
    let modifiersSkipped = 0;
    let modifiersFailed = 0;
    let cancelled = false;
    let nextIndex = startIndex;

    cancelBulkUploadRef.current = false;
    setIsCancelRequested(false);
    setIsUploading(true);
    setBulkPhase('items');
    setBulkProgress({ current: startIndex, total, scope });
    setModifierPhaseLiveStats({ added: 0, skipped: 0, failed: 0 });
    if (startIndex === 0) {
      setUploadResults([]);
      setResumeInfo(null);
      setLastRunReport(null);
    }

    for (let i = startIndex; i < items.length; i++) {
      if (cancelBulkUploadRef.current) {
        cancelled = true;
        nextIndex = i;
        break;
      }
      const item = items[i];
      setBulkProgress((prev) => ({ ...prev, current: i + 1 }));

      // Initialize status as pending
      setUploadResults((prev) => {
        const existing = prev.find((r) => r.index === i);
        if (!existing) {
          return [...prev, { index: i, itemName: item.name, status: 'pending' }];
        }
        return prev.map((r) => (r.index === i ? { ...r, status: 'pending', error: undefined } : r));
      });

      // Skip items with validation errors
      if (item.errors && item.errors.length > 0) {
        const error = `Skipped: item has validation errors (${item.errors.join('; ')})`;
        setUploadResults((prev) =>
          prev.map((r) => (r.index === i ? { ...r, status: 'skipped', error } : r))
        );
        skippedCount++;
        skippedValidationCount++;
        continue;
      }

      try {
        if (scope === 'location') {
          const categoryName = item.category?.trim() || '';
          if (!categoryName) {
            throw new Error('Missing category (required for Location upload)');
          }

          const categoryId = await resolveLocationCategoryId(apiConfig, categoryName);
          if (!categoryId) {
            throw new Error(`Failed to resolve category ID for "${categoryName}"`);
          }

          const payload = generateCatalogJSON(item, {
            ...defaults,
            performedBy: apiConfig.performedBy || '<USER_ID>',
          });
          await uploadLocationItem(apiConfig, categoryId, payload);
        } else {
          const result = await uploadEnterpriseSingleItem(
            apiConfig,
            item,
            defaults,
            promptCategoryRefId
          );
          if (!result.success) {
            throw new Error(result.error || 'Enterprise upload failed');
          }
        }

        setUploadResults((prev) =>
          prev.map((r) => (r.index === i ? { ...r, status: 'success' } : r))
        );
        successCount++;
      } catch (error: any) {
        const errorMessage = error?.message || error?.responseText || 'Network error';
        if (isAlreadyExistsError(errorMessage)) {
          setUploadResults((prev) =>
            prev.map((r) => (r.index === i ? { ...r, status: 'skipped', error: `Skipped: already exists in RMS` } : r))
          );
          skippedCount++;
          skippedExistingCount++;
          continue;
        }
        setUploadResults((prev) =>
          prev.map((r) => (r.index === i ? { ...r, status: 'error', error: errorMessage } : r))
        );
        errorCount++;
      }

      // Small delay to avoid flooding RMS endpoints
      if (i < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    if (cancelled) {
      setIsUploading(false);
      setBulkPhase(null);
      setIsCancelRequested(false);
      setBulkProgress({ current: 0, total: 0, scope: null });
      setResumeInfo({ scope, nextIndex });
      setLastRunReport({
        scope,
        added: successCount,
        skippedExisting: skippedExistingCount,
        skippedValidation: skippedValidationCount,
        failed: errorCount,
        modifiersAdded,
        modifiersSkipped,
        modifiersFailed,
        cancelled: true,
      });
      alert(`⏹️ Upload stopped (${scope}). Success: ${successCount}, Errors: ${errorCount}, Skipped: ${skippedCount}.`);
      return;
    }

    // After menu items are uploaded, upload modifiers for the selected scope.
    setBulkPhase('modifiers');
    try {
      if (scope === 'location') {
        const modifierSummary = await uploadLocationModifierTypesAndModifiers(
          apiConfig,
          items,
          defaults,
          (entry) => {
            if (entry.type !== 'modifier') return;
            if (entry.status === 'error') {
              modifiersFailed += 1;
            } else {
              const msg = (entry.message || '').toLowerCase();
              if (msg.includes('already') || msg.includes('skip')) {
                modifiersSkipped += 1;
              } else {
                modifiersAdded += 1;
              }
            }
            setModifierPhaseLiveStats({
              added: modifiersAdded,
              skipped: modifiersSkipped,
              failed: modifiersFailed,
            });
          }
        );
        modifiersAdded = modifierSummary.modifiersAdded;
        modifiersSkipped = modifierSummary.modifiersSkipped;
        modifiersFailed = modifierSummary.modifiersFailed;
        setModifierPhaseLiveStats({
          added: modifiersAdded,
          skipped: modifiersSkipped,
          failed: modifiersFailed,
        });
      } else {
        const enterpriseModifierResult = await uploadEnterpriseModifierTypesAndModifiers(
          apiConfig,
          items,
          defaults,
          () => {}
        );
        modifiersAdded = enterpriseModifierResult.summary.modifiersAdded;
        modifiersSkipped = enterpriseModifierResult.summary.modifiersSkipped;
        modifiersFailed = enterpriseModifierResult.summary.modifiersFailed;
        setModifierPhaseLiveStats({
          added: modifiersAdded,
          skipped: modifiersSkipped,
          failed: modifiersFailed,
        });
      }
    } catch (modifierError) {
      console.error('Modifier upload phase failed:', modifierError);
      modifiersFailed += 1;
    }

    setIsUploading(false);
    setBulkPhase(null);
    setIsCancelRequested(false);
    setBulkProgress({ current: 0, total: 0, scope: null });
    setResumeInfo(null);
    setLastRunReport({
      scope,
      added: successCount,
      skippedExisting: skippedExistingCount,
      skippedValidation: skippedValidationCount,
      failed: errorCount,
      modifiersAdded,
      modifiersSkipped,
      modifiersFailed,
      cancelled: false,
    });
    if (errorCount === 0 && modifiersFailed === 0) {
      alert(`✅ Uploaded all ${successCount} items successfully (${scope}). Modifiers added: ${modifiersAdded}, skipped: ${modifiersSkipped}.`);
    } else {
      alert(`⚠️ Bulk upload finished (${scope}). Items -> Success: ${successCount}, Errors: ${errorCount}, Skipped: ${skippedCount}. Modifiers -> Added: ${modifiersAdded}, Skipped: ${modifiersSkipped}, Failed: ${modifiersFailed}.`);
    }
  };

  const handleUploadAll = async (scope: 'location' | 'enterprise') => {
    await runBulkUpload(scope, 0);
  };

  const handleResumeUpload = async () => {
    if (!resumeInfo) return;
    await runBulkUpload(resumeInfo.scope, resumeInfo.nextIndex);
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
                  onClick={() => handleUploadAll('location')}
                  disabled={isUploading || isProcessing}
                  className="px-5 py-3 bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50"
                  title="Sequentially upload all items to Location"
                >
                  {isUploading && bulkProgress.scope === 'location' ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Upload All (Location)
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleUploadAll('enterprise')}
                  disabled={isUploading || isProcessing}
                  className="px-5 py-3 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2 disabled:opacity-50"
                  title="Sequentially upload all items to Enterprise"
                >
                  {isUploading && bulkProgress.scope === 'enterprise' ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Upload All (Enterprise)
                    </>
                  )}
                </button>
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

      {/* Bulk Upload Progress */}
      {isUploading && bulkProgress.total > 0 && (
        <div className="bg-blue-50 border-2 border-blue-300 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="font-semibold text-blue-800">
              {bulkPhase === 'items'
                ? `Phase 1/2 - Uploading ${bulkProgress.scope} items: ${bulkProgress.current}/${bulkProgress.total}`
                : `Phase 2/2 - Uploading ${bulkProgress.scope} modifiers`}
            </p>
            {bulkPhase === 'items' ? (
              <p className="text-sm font-bold text-blue-700">
                {Math.round((bulkProgress.current / bulkProgress.total) * 100)}%
              </p>
            ) : (
              <p className="text-sm font-bold text-blue-700">Working...</p>
            )}
          </div>
          {bulkPhase === 'items' ? (
            <div className="w-full bg-blue-100 rounded-full h-2.5">
              <div
                className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="bg-white rounded-lg p-2 border">
                <p className="text-gray-500">Added</p>
                <p className="font-bold text-green-600">{modifierPhaseLiveStats.added}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border">
                <p className="text-gray-500">Skipped</p>
                <p className="font-bold text-blue-600">{modifierPhaseLiveStats.skipped}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border">
                <p className="text-gray-500">Failed</p>
                <p className="font-bold text-red-600">{modifierPhaseLiveStats.failed}</p>
              </div>
            </div>
          )}
          <div className="mt-3">
            <button
              onClick={() => {
                cancelBulkUploadRef.current = true;
                setIsCancelRequested(true);
              }}
              disabled={isCancelRequested || bulkPhase === 'modifiers'}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold disabled:opacity-60"
            >
              {bulkPhase === 'modifiers'
                ? 'Stopping disabled in modifier phase'
                : isCancelRequested
                ? 'Stopping...'
                : 'Stop Upload'}
            </button>
          </div>
        </div>
      )}

      {/* Last Run Report */}
      {!isUploading && lastRunReport && (
        <div className={`border-2 rounded-xl p-4 ${lastRunReport.cancelled ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-300'}`}>
          <div className="flex items-center justify-between gap-3">
            <p className={`font-bold ${lastRunReport.cancelled ? 'text-amber-800' : 'text-emerald-800'}`}>
              {lastRunReport.cancelled ? 'Last Upload (Stopped)' : 'Last Upload Report'} - {lastRunReport.scope}
            </p>
            <button
              onClick={exportLastRunReportCSV}
              className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-lg text-sm font-semibold flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Added</p>
              <p className="font-bold text-green-600">{lastRunReport.added}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Skipped (Existing)</p>
              <p className="font-bold text-blue-600">{lastRunReport.skippedExisting}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Skipped (Validation)</p>
              <p className="font-bold text-amber-600">{lastRunReport.skippedValidation}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Failed</p>
              <p className="font-bold text-red-600">{lastRunReport.failed}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Modifiers Added</p>
              <p className="font-bold text-green-600">{lastRunReport.modifiersAdded}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Modifiers Skipped</p>
              <p className="font-bold text-blue-600">{lastRunReport.modifiersSkipped}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border">
              <p className="text-gray-500">Modifiers Failed</p>
              <p className="font-bold text-red-600">{lastRunReport.modifiersFailed}</p>
            </div>
          </div>
        </div>
      )}

      {/* Resume Upload */}
      {!isUploading && resumeInfo && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-center justify-between">
          <p className="font-semibold text-amber-800">
            Upload paused for `{resumeInfo.scope}`. Resume from item {resumeInfo.nextIndex + 1}.
          </p>
          <button
            onClick={handleResumeUpload}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold"
          >
            Resume Upload
          </button>
        </div>
      )}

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
              const categoryStats = group.items.reduce(
                (acc, { originalIndex }) => {
                  const result = uploadResultByIndex.get(originalIndex);
                  if (!result) return acc;
                  if (result.status === 'pending') acc.pending += 1;
                  if (result.status === 'success') acc.success += 1;
                  if (result.status === 'error') acc.error += 1;
                  if (result.status === 'skipped') acc.skipped += 1;
                  return acc;
                },
                { pending: 0, success: 0, error: 0, skipped: 0 }
              );
              const processedCount =
                categoryStats.success + categoryStats.error + categoryStats.skipped;
              const locationCategoryUploadState =
                categoryUploadStatus[getCategoryStatusKey('location', group.category)];
              const enterpriseCategoryUploadState =
                categoryUploadStatus[getCategoryStatusKey('enterprise', group.category)];
              
              return (
                <div key={group.category} className="border-b border-gray-200">
                  {/* Category Header */}
                  <div className="w-full p-4 bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 transition-colors flex items-center justify-between gap-3">
                    <button
                      onClick={() => toggleCategory(group.category)}
                      className="flex items-center gap-3 text-left"
                    >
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
                      {processedCount > 0 && (
                        <span className="px-2 py-1 bg-white border border-indigo-200 text-indigo-700 rounded-full text-xs font-semibold">
                          {processedCount}/{itemCount} processed
                        </span>
                      )}
                      {categoryStats.pending > 0 && (
                        <Loader className="w-5 h-5 text-blue-500 animate-spin" />
                      )}
                      {categoryStats.pending === 0 && categoryStats.error > 0 && (
                        <XCircle className="w-5 h-5 text-red-500" />
                      )}
                      {categoryStats.pending === 0 &&
                        categoryStats.error === 0 &&
                        processedCount > 0 && (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        )}
                    </button>
                    <div className="flex items-center gap-2">
                      {locationCategoryUploadState?.status === 'pending' && (
                        <Loader className="w-4 h-4 text-cyan-600 animate-spin" />
                      )}
                      {enterpriseCategoryUploadState?.status === 'pending' && (
                        <Loader className="w-4 h-4 text-violet-600 animate-spin" />
                      )}
                      <button
                        onClick={() => handleUploadSingleCategory('location', group.category)}
                        disabled={isUploading || group.category === 'Uncategorized'}
                        className="px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700 text-white rounded-lg font-semibold text-xs disabled:opacity-50"
                        title="Upload this category to Location"
                      >
                        Upload Cat (Loc)
                      </button>
                      <button
                        onClick={() => handleUploadSingleCategory('enterprise', group.category)}
                        disabled={isUploading || group.category === 'Uncategorized'}
                        className="px-3 py-1.5 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white rounded-lg font-semibold text-xs disabled:opacity-50"
                        title="Upload this category to Enterprise"
                      >
                        Upload Cat (Ent)
                      </button>
                      {locationCategoryUploadState?.status === 'success' && (
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                          Loc: Uploaded
                        </span>
                      )}
                      {locationCategoryUploadState?.status === 'error' && (
                        <span
                          className="px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700 border border-red-200"
                          title={locationCategoryUploadState.error || 'Location category upload failed'}
                        >
                          Loc: Failed
                        </span>
                      )}
                      {enterpriseCategoryUploadState?.status === 'success' && (
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                          Ent: Uploaded
                        </span>
                      )}
                      {enterpriseCategoryUploadState?.status === 'error' && (
                        <span
                          className="px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700 border border-red-200"
                          title={enterpriseCategoryUploadState.error || 'Enterprise category upload failed'}
                        >
                          Ent: Failed
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {/* Category Items (only render if expanded) */}
                  {isExpanded && (
                    <div className="bg-white">
                      {group.items.map(({ item: menuItem, originalIndex }) => {
                        const result = uploadResults.find((r) => r.index === originalIndex);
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
                                    <span title="Has errors - upload blocked">
                                      <AlertTriangle className="w-5 h-5 text-red-500" />
                                    </span>
                                  )}
                                  {hasWarnings && !hasErrors && (
                                    <span title="Has warnings">
                                      <Info className="w-5 h-5 text-yellow-500" />
                                    </span>
                                  )}
                                  {result?.status === 'success' && (
                                    <CheckCircle className="w-6 h-6 text-green-500 drop-shadow-lg" />
                                  )}
                                  {result?.status === 'error' && (
                                    <XCircle className="w-6 h-6 text-red-500 drop-shadow-lg" />
                                  )}
                                  {result?.status === 'skipped' && (
                                    <>
                                      <Info className="w-6 h-6 text-blue-500 drop-shadow-lg" />
                                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                        getSkippedReason(result.error) === 'existing'
                                          ? 'bg-blue-100 text-blue-700'
                                          : getSkippedReason(result.error) === 'validation'
                                          ? 'bg-amber-100 text-amber-700'
                                          : 'bg-gray-100 text-gray-700'
                                      }`}>
                                        {getSkippedReason(result.error) === 'existing'
                                          ? 'Skipped: Existing'
                                          : getSkippedReason(result.error) === 'validation'
                                          ? 'Skipped: Validation'
                                          : 'Skipped'}
                                      </span>
                                    </>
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
                                  onClick={() => {
                                    setPayloadModalIndex(originalIndex);
                                    setPayloadModalType('location');
                                  }}
                                  className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                                  title="View Location API payload that will be posted"
                                >
                                  <Eye className="w-4 h-4" />
                                  View Payload (Location)
                                </button>
                                <button
                                  onClick={() => {
                                    setPayloadModalIndex(originalIndex);
                                    setPayloadModalType('enterprise');
                                  }}
                                  className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                                  title="View Enterprise API payload that will be posted"
                                >
                                  <Eye className="w-4 h-4" />
                                  View Payload (Enterprise)
                                </button>
                                <button
                                  onClick={() => handleUploadItem(originalIndex)}
                                  disabled={isUploading || result?.status === 'pending' || hasErrors}
                                  className="px-5 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                  title={hasErrors ? 'Cannot upload: item has errors' : ''}
                                >
                                  <Upload className="w-5 h-5" />
                                  Upload
                                </button>
                              </div>
                            </div>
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
      {payloadModalIndex !== null && items && items[payloadModalIndex] && defaults && (() => {
        const currentItem = items[payloadModalIndex];
        const isEnterprise = payloadModalType === 'enterprise';
        
        // Generate payload based on type
        const locationPayload = generateCatalogJSON(currentItem, {
          currency: defaults.currency || 'USD',
          measurementType: defaults.measurementType || 'unit',
          availabilitySettings: defaults.availabilitySettings || [],
          color: defaults.color || '#ffffff',
          performedBy: apiConfig?.performedBy || '<USER_ID>',
        });
        
        const enterprisePayload = isEnterprise ? generateEnterpriseCatalogJSON(currentItem, {
          currency: defaults.currency || 'USD',
          measurementType: defaults.measurementType || 'unit',
          availabilitySettings: defaults.availabilitySettings || [],
          color: defaults.color || '#ffffff',
        }) : null;
        
        const payload = isEnterprise ? enterprisePayload! : locationPayload;
        const enterpriseIssues = isEnterprise ? validateEnterpriseItem(currentItem) : [];
        
        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setPayloadModalIndex(null)}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              {/* Modal Header */}
              <div className="p-6 border-b-2 border-gray-200 bg-gradient-to-r from-purple-100 to-pink-100 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    Generated Payload ({isEnterprise ? 'Enterprise' : 'Location'})
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {currentItem.name} - {isEnterprise ? 'Enterprise' : 'Location'} RMS Catalog API Payload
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
                    📋 This is the exact JSON payload that will be posted to the {isEnterprise ? 'Enterprise' : 'Location'} RMS Catalog API
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Generated using the template-based generator with all required fields included
                  </p>
                </div>
                
                {/* Enterprise Validation Warnings */}
                {isEnterprise && enterpriseIssues.length > 0 && (
                  <div className="mb-4 p-4 bg-yellow-50 border-2 border-yellow-300 rounded-lg">
                    <p className="text-sm font-bold text-yellow-800 mb-2">⚠️ Enterprise Validation Issues:</p>
                    <ul className="list-disc list-inside space-y-1">
                      {enterpriseIssues.map((issue, i) => (
                        <li key={i} className="text-sm text-yellow-700">{issue}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-yellow-600 mt-2">
                      Payload will still be generated with defaults/empty values, but these fields are required for Enterprise API.
                    </p>
                  </div>
                )}
                
                <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                  <pre className="text-green-400 text-sm font-mono">
                    {JSON.stringify(payload, null, 2)}
                  </pre>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
                      alert('✅ Payload copied to clipboard!');
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-bold shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    Copy JSON
                  </button>
                  <button
                    onClick={() => {
                      const jsonString = JSON.stringify(payload, null, 2);
                      const blob = new Blob([jsonString], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `payload-${isEnterprise ? 'enterprise' : 'location'}-${currentItem.name.replace(/[^a-z0-9]/gi, '_')}.json`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      URL.revokeObjectURL(url);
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
        );
      })()}

      {/* Upload Scope Selection Modal */}
      {scopeModalItemIndex !== null && items && items[scopeModalItemIndex] && (
        <UploadScopeModal
          isOpen={true}
          onClose={() => setScopeModalItemIndex(null)}
          onSelect={handleScopeSelected}
          itemName={items[scopeModalItemIndex].name}
        />
      )}

      {/* Category RefId Prompt Modal */}
      {categoryRefIdModal && (
        <CategoryRefIdModal
          isOpen={categoryRefIdModal.isOpen}
          onClose={() => categoryRefIdModal.resolve(null)}
          onConfirm={(refId) => categoryRefIdModal.resolve(refId)}
          categoryName={categoryRefIdModal.categoryName}
        />
      )}
    </div>
  );
}

