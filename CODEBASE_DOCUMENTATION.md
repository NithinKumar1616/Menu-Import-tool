# Menu Import Tool - Complete Codebase Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture & Tech Stack](#architecture--tech-stack)
3. [File Structure](#file-structure)
4. [Core Data Types](#core-data-types)
5. [File Parsing Layer](#file-parsing-layer)
6. [Schema Inference Engine](#schema-inference-engine)
7. [Normalization Engine](#normalization-engine)
8. [Validation Engine](#validation-engine)
9. [API Generation Layer](#api-generation-layer)
10. [UI Components](#ui-components)
11. [State Management & Persistence](#state-management--persistence)
12. [Data Flow](#data-flow)
13. [Key Algorithms & Logic](#key-algorithms--logic)

---

## Project Overview

**Menu Import Tool** is a React-based web application that transforms arbitrary CSV/Excel menu files into a strict JSON format required by a Restaurant Management System (RMS) catalog API. The tool automates the entire pipeline from file upload to API-ready JSON generation.

### Core Purpose
- Accept CSV/XLS/XLSX files with menu data in any format
- Automatically infer column meanings using pattern matching
- Normalize data into a canonical intermediate model
- Validate data for errors and warnings
- Generate API-compliant JSON payloads
- Upload directly to the RMS catalog API

### Key Features
- **Automatic Schema Inference**: Uses heuristics to detect column types
- **Smart Normalization**: Handles various data formats (prices, modifiers, categories)
- **Comprehensive Validation**: Detects errors and warnings before upload
- **API Integration**: Direct upload to catalog API with proper headers
- **State Persistence**: Saves progress in localStorage
- **Export Options**: JSON download, Postman collection, standalone HTML uploader

---

## Architecture & Tech Stack

### Technology Stack
- **Frontend Framework**: React 18 with TypeScript
- **Build Tool**: Vite 5.0.8
- **Styling**: Tailwind CSS 3.3.6
- **CSV Parsing**: papaparse 5.4.1
- **Excel Parsing**: xlsx 0.18.5
- **Icons**: lucide-react 0.294.0
- **Language**: TypeScript (strict mode)

### Architecture Pattern
The application follows a **layered architecture**:

```
┌─────────────────────────────────────┐
│         UI Layer (React)            │
│  (Components, User Interactions)   │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│      Business Logic Layer            │
│  (Inference, Normalization,          │
│   Validation, API Generation)        │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│      Data Layer                      │
│  (Parsers, Types, Persistence)       │
└─────────────────────────────────────┘
```

---

## File Structure

```
Menu_Import_Tool/
├── src/
│   ├── api/                    # API payload generation
│   │   ├── categoryGenerator.ts    # Category JSON generation
│   │   └── jsonGenerator.ts        # Menu item JSON generation
│   ├── components/             # React UI components
│   │   ├── APIConfig.tsx           # API configuration form
│   │   ├── CategoriesSection.tsx   # Category management UI
│   │   ├── ErrorBoundary.tsx       # Error handling component
│   │   ├── FilePreview.tsx          # File preview table
│   │   ├── FileUpload.tsx           # File upload with drag-drop
│   │   ├── MappingUI.tsx            # Column mapping interface
│   │   ├── MenuItemsSection.tsx     # Main menu items UI
│   │   ├── ModifierGroupsSection.tsx # Modifier groups UI
│   │   ├── ModifiersSection.tsx     # Modifiers UI
│   │   ├── Normalization.tsx        # Normalization preview
│   │   ├── SchemaInference.tsx      # Inference results display
│   │   ├── Sidebar.tsx              # Navigation sidebar
│   │   ├── UploadSection.tsx        # Upload summary
│   │   └── Validation.tsx           # Validation results
│   ├── inference/              # Schema inference engine
│   │   └── schemaInference.ts      # Pattern matching logic
│   ├── normalizers/            # Data normalization
│   │   └── normalizationEngine.ts  # Row-to-MenuItem conversion
│   ├── parsers/                # File parsing
│   │   ├── csvParser.ts            # CSV parsing with papaparse
│   │   └── excelParser.ts          # Excel parsing with xlsx
│   ├── types/                  # TypeScript type definitions
│   │   └── index.ts               # All type definitions
│   ├── utils/                  # Utility functions
│   │   ├── persistence.ts         # localStorage state management
│   │   ├── postmanExport.ts        # Postman collection generator
│   │   └── standaloneUploader.ts   # Standalone HTML generator
│   ├── validators/             # Data validation
│   │   └── validationEngine.ts    # Validation rules
│   ├── App.tsx                 # Main app component
│   ├── main.tsx                # Application entry point
│   └── index.css               # Global styles
├── index.html                  # HTML template
├── package.json                # Dependencies
├── vite.config.ts              # Vite configuration
└── tsconfig.json               # TypeScript configuration
```

---

## Core Data Types

### Location: `src/types/index.ts`

The type system defines the complete data model from raw file data to API payloads.

#### Raw Data Types

```typescript
// Raw row from parsed file
interface RawRow {
  [columnName: string]: string | number | null | undefined;
}

// Parsed file structure
interface ParsedFile {
  fileName: string;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheets: SheetData[];
  selectedSheetIndex: number;
}

interface SheetData {
  name: string;
  rows: RawRow[];
  headers: string[];
}
```

#### Canonical Intermediate Model

```typescript
// Normalized menu item (intermediate format)
interface MenuItem {
  name: string;
  description?: string;
  price: number;
  category?: string;
  modifierGroups: ModifierGroup[];
  sourceRowIds: number[];        // Traceability
  warnings: string[];            // Non-blocking issues
  errors: string[];              // Blocking issues
  inferenceMetadata?: {
    confidence: number;
    reasoning: string;
  };
}

interface ModifierGroup {
  name: string;
  required: boolean;
  min: number;                  // Minimum selections
  max: number;                  // Maximum selections
  modifiers: Modifier[];
}

interface Modifier {
  name: string;
  price: number;
}
```

#### Schema Inference Types

```typescript
// Canonical field types that columns can map to
type CanonicalField =
  | 'itemName'
  | 'itemPrice'
  | 'itemCategory'
  | 'itemDescription'
  | 'modifierGroupName'
  | 'modifierName'
  | 'modifierPrice'
  | 'modifierRequired'
  | 'minSelection'
  | 'maxSelection'
  | 'ignore';

// Inference result for a column
interface ColumnInference {
  columnName: string;
  inferredField: CanonicalField;
  confidence: number;           // 0-1 score
  reasoning: string;             // Explanation
}

// User-editable mapping
interface SchemaMapping {
  [columnName: string]: {
    canonicalField: CanonicalField;
    confidence: number;
    reasoning: string;
    userOverride?: boolean;      // User manually changed
  };
}
```

#### API Contract Types

```typescript
// Final API payload format
interface CatalogAPIItem {
  name: string;
  description: string;
  color: string;
  price: string;                // String with 2 decimals
  class: string;                 // Category
  currency: string;
  measurementType: string;
  points: number | null;
  enableInternalOrder: boolean;
  isTaxFree: boolean;
  batchOrderCookingStations: Array<{_id: string; refId: string}>;
  isHiddenForMobileApp: boolean;
  taxOverrides: any[];
  aliasNames: {
    kdsName: string;
    posName: string;
    shortName: string;
    onlineName: string;
  };
  taxSetting: {
    value: boolean;
    forAllOrders: boolean;
    deliveryAndTakeout: boolean;
  };
  availabilitySettings: string[];
  taxFreeByOrderType: any[];
  priceInfo: any | null;
  modifierTypes: CatalogModifierType[];
  images: {squaredImage: null; originalImage: null; largeImage: null};
  ingredients: any[];
  performedBy: string;
}

interface CatalogModifierType {
  name: string;
  required: boolean;
  min: number;
  max: number;
  modifiers: CatalogModifier[];
}

interface CatalogModifier {
  name: string;
  price: string;                 // String with 2 decimals
}
```

---

## File Parsing Layer

### CSV Parser (`src/parsers/csvParser.ts`)

**Purpose**: Parse CSV files using papaparse library.

**Key Function**:
```typescript
function parseCSV(file: File): Promise<ParseResult>
```

**Process**:
1. Uses `Papa.parse()` with header row detection
2. Trims all headers and values
3. Auto-converts numeric strings to numbers
4. Skips empty lines
5. Returns structured data with headers array and rows array

**Features**:
- Header row automatically detected
- Empty values converted to `null`
- Numeric values auto-parsed
- Error handling with Promise rejection

### Excel Parser (`src/parsers/excelParser.ts`)

**Purpose**: Parse XLS/XLSX files using xlsx library.

**Key Function**:
```typescript
function parseExcel(file: File): Promise<ExcelSheet[]>
```

**Process**:
1. Reads file as ArrayBuffer using FileReader
2. Uses `XLSX.read()` to parse workbook
3. Iterates through all sheets
4. Converts each sheet to JSON with headers
5. Filters empty rows
6. Auto-detects numbers vs strings

**Features**:
- Supports multiple sheets
- Handles both XLS and XLSX formats
- Preserves sheet names
- Returns array of sheet data objects

**Data Transformation**:
- First row becomes headers
- Subsequent rows become data objects
- Empty cells become `null`
- Numeric strings converted to numbers

---

## Schema Inference Engine

### Location: `src/inference/schemaInference.ts`

**Purpose**: Automatically detect what each column represents using pattern matching and heuristics.

### Pattern Matching System

The engine uses **regular expressions** to match column names against known patterns:

#### Pattern Categories

1. **Item Name Patterns**:
   - `/^(item|menu\s*item|product|name|title|dish|food\s*item)$/i`
   - Matches: "Item", "Menu Item", "Product Name", etc.

2. **Price Patterns**:
   - `/^(price|cost|amount|rate|value)$/i`
   - Matches: "Price", "Cost", "$", etc.

3. **Category Patterns** (extensive):
   - `/^(category|categories|cat|categ)$/i`
   - `/^(type|types|item\s*type)$/i`
   - `/^(section|sections|menu\s*section)$/i`
   - And 7 more variations...

4. **Modifier Patterns**:
   - Modifier Group: `/^(modifier\s*group|option\s*group)$/i`
   - Modifier Name: `/^(modifier|option|addon|extra|choice|topping)$/i`
   - Modifier Price: `/^(modifier\s*price|option\s*price)$/i`

5. **Selection Rule Patterns**:
   - Required: `/^(required|mandatory|must)$/i`
   - Min: `/^(min|minimum|min\s*selection)$/i`
   - Max: `/^(max|maximum|max\s*selection)$/i`

### Confidence Calculation

```typescript
function calculateConfidence(
  columnName: string,
  patterns: RegExp[]
): { confidence: number; matchedPattern: string }
```

**Confidence Levels**:
- **0.95**: Exact match (e.g., "Price" matches `/^price$/i`)
- **0.85**: Pattern match (e.g., "Item Price" matches pattern)
- **0.65**: Partial match (contains pattern keywords)
- **0**: No match

### Data Analysis Enhancement

The engine also analyzes **column data** to boost confidence:

```typescript
function analyzeColumnData(
  columnName: string,
  rows: RawRow[],
  headers: string[]
): { confidenceBoost: number; additionalReasoning: string }
```

**Analysis Checks**:
1. **Price-like values**: All numeric, may have $ symbol
   - Boost: +0.1 if column name hints at price
2. **Boolean-like values**: "yes/no", "true/false", "1/0"
   - Boost: +0.1 if column name hints at required/optional
3. **Category-like values**: Textual, repeated values, low uniqueness ratio
   - Boost: +0.15 if uniqueness < 80% and column name hints at category

### Main Inference Function

```typescript
export function inferSchema(
  headers: string[],
  rows: RawRow[]
): ColumnInference[]
```

**Process**:
1. For each header, run `inferFieldFromName()` to get base inference
2. Run `analyzeColumnData()` to get data-based boost
3. Combine confidence scores (capped at 1.0)
4. Generate reasoning string
5. Sort by confidence (highest first)
6. Return array of inferences

**Output**: Array of `ColumnInference` objects, one per column, sorted by confidence.

---

## Normalization Engine

### Location: `src/normalizers/normalizationEngine.ts`

**Purpose**: Convert raw file rows into canonical `MenuItem` objects.

### Key Helper Functions

#### 1. Price Extraction
```typescript
function extractPrice(value: string | number | null | undefined): number
```

**Handles**:
- Direct numbers: `10.50` → `10.50`
- Currency strings: `"$5.99"` → `5.99`
- Embedded prices: `"Cheese (+1.00)"` → `1.00`
- Uses regex: `/[+\-]?\$?\s*(\d+\.?\d*)/`

#### 2. Selection Rules Extraction
```typescript
function extractSelectionRules(value: string | number | null | undefined): { min: number; max: number }
```

**Patterns Handled**:
- `"Choose any 2"` → `{min: 0, max: 2}`
- `"Min 1, Max 3"` → `{min: 1, max: 3}`
- `"Required"` → `{min: 1, max: 999}`
- `"Optional"` → `{min: 0, max: 999}`
- Numbers: `5` → `{min: 5, max: 5}`

#### 3. Category Parsing
```typescript
function parseCategory(value: string | null | undefined): string
```

**Handles**:
- Hierarchy: `"Food > Burgers > Veg"` → `"Veg"` (takes last part)
- Simple: `"Burgers"` → `"Burgers"`

#### 4. Required Check
```typescript
function isRequired(value: string | number | null | undefined): boolean
```

**Matches**: `"yes"`, `"true"`, `"1"`, `"required"`, `"mandatory"`

### Main Normalization Process

#### Step 1: Group Rows by Item
```typescript
function groupRowsByItem(rows: RawRow[], mapping: SchemaMapping): Map<string, RawRow[]>
```

**Logic**:
- Finds column mapped to `itemName`
- Groups rows with same item name together
- If no item name field, treats each row as separate item

**Result**: Map where key = item name, value = array of rows for that item

#### Step 2: Extract Modifiers
```typescript
function extractModifiers(rows: RawRow[], mapping: SchemaMapping): ModifierGroup[]
```

**Process**:
1. Finds columns for: modifierGroupName, modifierName, modifierPrice, required, min, max
2. Iterates through rows
3. For each row with modifier data:
   - Gets or creates modifier group
   - Extracts modifier name and price
   - Applies selection rules (min/max/required)
   - Deduplicates modifiers within group

**Edge Cases**:
- Price embedded in modifier name: `"Cheese (+1.00)"` → extracts `1.00`
- Missing modifier price → defaults to `0`
- Duplicate modifiers → only first kept

#### Step 3: Normalize Item
```typescript
function normalizeItem(
  itemName: string,
  itemRows: RawRow[],
  originalRowIndices: number[],
  mapping: SchemaMapping,
  options: NormalizationOptions
): MenuItem
```

**Process**:
1. Uses first row for primary item data
2. Extracts: name, price, category, description
3. Calls `extractModifiers()` on all rows
4. Builds `MenuItem` object with:
   - Basic fields
   - Modifier groups
   - Source row IDs (traceability)
   - Empty warnings/errors arrays (filled by validation)

#### Step 4: Main Normalization
```typescript
export function normalizeData(
  rows: RawRow[],
  mapping: SchemaMapping,
  options: NormalizationOptions
): MenuItem[]
```

**Process**:
1. Groups rows by item
2. Normalizes each item
3. Returns array of `MenuItem` objects

---

## Validation Engine

### Location: `src/validators/validationEngine.ts`

**Purpose**: Detect errors and warnings in normalized menu items before API upload.

### Validation Rules

#### Item-Level Validations

**Errors** (block upload):
- Missing item name
- Negative price

**Warnings** (don't block upload):
- Item name < 3 characters
- Price is 0 or missing
- No modifier groups

#### Modifier Group Validations

**Errors**:
- Missing group name
- Required group with min = 0
- Min > Max
- Group with no modifiers

**Warnings**:
- Required group with min < 1
- Max > 100 (might be unintentional)
- Duplicate modifier names in same group

#### Modifier Validations

**Errors**:
- Missing modifier name

**Warnings**:
- Negative modifier price
- Modifier price > 1000 (might be data error)

### Validation Function

```typescript
export function validateMenuItems(items: MenuItem[]): ValidationResult
```

**Process**:
1. Iterates through all items
2. Calls `validateItem()` for each
3. Collects all errors and warnings
4. Tracks which items have issues
5. Returns summary statistics

**Output**:
```typescript
interface ValidationResult {
  errors: ValidationError[];
  warnings: ValidationError[];
  isValid: boolean;              // true if no errors
  summary: {
    totalErrors: number;
    totalWarnings: number;
    itemsWithErrors: number;
    itemsWithWarnings: number;
  };
}
```

**Error Attachment**: Validation results are attached to `MenuItem` objects:
- `item.errors`: Array of error messages
- `item.warnings`: Array of warning messages

---

## API Generation Layer

### JSON Generator (`src/api/jsonGenerator.ts`)

**Purpose**: Transform `MenuItem` objects into `CatalogAPIItem` API payloads.

#### Main Function
```typescript
export function generateCatalogJSON(
  item: MenuItem,
  defaults: {
    currency: string;
    measurementType: string;
    availabilitySettings: string[];
    color: string;
    performedBy: string;
  }
): CatalogAPIItem
```

**Transformation Process**:

1. **Modifier Groups → Modifier Types**:
   ```typescript
   const modifierTypes: CatalogModifierType[] = item.modifierGroups.map((group) => {
     const modifiers: CatalogModifier[] = group.modifiers.map((mod) => ({
       name: mod.name || '',
       price: mod.price.toFixed(2),  // Convert to string with 2 decimals
     }));
     return {
       name: group.name || '',
       required: Boolean(group.required),
       min: group.min,
       max: group.max === 999 ? 999 : group.max,
       modifiers: modifiers.length > 0 ? modifiers : [],
     };
   });
   ```

2. **Build API Payload**:
   - Maps `item.name` → `name`
   - Maps `item.description` → `description`
   - Maps `item.price` → `price` (as string with 2 decimals)
   - Maps `item.category` → `class`
   - Applies defaults for: currency, measurementType, availabilitySettings, color
   - Sets all required API fields (many with default values)
   - Converts modifier groups to modifier types

3. **Required Fields** (all must be present):
   - `name`, `description`, `color`, `price`, `class`, `currency`
   - `measurementType`, `modifierTypes`, `availabilitySettings`
   - `performedBy`, `aliasNames`, `taxSetting`, etc.

#### Batch Generation
```typescript
export function generateAllCatalogJSON(
  items: MenuItem[],
  defaults: {...}
): CatalogAPIItem[]
```

Maps all items through `generateCatalogJSON()`.

#### Export Functions
- `formatJSONForDisplay()`: Pretty-prints JSON
- `downloadJSONFile()`: Creates downloadable JSON file

### Category Generator (`src/api/categoryGenerator.ts`)

**Purpose**: Generate category API payloads from menu items.

#### Functions

1. **Extract Unique Categories**:
   ```typescript
   export function extractUniqueCategories(items: MenuItem[]): string[]
   ```
   - Iterates through items
   - Collects unique category names
   - Returns sorted array

2. **Generate Category JSON**:
   ```typescript
   export function generateCategoryJSON(categoryName: string): CategoryAPIItem
   ```
   Returns: `{ name: string }`

3. **Batch Generation**:
   ```typescript
   export function generateAllCategoryJSON(items: MenuItem[]): CategoryAPIItem[]
   ```

---

## UI Components

### Main App Component (`src/App.tsx`)

**Purpose**: Root component that orchestrates the entire application.

**State Management**:
- `normalizedItems`: Array of normalized menu items
- `defaults`: Default values (currency, measurementType, etc.)
- `currentSection`: Active sidebar section
- `apiConfig`: API configuration
- `isProcessing`: Loading state

**Features**:
- Sidebar navigation
- Section-based rendering
- State persistence (auto-saves to localStorage)
- File upload handler that triggers full pipeline

**Sections**:
1. **Menu Items**: Main section with file upload and item list
2. **Categories**: Category management and upload
3. **Modifier Groups**: (Placeholder)
4. **Modifiers**: (Placeholder)
5. **Upload**: API configuration and upload summary

### Sidebar (`src/components/Sidebar.tsx`)

**Purpose**: Navigation menu with 5 sections.

**Features**:
- Fixed left sidebar
- Gradient styling
- Active section highlighting
- Icons from lucide-react

### Menu Items Section (`src/components/MenuItemsSection.tsx`)

**Purpose**: Main UI for menu item management and upload.

**Key Features**:

1. **File Upload**:
   - Hidden file input
   - Button triggers file selection
   - Automatically processes file through full pipeline:
     - Parse file
     - Run inference
     - Normalize data
     - Validate
     - Show results

2. **Item List Display**:
   - Shows all normalized items
   - Displays: name, price, category, modifier count
   - Shows error/warning indicators
   - Expandable JSON preview

3. **Upload Functionality**:
   - Individual item upload button
   - Checks for errors (blocks upload if errors exist)
   - Shows upload status (pending/success/error)
   - Builds proper API headers
   - Handles API responses

4. **Export Options**:
   - Copy all JSON to clipboard
   - Download JSON file

**Upload Process** (`handleUploadItem`):
1. Validates API config exists
2. Checks item has no errors
3. Builds headers matching cURL format:
   ```typescript
   const headers = {
     'accept': 'application/json, text/plain, */*',
     'content-type': 'application/json',
     'restaurantrefid': apiConfig.restaurantRefId,
     'authorization': `Bearer ${apiConfig.apiKey}`,
     // ... more headers
   };
   ```
4. POSTs to API endpoint
5. Updates upload status

### File Upload Component (`src/components/FileUpload.tsx`)

**Purpose**: Drag-and-drop file upload interface.

**Features**:
- Drag-and-drop zone
- Click to browse
- Visual feedback (dragging state)
- File type validation (CSV, XLS, XLSX)
- Processing spinner
- Error display

**Process**:
1. User drops/selects file
2. Validates file extension
3. Calls appropriate parser (CSV or Excel)
4. Calls `onFileParsed` callback with `ParsedFile` object

### File Preview Component (`src/components/FilePreview.tsx`)

**Purpose**: Display parsed file data for user review.

**Features**:
- File metadata display (name, type, sheet count)
- Sheet selection (if multiple sheets)
- Data table preview (first 20 rows)
- Continue button

**Process**:
1. Receives `ParsedFile` object
2. Shows sheet selection UI (if multiple sheets)
3. Displays preview table
4. User selects sheet and clicks continue

### Mapping UI Component (`src/components/MappingUI.tsx`)

**Purpose**: Allow users to override inferred column mappings.

**Features**:
1. **Column Mapping Display**:
   - Shows all columns with inferred field
   - Dropdown to change mapping
   - Shows confidence and reasoning
   - Highlights user overrides

2. **Column Merging**:
   - UI to merge multiple columns into one
   - Visual representation of merges

3. **Default Values**:
   - Currency selector
   - Measurement type selector
   - Color picker
   - Availability settings checkboxes

4. **Template Saving**:
   - Save mapping as reusable template
   - Stored in localStorage

### Categories Section (`src/components/CategoriesSection.tsx`)

**Purpose**: Manage and upload categories.

**Features**:
1. **Category Extraction**:
   - Automatically extracts from menu items
   - Shows count of extracted vs manual

2. **Manual Category Addition**:
   - Input field to add new categories
   - Deduplication (case-insensitive)

3. **Category List**:
   - Shows all categories (extracted + manual)
   - Upload button per category
   - Upload all button
   - Status indicators (success/error/pending)

4. **Export Options**:
   - Copy to clipboard
   - Download JSON

**Upload Process**:
- Uses category endpoint: `/catalog/api/v1/client/location/groups/category`
- POSTs `{ name: string }` payload
- Same headers as item upload

### API Config Component (`src/components/APIConfig.tsx`)

**Purpose**: Configuration form for API settings.

**Fields**:
- API Endpoint (required)
- Restaurant Ref ID (required)
- Location ID (optional)
- Account ID (optional)
- Authorization Token (required)
- Performed By / User ID (required)

**Features**:
- Pre-filled with default values
- Saves to localStorage
- Validates required fields
- Updates parent component on change

### Error Boundary (`src/components/ErrorBoundary.tsx`)

**Purpose**: Catch React errors and display friendly error page.

**Implementation**:
- React class component
- `getDerivedStateFromError()` to catch errors
- `componentDidCatch()` to log errors
- Renders error UI with stack trace
- Reload button

---

## State Management & Persistence

### Persistence Utility (`src/utils/persistence.ts`)

**Purpose**: Save and restore application state from localStorage.

**Storage Keys**:
- `menuImport_currentStep`
- `menuImport_parsedFile`
- `menuImport_schemaMapping`
- `menuImport_defaults`
- `menuImport_normalizedItems`
- `menuImport_apiConfig`

**Functions**:

1. **Save State**:
   ```typescript
   export function saveState(state: {...})
   ```
   - Saves each piece of state to localStorage
   - Handles errors gracefully

2. **Load State**:
   ```typescript
   export function loadState(): {...}
   ```
   - Loads all state from localStorage
   - Returns null for missing items
   - Handles parse errors

3. **Clear State**:
   ```typescript
   export function clearState()
   ```
   - Removes all stored state

**Usage in App.tsx**:
- Loads state on mount
- Auto-saves on state changes (useEffect)

---

## Data Flow

### Complete Pipeline

```
1. FILE UPLOAD
   └─> User selects/drops CSV/Excel file
       └─> FileUpload component

2. FILE PARSING
   └─> csvParser.ts OR excelParser.ts
       └─> Returns: { headers: string[], rows: RawRow[] }

3. SCHEMA INFERENCE
   └─> schemaInference.ts
       └─> Analyzes headers + sample data
       └─> Returns: ColumnInference[]

4. SCHEMA MAPPING
   └─> Inferences converted to SchemaMapping
       └─> User can override in MappingUI (optional)

5. NORMALIZATION
   └─> normalizationEngine.ts
       └─> Groups rows by item
       └─> Extracts modifiers
       └─> Returns: MenuItem[]

6. VALIDATION
   └─> validationEngine.ts
       └─> Checks for errors/warnings
       └─> Attaches to MenuItem objects

7. API GENERATION
   └─> jsonGenerator.ts
       └─> Converts MenuItem[] → CatalogAPIItem[]
       └─> Ready for API upload

8. API UPLOAD
   └─> MenuItemsSection component
       └─> POSTs to catalog API
       └─> Shows success/error status
```

### State Flow in App.tsx

```
Initial Load:
  └─> loadState() from localStorage
      └─> Sets normalizedItems, defaults, apiConfig

File Upload:
  └─> handleFileUploaded(items, defaults)
      └─> setNormalizedItems(items)
      └─> setDefaults(defaults)
      └─> Auto-saves to localStorage (useEffect)

Section Navigation:
  └─> setCurrentSection(section)
      └─> Renders appropriate section component
```

---

## Key Algorithms & Logic

### 1. Schema Inference Algorithm

**Input**: Headers array, sample rows
**Output**: ColumnInference array

**Algorithm**:
```
FOR each header:
  1. Normalize header name (trim, lowercase)
  2. Test against pattern sets (itemName, price, category, etc.)
  3. Calculate base confidence (0.95, 0.85, 0.65, or 0)
  4. Analyze column data:
     - Check if values look like prices (numeric)
     - Check if values look like booleans
     - Check if values look like categories (textual, repeated)
  5. Apply confidence boost (+0.1 to +0.15)
  6. Cap confidence at 1.0
  7. Generate reasoning string
  8. Add to inferences array

SORT inferences by confidence (descending)
RETURN inferences
```

### 2. Normalization Algorithm

**Input**: Raw rows, SchemaMapping, defaults
**Output**: MenuItem array

**Algorithm**:
```
1. GROUP rows by item name:
   - Find column mapped to 'itemName'
   - Group rows with same item name
   - If no item name, treat each row as separate item

2. FOR each item group:
   a. Extract primary data from first row:
      - name, price, category, description
   
   b. Extract modifiers from all rows:
      - Find modifier-related columns
      - Group modifiers by modifier group name
      - Extract modifier name and price
      - Apply selection rules (min/max/required)
      - Deduplicate modifiers
   
   c. Build MenuItem object:
      - Basic fields
      - Modifier groups array
      - Source row IDs (for traceability)
      - Empty warnings/errors arrays

3. RETURN MenuItem array
```

### 3. Price Extraction Algorithm

**Input**: Value (string | number | null)
**Output**: number

**Algorithm**:
```
IF value is number:
  RETURN value

IF value is null/undefined:
  RETURN 0

Convert to string and trim

TRY regex match: /[+\-]?\$?\s*(\d+\.?\d*)/
  IF match found:
    RETURN parseFloat(match[1]) || 0

TRY direct parseFloat:
  IF not NaN:
    RETURN parsed number

RETURN 0
```

### 4. Selection Rules Extraction Algorithm

**Input**: Value (string | number | null)
**Output**: { min: number, max: number }

**Algorithm**:
```
IF value is number:
  RETURN { min: value, max: value }

IF value is null/undefined:
  RETURN { min: 0, max: 999 }

Convert to lowercase string

IF matches "choose any X" or "select X":
  RETURN { min: 0, max: X }

IF matches "min X" or "max X":
  Extract min and max separately
  RETURN { min: extracted_min || 0, max: extracted_max || 999 }

IF contains "required" or "mandatory":
  RETURN { min: 1, max: 999 }

IF contains "optional":
  RETURN { min: 0, max: 999 }

RETURN { min: 0, max: 999 }
```

### 5. Validation Algorithm

**Input**: MenuItem array
**Output**: ValidationResult

**Algorithm**:
```
FOR each item:
  errors = []
  warnings = []
  
  // Item-level checks
  IF item.name is empty:
    errors.push("Menu item name is required")
  ELSE IF item.name.length < 3:
    warnings.push("Item name is very short")
  
  IF item.price === 0:
    warnings.push("Item price is missing or zero")
  ELSE IF item.price < 0:
    errors.push("Item price cannot be negative")
  
  // Modifier group checks
  FOR each modifier group:
    IF group.name is empty:
      errors.push("Modifier group name is required")
    
    IF group.required AND group.min === 0:
      errors.push("Required group must have min >= 1")
    
    IF group.min > group.max:
      errors.push("Min greater than max")
    
    IF group.max > 100:
      warnings.push("Very high max selection")
    
    IF group.modifiers.length === 0:
      errors.push("Group has no modifiers")
    
    // Modifier checks
    FOR each modifier:
      IF modifier.name is empty:
        errors.push("Modifier missing name")
      
      IF modifier.price < 0:
        warnings.push("Negative modifier price")
      
      IF modifier.price > 1000:
        warnings.push("Very high modifier price")
    
    // Duplicate check
    IF duplicate modifier names found:
      warnings.push("Duplicate modifier names")
  
  IF item.modifierGroups.length === 0:
    warnings.push("Item has no modifier groups")
  
  Attach errors/warnings to item object

Collect all errors and warnings
Calculate summary statistics
RETURN ValidationResult
```

---

## Configuration Files

### Vite Config (`vite.config.ts`)

```typescript
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,      // Auto-open browser
    host: true,       // Listen on all addresses
  },
})
```

**Localhost URL**: `http://localhost:5173`

### Package.json Scripts

- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run preview`: Preview production build
- `npm run lint`: Run ESLint

### TypeScript Config

- Strict mode enabled
- React JSX support
- ES2020 target
- Module resolution: bundler

---

## Edge Cases Handled

1. **Missing Data**:
   - Empty cells → `null`
   - Missing columns → defaults applied
   - Empty files → error message

2. **Price Formats**:
   - `"$5.99"` → `5.99`
   - `"Cheese (+1.00)"` → extracts `1.00`
   - `"10"` → `10`
   - `"10.5"` → `10.5`

3. **Category Hierarchies**:
   - `"Food > Burgers > Veg"` → `"Veg"` (takes last part)

4. **Modifier Deduplication**:
   - Same modifier name in same group → only first kept

5. **Selection Rules**:
   - `"Choose any 2"` → `{min: 0, max: 2}`
   - `"Required"` → `{min: 1, max: 999}`
   - `"Min 1, Max 3"` → `{min: 1, max: 3}`

6. **Multiple Sheets**:
   - User selects which sheet to process
   - Each sheet processed independently

7. **Validation Errors**:
   - Errors block upload
   - Warnings don't block upload
   - Both displayed to user

---

## API Integration Details

### Endpoints

1. **Menu Items**:
   - URL: `https://en.prod.novatabapi.com/catalog/api/v1/client/location/groups/{groupId}/item`
   - Method: POST
   - Headers: See `MenuItemsSection.tsx` line 187-202

2. **Categories**:
   - URL: `https://en.prod.novatabapi.com/catalog/api/v1/client/location/groups/category`
   - Method: POST
   - Headers: Same as items

### Required Headers

```typescript
{
  'accept': 'application/json, text/plain, */*',
  'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
  'content-type': 'application/json',
  'cache-control': 'no-store, no-cache, must-revalidate',
  'pragma': 'no-cache',
  'expires': '0',
  'restaurantrefid': string,        // Required
  'location-id': string,            // Optional
  'account-id': string,              // Optional
  'application-name': string,        // Optional
  'authorization': 'Bearer {token}', // Required
  'sec-fetch-dest': 'empty',
  'sec-fetch-mode': 'cors',
  'sec-fetch-site': 'cross-site',
}
```

### Request Body Format

See `CatalogAPIItem` type definition in `src/types/index.ts`.

---

## Utility Functions

### Postman Export (`src/utils/postmanExport.ts`)

**Purpose**: Generate Postman collection for API testing.

**Functions**:
- `generatePostmanRequest()`: Creates single request
- `generatePostmanCollection()`: Creates full collection
- `downloadPostmanCollection()`: Downloads as JSON

### Standalone Uploader (`src/utils/standaloneUploader.ts`)

**Purpose**: Generate self-contained HTML file for uploading items.

**Features**:
- Embeds all items as JSON
- Includes upload logic
- No CORS issues (runs as file://)
- Visual upload progress
- Batch and one-by-one upload modes

**Function**:
- `generateStandaloneUploaderHTML()`: Returns HTML string
- `downloadStandaloneUploader()`: Downloads HTML file

---

## Styling

### Tailwind CSS

The application uses Tailwind CSS for all styling:
- Utility classes throughout components
- Gradient backgrounds
- Responsive design
- Custom color schemes per section

### Global Styles (`src/index.css`)

- Tailwind directives
- System font stack
- Code font for monospace

---

## Error Handling

1. **File Parsing Errors**:
   - Caught in `FileUpload` component
   - Displayed to user
   - Prevents further processing

2. **React Errors**:
   - Caught by `ErrorBoundary`
   - Displays error page
   - Provides reload option

3. **API Errors**:
   - Caught in upload handlers
   - Displayed per item
   - Doesn't block other uploads

4. **Validation Errors**:
   - Attached to items
   - Block upload
   - Displayed in UI

---

## Performance Considerations

1. **File Size**:
   - Only first 20 rows shown in preview
   - Full file processed in background
   - No pagination (all items in memory)

2. **State Management**:
   - localStorage for persistence
   - React state for UI
   - No external state library

3. **Rendering**:
   - Conditional rendering per section
   - Memoization where needed (`useMemo` for JSON generation)

---

## Future Enhancements (Not Implemented)

Based on code comments and structure:
- Modifier Groups section (placeholder)
- Modifiers section (placeholder)
- Template loading from saved templates
- Batch upload with progress tracking
- Undo/redo functionality
- Data transformation preview

---

## Summary

This Menu Import Tool is a **complete end-to-end solution** for converting arbitrary menu data files into API-ready JSON payloads. It combines:

- **Intelligent inference** (pattern matching + data analysis)
- **Robust normalization** (handles various formats)
- **Comprehensive validation** (catches errors early)
- **User-friendly UI** (step-by-step workflow)
- **API integration** (direct upload capability)
- **Export options** (JSON, Postman, standalone HTML)

The codebase is **well-structured**, **type-safe** (TypeScript), and follows **React best practices**. All transformations are **deterministic** and **inspectable**, making debugging easy.

---

**End of Documentation**

