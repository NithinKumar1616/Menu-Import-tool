# Menu Import Tool - Technical Documentation

## 1) Purpose

Menu Import Tool is a React + TypeScript application that converts restaurant menu files (CSV/XLS/XLSX) into RMS-compatible API payloads and uploads them to UAT catalog services for:

- Enterprise catalog
- Location catalog

It supports category/item/modifier uploads, per-item and bulk operations, progress tracking, cancellation/resume, and report export.

## 2) Technology Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- `papaparse` (CSV)
- `xlsx` (Excel)
- `lucide-react` (icons)

Scripts (`package.json`):
- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run lint`

## 3) High-Level Module Map

### 3.1 UI Layer (`src/components`)

- `MenuItemsSection.tsx`: primary import + processing + upload experience
- `CategoriesSection.tsx`: category management and upload
- `ModifiersSection.tsx`: modifier type/modifier upload by scope
- `UploadSection.tsx`: postman-like upload console for scope-specific orchestrations
- `APIConfig.tsx`: API credentials and identifiers
- `Sidebar.tsx`, `ResetConfirmModal.tsx`, `UploadScopeModal.tsx`, `CategoryRefIdModal.tsx`

### 3.2 Domain / Pipeline Layer

- Parsing: `src/parsers/csvParser.ts`, `src/parsers/excelParser.ts`
- Inference: `src/inference/schemaInference.ts`, `src/inference/terminology.ts`
- Normalization: `src/normalizers/normalizationEngine.ts`
- Validation: `src/validators/validationEngine.ts`
- Utility derivations: `src/utils/deriveState.ts`, `src/utils/modifierExtraction.ts`

### 3.3 API Layer (`src/api`)

- Endpoints and headers: `endpoints.ts`, `headers.ts`
- HTTP reliability: `httpClient.ts`
- Payload generators: `jsonGenerator.ts`, `enterpriseJsonGenerator.ts`, `categoryPayload.ts`, `modifierPayload.ts`, `locationModifierPayload.ts`
- Orchestration: `uploader.ts`
- Scope-specific clients for categories/items/modifier types/modifiers

## 4) Entry and App Orchestration

### 4.1 Entry

- `src/main.tsx` mounts app.
- `src/App.tsx` contains global state and section routing.

### 4.2 App state

Primary app state in `App.tsx`:
- `normalizedItems`
- `defaults`
- `sheetData`
- `apiConfig`
- `currentSection`
- `isProcessing`

Persistence:
- Managed through `src/utils/persistence.ts`
- Reset behavior through `src/utils/resetUtils.ts`

## 5) End-to-End Data Processing

## 5.1 File ingest

In `MenuItemsSection.handleFileSelected`:
1. Select file.
2. Parse by extension:
   - CSV -> `parseCSV`
   - XLS/XLSX -> `parseExcel`
3. Obtain headers and rows.

## 5.2 Schema inference

`inferSchema(headers, rows)` generates a mapping from source columns to canonical fields with confidence metadata.

## 5.3 Normalization

`normalizeRows(rows, headers, schemaMapping, defaults)` creates canonical `MenuItem[]`:
- Item identity and dedup/grouping
- Category and price normalization
- Modifier group extraction (including multiple input styles)
- Selection constraints handling

## 5.4 Validation

`validateMenuItems(items)` appends:
- `errors` (blocking)
- `warnings` (non-blocking)

Validation results drive UI badges and upload skip behavior.

## 6) Canonical Data Contracts

Defined in `src/types/index.ts`.

Key types:
- `RawRow`
- `MenuItem`
- `ModifierGroup`
- `Modifier`
- `SchemaMapping`
- `CatalogAPIItem`
- `UploadScope`
- `UploadLogEntry`

## 7) API Integration Details

## 7.1 Base URL and endpoint constants

`src/api/endpoints.ts` defines UAT endpoint constants for:
- enterprise category/item/modifier-type/modifiers
- location category/item/modifier-type/modifiers

## 7.2 Headers and identity propagation

`buildHeaders(apiConfig)` in `src/api/headers.ts` injects:
- `Authorization: Bearer <token>`
- `restaurantrefid`
- `location-id`
- `account-id` (if present)
- `application-name` (if present)

Token is normalized if user pastes `Bearer ...`.

## 7.3 HTTP behavior and retries

`postJSON` in `src/api/httpClient.ts`:
- Parses response body as JSON when possible
- Throws typed HTTP error on non-2xx
- Retries transient failures:
  - network failures
  - `5xx` responses
- Uses exponential backoff

## 7.4 Category upload behavior

Enterprise:
- `createEnterpriseCategory` handles duplicate responses and extracts usable ref IDs when available.

Location:
- `createLocationCategory` handles duplicate-style responses similarly for location IDs.

Category maps cached in local storage for reuse.

## 7.5 Item payload generation

Location:
- `src/api/jsonGenerator.ts`

Enterprise:
- `src/api/enterpriseJsonGenerator.ts`

Critical behavior:
- `modifierTypes` is sent as an empty array in item payloads.
- Modifier entities are uploaded in dedicated modifier APIs.

## 7.6 Modifier upload behavior

Orchestrated in `src/api/uploader.ts`:
- Resolve/create modifier types
- Upload modifiers per group
- Skip existing modifiers via cached maps and duplicate handling

Scope differences are handled in scope-specific API clients.

## 8) Upload Orchestration

## 8.1 MenuItemsSection uploads

Supports:
- Single item upload (scope modal)
- Bulk item upload by scope
- Bulk phase indicators:
  - `items`
  - `modifiers`
- Cancel during item phase
- Resume from saved index
- Last-run report and CSV export

Status model for each item:
- `pending`
- `success`
- `error`
- `skipped`

Skip reasons are distinguished in UI (e.g., existing vs validation).

## 8.2 UploadSection orchestrated actions

`UploadSection` invokes orchestrators from `uploader.ts`:
- Categories upload
- Items upload
- Everything upload (per scope)

Displays streaming log entries and progress.

## 9) Local Storage Keys and Purpose

Core state:
- `menuImport_currentStep`
- `menuImport_parsedFile`
- `menuImport_schemaMapping`
- `menuImport_defaults`
- `menuImport_normalizedItems`
- `menuImport_apiConfig`

Reference maps:
- `menuImport_enterpriseCategoryRefMap`
- `menuImport_locationCategoryRefMap`
- `menuImport_enterpriseModifierTypeRefMap`
- `menuImport_locationModifierTypeRefMap`

Uploaded modifiers cache:
- enterprise and location uploaded modifier name maps

## 10) Error Handling Model

- Upload failures are captured per item/group and surfaced in UI.
- Duplicate/existing objects are treated as skip/reuse conditions where possible.
- Validation errors skip bad rows while allowing bulk loop continuation.
- Network/transient server errors are auto-retried in HTTP client.

## 11) Security and Operational Notes

- Auth token is user-provided and stored in browser localStorage.
- This is convenient for internal tooling but not suitable for public internet contexts without hardening.
- No backend token proxy is present; browser calls RMS API directly.

## 12) Current Known Gaps / Technical Debt

- Some legacy/step components are present but not part of active section flow.
- `npm run build` currently fails because of pre-existing TypeScript issues in multiple files not directly tied to the latest category-upload enhancements.
- Persistence and reset keys should be periodically reviewed for strict consistency.

## 13) Suggested Team Review Checklist

1. Validate UAT credentials and header requirements with RMS.
2. Test each scope separately:
   - categories only
   - items only
   - modifiers only
   - everything pipeline
3. Test duplicate handling and skip reporting.
4. Test cancel/resume for bulk item uploads.
5. Verify CSV report output matches expected accounting.
