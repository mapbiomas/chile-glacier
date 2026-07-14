# GetImages — Chile Glaciers

MapBiomas Chile — Chile Water / Glaciers, **Collection 01**.

Production modules for building seasonal glacier mosaics in Google Earth Engine (Collection 01). Publish these four files under `GLACIERS/MODULES/getimages/`:

| File | Role |
|------|------|
| `get_images_landsat.js` | Landsat C02 TOA (l4–l9, l5l7) |
| `get_images_sentinel.js` | Sentinel-2 harmonized + Cloud Score+ |
| `pixel_qa_masks.js` | Landsat `pixel_qa` mask profiles |
| `README.md` | This documentation |

## Output

Both modules return `[mosaic, collMasked_median]`.

**`mosaic` bands:** `swir1`, `nir`, `red`, `ndsi`, `andsi`

## Landsat — `param`

| Field | Default | Description |
|-------|---------|-------------|
| `t0`, `t1` | — | Date range |
| `cloud_cover` | — | Metadata cloud cover filter (0–100) |
| `satellite` | — | `l4`, `l5`, `l7`, `l5l7`, `l8`, `l9` |
| `qaProfile` | `cloud_cirrus` | See `pixel_qa_masks.js` |
| `geometricRmseMax` | — | If set (e.g. `6`), filters `GEOMETRIC_RMSE_MODEL` |
| `medianSort` | `cloud_cover` | `cloud_cover` or `time_start` |

## Sentinel — `param`

| Field | Default | Description |
|-------|---------|-------------|
| `t0`, `t1` | — | Date range |
| `cloud_cover` | — | `CLOUDY_PIXEL_PERCENTAGE` filter (0–100) |
| `satellite` | `s2_l1c` | Sentinel-2 sensor and processing level (see table below) |
| `qa_band` | `cs_cdf` | Cloud Score+ band (`cs` or `cs_cdf`) |
| `cs_threshold` | `0.80` | Cloud Score+ threshold (0–1) |

### `satellite` values (Sentinel-2)

| Value | Meaning | GEE collection |
|-------|---------|----------------|
| `s2_l1c` | **Level-1C (L1C)** — top-of-atmosphere (TOA) reflectance; radiance converted to reflectance at the sensor, before atmospheric correction. Harmonized across sensors. | `COPERNICUS/S2_HARMONIZED` |
| `s2_l2a` | **Level-2A (L2A)** — surface reflectance; atmospherically corrected to ground level. Harmonized across sensors. | `COPERNICUS/S2_SR_HARMONIZED` |
| `s2` | Alias of `s2_l2a` (same L2A / surface reflectance collection). | `COPERNICUS/S2_SR_HARMONIZED` |

**L1C vs L2A:** use `s2_l1c` when you want TOA data (default in this pipeline); use `s2_l2a` or `s2` when you need atmospherically corrected surface reflectance.

Cloud masking (both levels):

- `GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED`

## Usage example

```javascript
var getLandsat = require('users/mapbiomas-chile/.../getimages/get_images_landsat');
var getSentinel = require('users/mapbiomas-chile/.../getimages/get_images_sentinel');

// year, sensor, t0, t1, cloud_cover [, cs_threshold]
var YearsSensors = [
  [1998, 'l5', '1997-10-01', '1998-02-01', 90],
  [2024, 's2_l1c', '2024-01-01', '2024-03-31', 30, 0.55]
];

YearsSensors.forEach(function (yearsensor) {
  var isSentinel = String(yearsensor[1]).indexOf('s2') === 0;
  var getImagesMod = isSentinel ? getSentinel : getLandsat;

  var param = {
    t0: yearsensor[2],
    t1: yearsensor[3],
    satellite: yearsensor[1],
    cloud_cover: yearsensor[4],
    qaProfile: 'cloud_shadow'
  };

  if (isSentinel && yearsensor.length > 5 && yearsensor[5] != null) {
    param.cs_threshold = yearsensor[5];
  }

  var mosaic = getImagesMod.getImages(param, [], aoi)[0];
  // mosaic bands: swir1, nir, red, ndsi, andsi
});
```

## Dependencies

Requires sibling modules under `GLACIERS/MODULES/`:

- `BandNames`, `Collection`, `Mosaic`, `SmaAndNdfi`, `SpectralIndexes`

`SpectralIndexes.selectGlacierExportBands()` assembles the five-band export stack.

## Export scripts

Production exports in `../../MOSAICS/00_fc_exportMos_*.js` call these modules directly. See `../../MOSAICS/README.md` for per-zone `qaProfile` configuration.
