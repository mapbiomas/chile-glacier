# Glacier mosaic classification

MapBiomas Chile — Chile Water / Glaciers, **Collection 01**.

Random Forest classification of exported glacier mosaics.

## Main script

| File | Purpose |
|------|---------|
| **`classify_glacier_mosaic.js`** | Classify mosaic assets year by year |

## Output classes and palette

| Value | Meaning | Map color |
|-------|---------|-----------|
| **25** | Non-glacier | `#DB4D4F` |
| **27** | Not observed | `#FFFFFF` |
| **34** | Glacier | `#93DFE6` |

```javascript
Map.addLayer(classification, {
  min: 25,
  max: 34,
  palette: ['#DB4D4F', '#FFFFFF', '#93DFE6']
}, 'CLASIFICACION_RF_' + year, false);
```

The exported raster keeps pixel values **25, 27, 34**.

## Training samples — three modes

Set `CONFIG.trainingSource` to **`'asset'`**, **`'geometries'`**, or **`'both'`**.

`CONFIG.collection` is **`'01'`** (Collection 01 metadata on exports).

---

### Option 1 — Imported FeatureCollection (`'asset'`)

Load a **FeatureCollection already exported** to GEE with training points for every class you need (**25**, **27** and/or **34**).

Each point must have property **`class`** and bands `swir1`, `nir`, `red`, `ndsi`, `andsi`.

```javascript
trainingSource: 'asset',
referenceSamplesAsset: 'projects/.../GLACIERS_SAMPLES_...',
// or usePerYearSampleAssets: true + samplesAssetRoot
```

---

### Option 2 — Geometry Imports + stratified sampling (`'geometries'`)

One **FeatureCollection per class** (Geometry Imports → type **FeatureCollection**):

```javascript
trainingSource: 'geometries',
glacierGeometries: ee.FeatureCollection('users/.../glacier'),
nonGlacierGeometries: ee.FeatureCollection('users/.../non_glacier'),
notObservedGeometries: null,
stratifiedSamplePoints: 5000,
```

| Variable | Class |
|----------|-------|
| `glacierGeometries` | **34** |
| `nonGlacierGeometries` | **25** |
| `notObservedGeometries` | **27** (optional) |

Training points are built **only** with **stratified sampling** inside those polygons (not all pixels).

---

### Option 3 — Both (`'both'`)

Use exported samples **and** new stratified points from Geometry Imports in the **same run**:

```javascript
trainingSource: 'both',

// Exported table
referenceSamplesAsset: null,
usePerYearSampleAssets: true,
samplesAssetRoot: 'projects/.../SAMPLES',

// Per-class polygons (stratified sampling)
glacierGeometries: ee.FeatureCollection('users/.../glacier'),
nonGlacierGeometries: ee.FeatureCollection('users/.../non_glacier'),
stratifiedSamplePoints: 5000,
```

The script **merges** both FeatureCollections before training Random Forest.

---

## Prerequisites

1. Mosaics exported with `../MOSAICS/export_glacier_mosaic.js`
2. `CONFIG.workArea` defined for the zone
3. `CONFIG.trainingSource`: `'asset'`, `'geometries'`, or `'both'`

## Input mosaic bands

`swir1`, `nir`, `red`, `ndsi`, `andsi`

## Years

```javascript
var YEARS = [2009, 2010, 2011];
```

## Method

Smile Random Forest only (`ee.Classifier.smileRandomForest`).
