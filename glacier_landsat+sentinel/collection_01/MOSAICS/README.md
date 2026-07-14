# Glacier mosaic export

MapBiomas Chile — Chile Water / Glaciers, **Collection 01**.

Earth Engine scripts to build annual glacier mosaics and export to
`projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/`.

## Main script (use this)

| File | Purpose |
|------|---------|
| **`export_glacier_mosaic.js`** | Single template for all zones — edit `CONFIG` and `YearsSensors`, then Run |

### What you configure

| Block | Description |
|-------|-------------|
| `MODULES` | GEE path to published `GLACIERS/MODULES` assets |
| `CONFIG.collection` | Collection identifier (`'01'`) — export metadata |
| `CONFIG.zoneId` | Folder name under `RASTERS/` (e.g. `E6S5_ZS`) |
| `CONFIG.regionLabel` | Label in export asset name |
| `CONFIG.imageCollectionArea` | Bounds for image search (`getImages`) |
| `CONFIG.exportGeometry` | Export extent (optional; defaults to collection area) |
| `CONFIG.clipMosaicToExportArea` | Mask mosaic to export geometry before export |
| `CONFIG.qaProfile` | Landsat cloud mask profile (`cloud_cirrus`, `cloud_shadow`, `shadow_only`) |
| `CONFIG.geometricRmseMax` | Optional Landsat geometric filter |
| `YearsSensors` | One row per year/season (see below) |

### YearsSensors

- **Landsat:** `[year, satellite, t0, t1, maxCloudCover]`
- **Sentinel-2:** `[year, satellite, t0, t1, maxCloudCover, cs_threshold]`

`satellite` starting with `s2` uses `get_images_sentinel`; otherwise `get_images_landsat`.

**Output bands:** `swir1`, `nir`, `red`, `ndsi`, `andsi`

## Dependencies

Publish **`../MODULES/`** to GEE with the same layout as this repo. Required modules:

| Path | Role |
|------|------|
| `MODULES/getimages/get_images_landsat.js` | Landsat mosaics |
| `MODULES/getimages/get_images_sentinel.js` | Sentinel-2 mosaics |
| `MODULES/getimages/pixel_qa_masks.js` | Landsat QA masks |
| `MODULES/BandNames.js` | Band names |
| `MODULES/Collection.js` | Image collection helper |
| `MODULES/Mosaic.js` | Seasonal composite |
| `MODULES/SmaAndNdfi.js` | SMA / NDFI |
| `MODULES/SpectralIndexes.js` | Indices and export band stack |

See `../MODULES/getimages/README.md` for module parameters.

## Per-zone scripts (production presets)

Zone-specific runners (`00_fc_exportMos_ec*.js`) keep the same Collection 01 flow
(getimages modules → mosaic bands → `COLLECTION-01/RASTERS/{zone}/`) with
geometries, seasons, and sensor windows already filled for each ecoregion/subzone.

| Role | File |
|------|------|
| Template (all zones) | **`export_glacier_mosaic.js`** — copy/edit `CONFIG` + `YearsSensors` |
| Production presets | `00_fc_exportMos_ec*.js` — ready-to-run per zone (ZN/ZS, Landsat/S2) |

Use either: presets for known zones, or the template when starting a new zone.
