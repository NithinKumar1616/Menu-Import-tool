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
import { ParsedFile, SchemaMapping, ImportTemplate, MenuItem } from './types';
import { saveState, loadState } from './utils/persistence';
import { generateAllCategoryJSON } from './api/categoryGenerator';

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
  
  // UI state
  const [currentSection, setCurrentSection] = useState<Section>('menu-items');
  const [apiConfig, setApiConfig] = useState<any>(savedState?.apiConfig || null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Save state
  useEffect(() => {
    saveState({
      normalizedItems,
      defaults,
      apiConfig,
    });
  }, [normalizedItems, defaults, apiConfig]);

  // Handler for file upload and automatic processing
  const handleFileUploaded = async (items: MenuItem[], defs: ImportTemplate['defaults']) => {
    setNormalizedItems(items);
    setDefaults(defs);
    setCurrentSection('menu-items');
  };

  // Always show sidebar view - file upload happens within MenuItemsSection
  return (
    <div className="flex min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      <Sidebar currentSection={currentSection} onSectionChange={setCurrentSection} />
      
      <div className="flex-1 ml-64 p-8">
        {currentSection === 'menu-items' && (
          <MenuItemsSection 
            items={normalizedItems} 
            defaults={defaults} 
            apiConfig={apiConfig}
            onFileUploaded={handleFileUploaded}
            isProcessing={isProcessing}
            setIsProcessing={setIsProcessing}
          />
        )}
        
        {currentSection === 'categories' && normalizedItems && (
          <CategoriesSection items={normalizedItems} apiConfig={apiConfig} />
        )}
        
        {currentSection === 'modifier-groups' && (
          <ModifierGroupsSection apiConfig={apiConfig} />
        )}
        
        {currentSection === 'modifiers' && (
          <ModifiersSection apiConfig={apiConfig} />
        )}
        
        {currentSection === 'upload' && normalizedItems && (
          <>
            <APIConfig onConfigChange={setApiConfig} />
            <div className="mt-6">
              <UploadSection
                menuItemsCount={normalizedItems.length}
                categoriesCount={generateAllCategoryJSON(normalizedItems).length}
                apiConfig={apiConfig}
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
