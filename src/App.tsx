/**
 * Main App Component
 * New simplified design with sidebar navigation
 */
import { useState, useEffect } from 'react';
import { Sidebar, Section } from './components/Sidebar';
import { FileUpload } from './components/FileUpload';
import { FilePreview } from './components/FilePreview';
import { SchemaInference } from './components/SchemaInference';
import { MappingUI } from './components/MappingUI';
import { Normalization } from './components/Normalization';
import { Validation } from './components/Validation';
import { MenuItemsSection } from './components/MenuItemsSection';
import { CategoriesSection } from './components/CategoriesSection';
import { ModifierGroupsSection } from './components/ModifierGroupsSection';
import { ModifiersSection } from './components/ModifiersSection';
import { UploadSection } from './components/UploadSection';
import { APIConfig } from './components/APIConfig';
import { ParsedFile, SchemaMapping, ImportTemplate, MenuItem, RawRow } from './types';
import { saveState, loadState } from './utils/persistence';
import { generateAllCategoryJSON } from './api/categoryGenerator';
import { clearAllImportData } from './utils/resetUtils';
import { deriveMenuItems } from './utils/deriveState';
import { ResetConfirmModal } from './components/ResetConfirmModal';

type ImportStep = 'upload' | 'preview' | 'inference' | 'mapping' | 'normalization' | 'validation';

function App() {
  let savedState: any = {};
  try {
    savedState = loadState();
  } catch (error) {
    console.error('Error loading state:', error);
    savedState = {};
  }

  // Core state - normalized items and defaults
  const [normalizedItems, setNormalizedItems] = useState<MenuItem[] | null>(savedState?.normalizedItems || null);
  const [defaults, setDefaults] = useState<ImportTemplate['defaults'] | null>(savedState?.defaults || null);
  const [sheetData, setSheetData] = useState<{ headers: string[]; rows: RawRow[] } | null>(savedState?.sheetData || null);
  
  // UI state
  const [currentSection, setCurrentSection] = useState<Section>('menu-items');
  const [apiConfig, setApiConfig] = useState<any>(savedState?.apiConfig || null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // Save state
  useEffect(() => {
    saveState({
      normalizedItems,
      defaults,
      apiConfig,
      sheetData,
    });
  }, [normalizedItems, defaults, apiConfig, sheetData]);

  // Handler for file upload and automatic processing
  const handleFileUploaded = async (
    items: MenuItem[], 
    defs: ImportTemplate['defaults'],
    sheet?: { headers: string[]; rows: RawRow[] }
  ) => {
    // Auto-reset: Clear all import data when new sheet is uploaded
    clearAllImportData();
    
    setNormalizedItems(items);
    setDefaults(defs);
    if (sheet) {
      setSheetData(sheet);
    }
    setCurrentSection('menu-items');
  };

  // Handler for section refresh
  const handleRefreshSection = (section: Section) => {
    if (!sheetData) {
      alert('⚠️ No sheet data available to refresh from. Please upload a file first.');
      return;
    }

    try {
      // Re-derive menu items from stored sheet data
      const refreshedItems = deriveMenuItems(sheetData.headers, sheetData.rows, defaults);
      setNormalizedItems(refreshedItems);
      
      // Show success message
      const notification = document.createElement('div');
      notification.textContent = `✅ ${section} section refreshed from sheet data`;
      notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: #fff; padding: 12px 16px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; max-width: 400px; font-size: 14px;';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    } catch (error) {
      console.error('Refresh failed:', error);
      alert(`❌ Failed to refresh ${section}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Handler for global reset
  const handleResetImport = () => {
    // Clear all import data
    clearAllImportData();
    
    // Clear React state
    setNormalizedItems(null);
    setDefaults(null);
    setSheetData(null);
    
    // Navigate to menu items section (will show empty state)
    setCurrentSection('menu-items');
    
    // Show success message
    const notification = document.createElement('div');
    notification.textContent = '✅ Import reset. Ready for new sheet upload.';
    notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: #fff; padding: 12px 16px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; max-width: 400px; font-size: 14px;';
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
  };

  // Always show sidebar view - file upload happens within MenuItemsSection
  return (
    <div className="flex min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      <Sidebar 
        currentSection={currentSection} 
        onSectionChange={setCurrentSection}
        onResetImport={() => setShowResetModal(true)}
      />
      
      {/* Reset Confirmation Modal */}
      <ResetConfirmModal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={handleResetImport}
      />
      
      <div className="flex-1 ml-64 p-8">
        {currentSection === 'menu-items' && (
          <MenuItemsSection 
            items={normalizedItems} 
            defaults={defaults} 
            apiConfig={apiConfig}
            onFileUploaded={handleFileUploaded}
            isProcessing={isProcessing}
            setIsProcessing={setIsProcessing}
            onRefresh={() => handleRefreshSection('menu-items')}
            canRefresh={!!sheetData}
          />
        )}
        
        {currentSection === 'categories' && normalizedItems && (
          <CategoriesSection 
            items={normalizedItems} 
            apiConfig={apiConfig}
            onRefresh={() => handleRefreshSection('categories')}
            canRefresh={!!sheetData}
          />
        )}
        
        {currentSection === 'modifiers-enterprise' && (
          <ModifiersSection 
            apiConfig={apiConfig} 
            items={normalizedItems} 
            mode="enterprise"
            onRefresh={() => handleRefreshSection('modifiers-enterprise')}
            canRefresh={!!sheetData}
          />
        )}
        
        {currentSection === 'modifiers-location' && (
          <ModifiersSection 
            apiConfig={apiConfig} 
            items={normalizedItems} 
            mode="location"
            onRefresh={() => handleRefreshSection('modifiers-location')}
            canRefresh={!!sheetData}
          />
        )}
        
        {currentSection === 'upload' && normalizedItems && (
          <>
            <APIConfig onConfigChange={setApiConfig} />
            <div className="mt-6">
              <UploadSection
                items={normalizedItems}
                defaults={defaults}
                menuItemsCount={normalizedItems.length}
                categoriesCount={generateAllCategoryJSON(normalizedItems).length}
                apiConfig={apiConfig}
                onRefresh={() => handleRefreshSection('upload')}
                canRefresh={!!sheetData}
              />
            </div>
          </>
        )}
        
        {!currentSection && (
          <div className="text-center text-gray-500">
            <p>Select a section from the sidebar</p>
          </div>
        )}
      </div>
    </div>
  );
}


export default App;
