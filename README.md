# Menu Import Tool

A React-based web tool for ingesting CSV or Excel menu files in arbitrary formats and transforming them into a strict JSON payload required by the catalog API.

## Documentation Pack (for team review)

- Low Level Design: `docs/LLD.md`
- Technical Documentation: `docs/TECHNICAL_DOCUMENTATION.md`
- User Guide: `docs/USER_GUIDE.md`

## Features

### ✅ Implemented (Phase 1)

- **File Upload Module**: Accepts CSV, XLS, and XLSX files with drag-and-drop support
- **File Preview Module**: Shows detected sheets, allows sheet selection, and previews raw rows (first 20)
- **Schema Inference Engine**: Automatically infers column meanings using heuristics and pattern matching
  - Detects: Item Name, Price, Category, Description, Modifier Groups, Modifiers, Selection Rules
  - Provides confidence scores for each inference
  - Explains reasoning for each mapping

### 🚧 Coming Next (Phase 2)

- **Mapping UI**: Allow users to override inferred mappings, merge columns, set defaults
- **Normalization Engine**: Convert raw rows to canonical intermediate model
- **JSON Generator**: Transform to strict API contract format
- **Validation Engine**: Detect errors and highlight issues
- **Export & API Integration**: Export JSON and optionally call catalog API

## Tech Stack

- **React 18** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **papaparse** for CSV parsing
- **xlsx** for Excel parsing
- **lucide-react** for icons

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
 ├─ components/          # React components
 │   ├─ FileUpload.tsx   # File upload with drag-and-drop
 │   ├─ FilePreview.tsx  # Sheet selection and data preview
 │   └─ SchemaInference.tsx # Inferred column mappings display
 ├─ parsers/            # File parsing utilities
 │   ├─ csvParser.ts     # CSV parsing with papaparse
 │   └─ excelParser.ts   # Excel parsing with xlsx
 ├─ inference/          # Schema inference engine
 │   └─ schemaInference.ts # Heuristic-based column detection
 ├─ types/              # TypeScript type definitions
 │   └─ index.ts        # All type definitions
 ├─ App.tsx             # Main app component
 ├─ main.tsx            # Entry point
 └─ index.css           # Global styles
```

## How It Works

### 1. File Upload
- User uploads a CSV or Excel file
- File is parsed and sheets are detected
- Raw data is extracted with headers

### 2. Preview
- User can select which sheet to process (if multiple)
- First 20 rows are displayed in a table
- User confirms and continues

### 3. Schema Inference
- System analyzes column names using pattern matching
- Heuristics detect common field types:
  - Item names: "Item", "Menu Item", "Product Name"
  - Prices: "Price", "Cost", "$"
  - Categories: "Category", "Type", "Section"
  - Modifiers: "Modifier", "Option", "Add-on"
  - Rules: "Required", "Min", "Max"
- Confidence scores are calculated (0-1)
- User can review all inferences before proceeding

## Schema Inference Patterns

The inference engine recognizes these column aliases:

| Canonical Field | Example Aliases |
|----------------|-----------------|
| `itemName` | Item, Menu Item, Product Name, Dish |
| `itemPrice` | Price, Cost, Amount, $ |
| `itemCategory` | Category, Type, Section, Group |
| `itemDescription` | Description, Desc, Details, Notes |
| `modifierGroupName` | Modifier Group, Option Group, Choice Group |
| `modifierName` | Modifier, Option, Add-on, Extra, Topping |
| `modifierPrice` | Modifier Price, Option Price, Add-on Price |
| `modifierRequired` | Required, Mandatory, Must |
| `minSelection` | Min, Minimum, Min Selection |
| `maxSelection` | Max, Maximum, Max Selection |

## API Contract

The tool will eventually output JSON matching this strict contract:

```json
{
  "name": "Item Name",
  "description": "",
  "color": "#ffffff",
  "price": "1.00",
  "currency": "USD",
  "measurementType": "unit",
  "modifierTypes": [],
  "availabilitySettings": ["POS", "MA", "Kiosk", "HandHeld", "WOO", "3RD_PARTY"],
  "performedBy": "<USER_ID>"
}
```

## Edge Cases Handled

- Modifiers written as: "Cheese (+1.00)"
- Required rules written as text: "Choose any 2"
- Same modifier used in multiple items
- Items with no modifiers
- Category hierarchy: "Food > Burgers > Veg"
- Empty columns and missing values
- Multiple sheets in Excel files

## Development Notes

- All transformations are deterministic and inspectable
- Inference reasoning is always displayed
- Code is production-grade with TypeScript strict mode
- Clean, commented code following best practices

## License

Internal tool for Restaurant Management Software startup.




