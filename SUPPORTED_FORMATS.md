# Menu Import Tool - Supported Formats & Limitations

## ✅ What the Tool CAN Handle

### Column Name Variations
The tool recognizes **many common variations** of column names:

**Item Names:**
- Item, Menu Item, Product, Name, Title, Dish, Food Item
- Item Name, Product Name, Menu Name

**Prices:**
- Price, Cost, Amount, Rate, Value
- Item Price, Product Price, Menu Price
- $Price, Price ($)

**Categories:**
- Category, Type, Section, Group, Class
- Item Category, Product Category, Menu Category

**Modifiers:**
- Modifier, Option, Add-on, Extra, Choice, Topping
- Modifier Group, Option Group, Choice Group
- Modifier Price, Option Price, Add-on Price

**Selection Rules:**
- Required, Mandatory, Must
- Min, Minimum, Min Selection
- Max, Maximum, Max Selection

### Data Format Variations
- **Prices:** `$5.99`, `5.99`, `10.50`, `Cheese (+1.00)`, `Item ($5.99)`
- **Booleans:** `Yes/No`, `True/False`, `1/0`, `Y/N`
- **Selection Rules:** `Choose any 2`, `Min 1, Max 3`, `Required`, `Optional`

### Layout Variations
- One row per item with modifiers in columns
- Multiple rows per item (item repeated)
- Modifiers in separate columns
- Category hierarchy (flat or nested)

## ⚠️ What Requires Manual Mapping

### Unusual Column Names
If your Excel uses **very non-standard** column names like:
- `Col1`, `Column A`, `Field1` (no semantic meaning)
- Abbreviations the tool doesn't recognize
- Foreign language column names (without translation)

**Solution:** Use the **Mapping UI** (Step 4) to manually map these columns.

### Complex Data Structures
- **Nested modifiers** (modifiers within modifiers)
- **Multi-level categories** beyond 2 levels
- **Conditional pricing** based on combinations
- **Time-based availability** in the Excel itself

**Solution:** May require data preprocessing or manual adjustment.

### Very Messy Data
- **Inconsistent formatting** across rows
- **Mixed data types** in same column
- **Missing critical data** (no item names, etc.)
- **Special characters** that break parsing

**Solution:** The tool will flag these in the **Validation step** (Step 6) for you to fix.

## 🎯 How the Tool Works

### Step 1: Schema Inference (Automatic)
- Analyzes column names using pattern matching
- Assigns confidence scores (0-100%)
- Shows reasoning for each inference

### Step 2: Mapping UI (Human-in-the-loop)
- **You can override** any automatic inference
- **Merge columns** if data is split
- **Ignore columns** you don't need
- **Set default values** for missing data

### Step 3: Normalization
- Handles various price formats
- Parses selection rules from text
- Groups related rows into items
- Deduplicates data

### Step 4: Validation
- Flags missing required fields
- Detects invalid prices
- Highlights modifier group issues
- Shows row-level errors

## 📊 Success Rate Estimate

- **Standard restaurant menu formats:** 85-95% automatic detection
- **Common variations:** 70-85% automatic, rest needs manual mapping
- **Very unusual formats:** 40-60% automatic, significant manual work needed

## 🔧 What Makes It Work Better

1. **Clear column names** (even if non-standard, descriptive names help)
2. **Consistent data format** across rows
3. **Complete data** (item names, prices present)
4. **Using the Mapping UI** to fix any incorrect inferences

## ❌ What It CANNOT Do

- **Read images** from Excel (images are ignored)
- **Handle formulas** (only reads cell values)
- **Process multiple sheets simultaneously** (you select one sheet at a time)
- **Auto-detect language** (column names should be in English or recognizable patterns)
- **Handle encrypted/password-protected** Excel files

## 💡 Best Practices

1. **Use descriptive column names** in your Excel
2. **Keep data consistent** (same format for prices, same boolean style)
3. **Review the Schema Inference** step and adjust confidence scores
4. **Use the Mapping UI** to fix any incorrect mappings
5. **Check the Validation step** for errors before exporting

## 🎓 Example: What Happens with Different Formats

### Format 1: Standard Format ✅
```
Item Name | Price | Category | Modifier Group | Modifier Name | Modifier Price
Burger    | 10.99 | Food    | Size           | Large          | 2.00
```
**Result:** 95% automatic detection, minimal manual work

### Format 2: Non-Standard Names ⚠️
```
Product   | Cost  | Type    | Options        | Option Name    | Extra Cost
Burger    | 10.99 | Food    | Size           | Large          | 2.00
```
**Result:** 80% automatic detection, some manual mapping needed

### Format 3: Very Unusual Format ⚠️⚠️
```
Col1      | Col2  | Col3    | Col4           | Col5           | Col6
Burger    | 10.99 | Food    | Size           | Large          | 2.00
```
**Result:** 30% automatic detection, significant manual mapping required

---

**Bottom Line:** The tool is designed to handle **most common restaurant menu formats** automatically, but includes a **Mapping UI** for you to handle edge cases and unusual formats. It's not magic, but it's designed to be flexible and user-friendly.


