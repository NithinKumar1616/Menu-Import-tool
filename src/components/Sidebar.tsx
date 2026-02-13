/**
 * Sidebar Navigation Component
 * Simple navigation menu for different sections
 */
import { FileText, FolderTree, Tags, Settings, Upload, RotateCcw } from 'lucide-react';

export type Section = 'menu-items' | 'categories' | 'modifiers-enterprise' | 'modifiers-location' | 'upload';

interface SidebarProps {
  currentSection: Section;
  onSectionChange: (section: Section) => void;
  onResetImport?: () => void;
}

export function Sidebar({ currentSection, onSectionChange, onResetImport }: SidebarProps) {
  const menuItems = [
    {
      id: 'menu-items' as Section,
      label: 'Menu Items',
      icon: FileText,
      description: 'Create and manage menu items',
    },
    {
      id: 'categories' as Section,
      label: 'Categories',
      icon: FolderTree,
      description: 'Create menu categories',
    },
    {
      id: 'modifiers-enterprise' as Section,
      label: 'Modifiers (Enterprise)',
      icon: Settings,
      description: 'Create enterprise modifiers',
    },
    {
      id: 'modifiers-location' as Section,
      label: 'Modifiers (Location)',
      icon: Settings,
      description: 'Create location modifiers',
    },
    {
      id: 'upload' as Section,
      label: 'Upload to API',
      icon: Upload,
      description: 'Upload everything to your system',
    },
  ];

  return (
    <div className="w-64 bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 text-white h-screen fixed left-0 top-0 overflow-y-auto shadow-2xl border-r-4 border-purple-500">
      {/* Logo/Header */}
      <div className="p-6 border-b-2 border-purple-500/30 bg-gradient-to-r from-purple-600/20 to-pink-600/20 relative">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300 bg-clip-text text-transparent drop-shadow-lg">
              🍽️ Menu Import
            </h1>
            <p className="text-purple-200 text-xs mt-1 font-semibold">Restaurant Management Tool</p>
          </div>
          {onResetImport && (
            <button
              onClick={onResetImport}
              className="p-2 rounded-lg text-white/60 hover:text-white/90 hover:bg-white/10 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:ring-offset-2 focus:ring-offset-transparent"
              title="Reset Import"
              aria-label="Reset Import"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentSection === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => onSectionChange(item.id)}
              className={`w-full flex items-center gap-3 p-4 rounded-xl transition-all duration-300 ${
                isActive
                  ? 'bg-gradient-to-r from-yellow-400 via-pink-400 to-purple-400 text-white shadow-2xl transform scale-105 ring-4 ring-purple-300/50'
                  : 'text-purple-100 hover:bg-gradient-to-r hover:from-purple-700/50 hover:to-pink-700/50 hover:text-white hover:shadow-lg hover:transform hover:scale-102'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-white drop-shadow-lg' : 'text-purple-300'}`} />
              <div className="flex-1 text-left">
                <div className={`font-bold ${isActive ? 'text-white drop-shadow-md' : 'text-purple-100'}`}>
                  {item.label}
                </div>
                <div className={`text-xs mt-0.5 ${isActive ? 'text-white/90' : 'text-purple-300/80'}`}>
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t-2 border-purple-500/30 bg-gradient-to-r from-purple-900/80 to-pink-900/80">
        <p className="text-xs text-purple-200 text-center font-semibold">
          ✨ Step-by-step import tool
        </p>
      </div>
    </div>
  );
}

