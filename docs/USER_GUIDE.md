# Menu Import Tool - User Guide

## 1) What this tool does

Use this tool to:
- Upload a menu Excel/CSV file
- Auto-convert data into RMS-ready format
- Upload categories, items, and modifiers to RMS UAT
- Track upload progress and export upload reports

## 2) Before you begin

Keep these ready:
- `restaurantRefId`
- `account-id` (if required by your RMS tenant)
- Bearer token
- Menu file (`.csv`, `.xls`, or `.xlsx`)

## 3) Start the app locally

```bash
npm install
npm run dev
```

Open the URL shown by Vite (typically `http://localhost:5173`).

## 4) Configure API credentials

1. Open **Upload to API** section.
2. In **API Configuration**, enter:
   - Restaurant Ref ID
   - Account ID (optional, if your environment needs it)
   - Authorization Token (Bearer token)
   - Application Name (optional)
   - Performed By (used for location item payload)
3. Click **Save Configuration**.

Notes:
- You can paste token with or without `Bearer`; tool normalizes it.
- Location ID is auto-synced with Restaurant Ref ID.

## 5) Import menu file

1. Go to **Menu Items** section.
2. Upload your CSV/Excel file.
3. Tool automatically runs:
   - Parse
   - Schema inference
   - Normalization
   - Validation
4. Review grouped items by category.

Status indicators:
- Red warning icon: blocking errors
- Yellow info icon: non-blocking warnings
- Green check: uploaded
- Blue skip badge: skipped reason
- Red X: failed

## 6) Upload options

## 6.1 Upload one category at a time (new feature)

In **Menu Items by Category**, each category row has:
- `Upload Cat (Loc)` -> upload only this category to Location
- `Upload Cat (Ent)` -> upload only this category to Enterprise

Result badges appear per scope:
- `Loc: Uploaded` / `Loc: Failed`
- `Ent: Uploaded` / `Ent: Failed`

## 6.2 Upload one item at a time

For each item:
1. Click **Upload**
2. Select scope in popup (`Location` or `Enterprise`)

## 6.3 Bulk upload items + modifiers

In Menu Items section:
- Click **Upload All (Location)** or **Upload All (Enterprise)**

Behavior:
- Items upload sequentially
- Existing/duplicate/validation-skipped items do not stop loop
- After items, modifier upload phase starts
- Real-time progress and statuses are shown

## 6.4 Stop and resume bulk upload

During item phase:
- Click **Stop Upload** to pause
- Later click **Resume Upload** to continue from next pending index

## 7) Upload from Upload Section (postman-style)

Use **Upload to API** section if you prefer operation buttons with run logs:
- Select scope: Location / Enterprise / Both
- Upload Categories
- Upload Items
- Upload Everything

This section is good for API operation monitoring and logs.

## 8) Last run report and CSV export

After bulk runs, tool shows:
- Added
- Skipped Existing
- Skipped Validation
- Failed
- Modifier added/skipped/failed
- Cancelled status

Click **Export CSV** to download the report for team review.

## 9) Recommended review workflow for your team

1. Use a small sample file (5-10 items) first.
2. Validate categories upload.
3. Run bulk items for one scope.
4. Verify modifier phase output.
5. Export CSV and confirm counts.
6. Repeat for other scope.

## 10) Troubleshooting

### Problem: Authentication errors (401/403)

- Recheck token validity and expiry.
- Ensure `restaurantRefId` is correct.
- Confirm `account-id` requirement with API owner.

### Problem: Category/item duplicate errors

- Tool usually treats duplicates as reusable/skip scenarios.
- Continue run and check final report for accurate counts.

### Problem: Some items skipped with validation

- Review item warnings/errors in Menu Items list.
- Fix source sheet values (name/price/modifier structure) and re-upload file.

### Problem: Modifiers not appearing

- Confirm modifier group names and modifier names are non-empty.
- Ensure you ran the full bulk flow (items phase then modifiers phase).

### Problem: Build command fails

- There are known TypeScript issues currently in unrelated files.
- For reviewer demos, use `npm run dev` if build is not required.

## 11) Best practices

- Keep one category naming style to improve ID reuse.
- Upload in small batches first, then full bulk.
- Export CSV after each run for audit trail.
- Avoid editing API config repeatedly mid-run.

## 12) What to share with reviewers

Send these files from `docs/`:
- `LLD.md`
- `TECHNICAL_DOCUMENTATION.md`
- `USER_GUIDE.md`

These documents are designed for engineering review, QA walkthrough, and end-user operation.
