# Glacier post-processing — Collection 01

MapBiomas Chile — Chile Water / Glaciers, **Collection 01**.

Earth Engine scripts for post-processing glacier classification stacks.

Two parallel pipelines feed a final national merge:

1. **N+C+Sur (MZ123)** — integration + temporal + spatial
2. **Patagonia (E7-8-9)** — water + frequency + temporal + spatial (see `PATAGONIA/`)

## Classes and palette

| Value | Meaning |
|-------|---------|
| **25** | Non-glacier |
| **27** | Not observed |
| **34** | Glacier |

```javascript
min: 25, max: 34, palette: ['#DB4D4F', '#FFFFFF', '#93DFE6']
```

## Pipeline overview

| Step | Script | Scope | Default export |
|------|--------|-------|----------------|
| **01** | `step01_gap_fill.js` | Per tile | `{tile}-step01-gap-p1` |
| **02** | `step02_integrate_macrozones_ncs.js` | N+C+Sur | `INTEGRACION/glacier_mz123_gap_integrado-p1` |
| **03** | `step03_temporal_filter_ncs.js` | N+C+Sur | `INTEGRACION/glacier_mz123_step03-temporal-p2` |
| **04** | `step04_spatial_filter_ncs.js` | N+C+Sur | `INTEGRACION/glacier_mz123_step04-final-p2CRI-GCT` |
| **05** | `step05_integrate_chile_patagonia.js` | National | `INTEGRACION/glacier_chile_patagonia_step05-integrado-p3` |

Patagonia branch: `PATAGONIA/README.md`.

## Asset chain (N+C+Sur)

Defaults are linked. Change versions consistently if you re-export.

```
step01 (per tile)
  E1 / E3-6S1 / E6S2 / E6S5 / E7-8-9  →  *-step01-gap-*
        │
        ▼
step02 integrate
  glacier_mz123_gap_integrado-p1
        │
        ▼
step03 temporal   (gainK=5, lossM=2)
  glacier_mz123_step03-temporal-p2
        │
        ▼
step04 spatial    (minHa N/C/S=1; Austral=2; GLACIARETE rescue)
  glacier_mz123_step04-final-p2CRI-GCT
        │
        ▼
step05 national merge  (+ Patagonia final)
  glacier_chile_patagonia_step05-integrado-p3
```

All scripts default to `CONFIG.runExport = false` (preview first). Set `true` when ready.

---

## Step 01 — Bidirectional gap-fill

**File:** `step01_gap_fill.js`

Fills class **27** when forward and backward passes agree within gap limits.

**Export:** `{exportAssetBase}/{tileName}/{tileName}-step01-gap-{postProcessVersion}`

**Next:** NCS → step 02 | Patagonia E7-8-9 → `PATAGONIA/step02_water_correction_fpol_lulc.js`

---

## Step 02 — Integrate tiles (Norte + Centro + Sur)

**File:** `step02_integrate_macrozones_ncs.js`

Merges gap-filled tiles for **Norte, Centro, Sur** (Austral excluded).

### Inputs (`CONFIG.tileGapFillAssets`)

| Tile | Key |
|------|-----|
| E1 | `e1` |
| E3-6S1 | `e36` |
| E6S2 | `e6s2` |
| E6S5 | `e6s5` |
| E7-8-9 | `e789` |

### Logic

1. National mosaic + overlap zones 1–3
2. E7-8-9 + zone 4 blend
3. Export mask: MZ_CHILE_v3 (N+C+Sur), Chile+5km, 200 m Austral strip

**Export:** `INTEGRACION/glacier_mz123_gap_integrado-p1`

---

## Step 03 — Temporal filter + Rule C

**File:** `step03_temporal_filter_ncs.js`

| Rule | Default |
|------|---------|
| `gainK` / `lossM` | 5 / 2 |
| Warmup | Anchor year 1999 |
| Rule C | `K_min = 5` on N,C,S (not Austral) |
| Hard elevation | HMIN basin − 100 m → 34→25 |

**Input:** `glacier_mz123_gap_integrado-p1`  
**Export:** `glacier_mz123_step03-temporal-p2`

For Patagonia overrides see `PATAGONIA/README.md` (`gainK = 3`).

---

## Step 04 — Spatial filter + final export

**File:** `step04_spatial_filter_ncs.js`

| Rule | Default |
|------|---------|
| Min patch area | N/C/S = 1 ha; Austral = 2 ha |
| Inventory rescue | `GLACIARETE` (`CLASIFICA`) |
| Chile mask | `false` (applied in step 05) |

**Input:** `glacier_mz123_step03-temporal-p2`  
**Export:** `glacier_mz123_step04-final-p2CRI-GCT`

---

## Step 05 — Integrate Chile + Patagonia

**File:** `step05_integrate_chile_patagonia.js`

| Rule | Description |
|------|-------------|
| Stacking | Patagonia over Chile |
| Class 27 | Patagonia not-observed masked → Chile shows through |
| Export mask | Chile political raster OR `geom_rescate` |
| Manual fix | Optional `geom_res` → glacier to non-glacier |

### Draw in GEE editor

| Variable | Purpose |
|----------|---------|
| `geom_rescate` | Restore Pacific calving glaciers |
| `geom_res` | Manual non-glacier correction |

### Default inputs

| Region | Asset |
|--------|-------|
| Chile | `glacier_mz123_step04-final-p2CRI-GCT` |
| Patagonia | `E7-8-9-step05-final-p2CRI-GCT` |

**Export:** `glacier_chile_patagonia_step05-integrado-p3`

---

## Patagonia / Austral

See **`PATAGONIA/README.md`**.

| Step | Script |
|------|--------|
| 01 | `step01_gap_fill.js` (E7-8-9) |
| 02 | `PATAGONIA/step02_water_correction_fpol_lulc.js` |
| 03 | `PATAGONIA/step03_frequency_fill.js` |
| 04 | `step03_temporal_filter_ncs.js` (`gainK=3`) |
| 05 | `step04_spatial_filter_ncs.js` (2 ha, GLACIARETE) |
| 06 | `step05_integrate_chile_patagonia.js` |

## Prerequisites

- Step 01 completed for tiles used in integration
- `MZ_CHILE_v3`, `Chile_continental_5km`, `Glaciares_Inventario`
- Basin raster/vector, FABDEM (temporal filter)
- Patagonia: FPOL rasters, LULC Collection 02, `MZ_CHILE_v2` (LULC clip)
