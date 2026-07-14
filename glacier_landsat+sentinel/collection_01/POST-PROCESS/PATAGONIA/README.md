# Patagonia / Austral post-processing — Collection 01

MapBiomas Chile — Chile Water / Glaciers, **Collection 01**.

Post-processing for the **Austral macrozone** (Southern Patagonian Ice Field, tile **E7-8-9**). Parallel to the N+C+Sur pipeline; both merge in `../step05_integrate_chile_patagonia.js`.

## Pipeline

| Step | Script | Input → Output |
|------|--------|----------------|
| **01** | `../step01_gap_fill.js` | Classification IC → `E7-8-9-step01-gap-1` |
| **02** | `step02_water_correction_fpol_lulc.js` | Gap-fill → `E7-8-9-step02-water-1` |
| **03** | `step03_frequency_fill.js` | Water → `E7-8-9-step03-freq-1` |
| **04** | `../step03_temporal_filter_ncs.js` | Freq → `E7-8-9-step04-temporal-p2` |
| **05** | `../step04_spatial_filter_ncs.js` | Temporal → `E7-8-9-step05-final-p2CRI-GCT` |
| **06** | `../step05_integrate_chile_patagonia.js` | Chile + Patagonia finals → national product |

```
gap-fill → water (FPOL+LULC) → frequency fill → temporal (gainK=3) → spatial (2 ha)
                                                                      │
                                                          national merge (step 05/06)
```

All Patagonia-specific scripts default to `CONFIG.runExport = false`.

---

## Step 02 — Water correction (FPOL + LULC)

**File:** `step02_water_correction_fpol_lulc.js`

T-1 lag water exclusion:

| Filter | Rule |
|--------|------|
| FPOL | `FPOL_{T-1} >= 7` → 25 |
| LULC water | `LULC_{T-1} == 33` → 25 |
| LULC non-snow | `LULC_{T-1} != 34` → 25 |

| Year | Correction |
|------|------------|
| 1998 | None |
| 1999 | FPOL only |
| 2000–2025 | FPOL + LULC |

LULC is clipped with **`MZ_CHILE_v2`** (`Austral`, `Sur_sur`) only to reduce load. Working footprint = gap-fill geometry. Other steps use **`MZ_CHILE_v3`**.

**Export:** `POST-PROCESS/E7-8-9/E7-8-9-step02-water-1`

---

## Step 03 — Frequency fill

**File:** `step03_frequency_fill.js`

Fills **internal gaps** in pixels with glacier frequency ≥ threshold (default **17** years). Preserves real onset and retreat.

- Calculation: full asset (no macrozone clip)
- Preview/export: optional drawn `geometry` in GEE editor

**Input:** `E7-8-9-step02-water-1`  
**Export:** `E7-8-9-step03-freq-1`

---

## Step 04 — Temporal filter (reuse NCS script)

**File:** `../step03_temporal_filter_ncs.js`

Do not duplicate — override `CONFIG`:

```javascript
CONFIG.inputIntegrationAsset =
  'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step03-freq-1';
CONFIG.integrationAssetBase =
  'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9';
CONFIG.exportBaseName = 'E7-8-9-step04-temporal';
CONFIG.postProcessVersion = 'p2';

CONFIG.gainK = 3;   // NCS uses 5
CONFIG.lossM = 2;
CONFIG.runExport = true;  // when ready
```

| Parameter | N+C+Sur | Patagonia |
|-----------|---------|-----------|
| `gainK` | 5 | **3** |
| `lossM` | 2 | 2 |
| `persistenceMinK` | 5 | 5 |

**Export:** `E7-8-9/E7-8-9-step04-temporal-p2`

---

## Step 05 — Spatial filter (reuse NCS script)

**File:** `../step04_spatial_filter_ncs.js`

```javascript
CONFIG.inputTemporalAsset =
  'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step04-temporal-p2';
CONFIG.integrationAssetBase =
  'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9';
CONFIG.exportBaseName = 'E7-8-9-step05-final';
CONFIG.postProcessVersion = 'p2CRI-GCT';

// Austral already uses 2 ha in minAreaHaByMacrozone[4]
CONFIG.rescueInventoryClasses = ['GLACIARETE'];
CONFIG.applyChileMask = false;  // Chile/Pacific mask applied in national merge
CONFIG.runExport = true;        // when ready
```

| Parameter | Value |
|-----------|-------|
| Min area (Austral) | **2 ha** |
| Rescue | `GLACIARETE` |
| Chile mask | `false` |

**Export:** `E7-8-9/E7-8-9-step05-final-p2CRI-GCT`  
(= `CONFIG.patagoniaAsset` default in `step05_integrate_chile_patagonia.js`)

---

## Step 06 — National integration

**File:** `../step05_integrate_chile_patagonia.js`

Merges Chile MZ123 final + Patagonia E7-8-9 final. See parent README.

## Prerequisites

- E7-8-9 classification + gap-fill
- FPOL Patagonia rasters (`fpol-patagonia-YYYY`)
- LULC Collection 02
- `MZ_CHILE_v2` (LULC clip) and `MZ_CHILE_v3` (reference / shared scripts)
- `Glaciares_Inventario` (spatial rescue)
