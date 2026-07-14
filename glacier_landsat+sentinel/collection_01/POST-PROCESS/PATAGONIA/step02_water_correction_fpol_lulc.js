/**
 * Step 02 — Water correction (FPOL + LULC) for Austral / Patagonia (E7-8-9).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  E7-8-9 step 01 gap-fill multiband asset (bands c_YYYY).
 * Output: water-corrected multiband stack (same band names) for frequency fill.
 *
 * Applies two chained water-exclusion filters with T-1 lag (water mask from year
 * T-1 corrects classification of year T, because mosaic year T uses early months):
 *
 *   1) FPOL threshold:  FPOL_{T-1} >= 7 months with water  -> class 25
 *   2) LULC water mask: LULC_{T-1} == 33 (water)            -> class 25
 *   3) LULC non-snow:   LULC_{T-1} != 34 (snow/ice)         -> class 25
 *
 * Temporal coverage (all inputs in T-1):
 *   - 1998: no correction (no FPOL 1997 nor LULC 1998) -> gap-fill only.
 *   - 1999: FPOL only (FPOL 1998 exists; LULC 1998 does not).
 *   - 2000–2025: FPOL + LULC (both T-1 available).
 *
 * LULC is clipped to Austral/Sur_sur macrozones only to reduce load; the working
 * footprint is defined by the gap-fill asset geometry.
 * Next:   use exported asset in step 03 (frequency fill).
 */

// -----------------------------------------------------------------------------
// Class values and map palette
// -----------------------------------------------------------------------------
var CLASS_VALUES = {
  nonGlacier: 25,
  notObserved: 27,
  glacier: 34
};

var CLASS_PALETTE = {
  min: CLASS_VALUES.nonGlacier,
  max: CLASS_VALUES.glacier,
  colors: ['#DB4D4F', '#FFFFFF', '#93DFE6']
};

// -----------------------------------------------------------------------------
// Configuration — edit per run
// -----------------------------------------------------------------------------
var CONFIG = {
  collection: '01',
  step: '02_water_correction',
  tile: 'E7-8-9',
  postProcessVersion: '1',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',

  fpolThreshold: 7,
  lulcWaterClass: 33,
  lulcSnowIceClass: 34,

  gapFillAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step01-gap-1',
  lulcAsset:
    'projects/mapbiomas-chile/assets/LULC/COLLECTION-02/CORRECCION_COL2/clasificacion-final-5',
  fpolAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/RASTER/WATER_MASK_FPOL_PATAGONIA',
  // LULC clip only. v2 includes Sur_sur (used with Austral); v3 is used elsewhere.
  macrozoneVector:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/VECTOR/MZ_CHILE_v2',
  macrozonesForLulcClip: ['Austral', 'Sur_sur'],

  exportAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9',
  exportDescription: 'E7-8-9-step02-water-1',

  mosaicAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E789_p1/Mosaic-EC7-8-9-',
  mosaicRgbBands: ['swir1', 'nir', 'red'],
  mosaicVisMin: 300,
  mosaicVisMax: 5000,

  scale: 30,
  previewOnMap: true,
  previewYear: 2020,
  runExport: false
};

// -----------------------------------------------------------------------------
// Inputs
// -----------------------------------------------------------------------------
var GAP_FILL_IMAGE = ee.Image(CONFIG.gapFillAsset);
var LULC_IMAGE = ee.Image(CONFIG.lulcAsset);

var MACROZONES = ee.FeatureCollection(CONFIG.macrozoneVector).filter(
  ee.Filter.inList('MZG', CONFIG.macrozonesForLulcClip)
);
var LULC_CLIP_GEOM = MACROZONES.geometry();
var EXPORT_REGION = GAP_FILL_IMAGE.geometry();

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function yearBandName(year) {
  return ee.String(CONFIG.bandPrefix)
    .cat('_')
    .cat(ee.Number(year).format('%d'));
}

function mosaicVersionSuffix(year) {
  year = ee.Number(year);
  return ee.String(
    ee.Algorithms.If(
      year.lte(2007),
      '-2',
      ee.Algorithms.If(year.lte(2016), '-1', '-3')
    )
  );
}

function mosaicForYear(year) {
  year = ee.Number(year);
  var assetPath = ee.String(CONFIG.mosaicAssetRoot)
    .cat(year.format('%d'))
    .cat(mosaicVersionSuffix(year));
  return ee.Image(assetPath);
}

function fpolYear(year) {
  var assetPath = ee.String(CONFIG.fpolAssetRoot)
    .cat('/fpol-patagonia-')
    .cat(ee.Number(year).format('%d'));
  return ee.Image(assetPath).rename('freq');
}

function lulcClassificationYear(year) {
  var band = ee.String('classification_').cat(ee.Number(year).format('%d'));
  return LULC_IMAGE.select(band).clip(LULC_CLIP_GEOM);
}

function lulcWaterMask(year) {
  return lulcClassificationYear(year).eq(CONFIG.lulcWaterClass);
}

function lulcNotSnowIceMask(year) {
  return lulcClassificationYear(year).neq(CONFIG.lulcSnowIceClass);
}

/**
 * Returns corrected band c_<year> according to available T-1 inputs.
 */
function correctYear(year) {
  year = ee.Number(year);
  var bandName = yearBandName(year);
  var classification = GAP_FILL_IMAGE.select(bandName);
  var prevYear = year.subtract(1);

  var withFpol = classification.where(
    fpolYear(prevYear).gte(CONFIG.fpolThreshold),
    CLASS_VALUES.nonGlacier
  );

  var withLulcWater = withFpol.where(
    lulcWaterMask(prevYear),
    CLASS_VALUES.nonGlacier
  );
  var withFpolAndLulc = withLulcWater.where(
    lulcNotSnowIceMask(prevYear),
    CLASS_VALUES.nonGlacier
  );

  return ee.Image(
    ee.Algorithms.If(
      year.eq(CONFIG.yearMin),
      classification,
      ee.Algorithms.If(
        year.eq(ee.Number(CONFIG.yearMin).add(1)),
        withFpol,
        withFpolAndLulc
      )
    )
  ).rename(bandName);
}

function buildMultibandResult() {
  var years = ee.List.sequence(CONFIG.yearMin, CONFIG.yearMax);
  var bandNames = years.map(function (year) {
    return yearBandName(ee.Number(year));
  });
  var images = years.map(function (year) {
    return correctYear(ee.Number(year));
  });
  return ee.ImageCollection.fromImages(images)
    .toBands()
    .rename(bandNames)
    .set({
      collection: CONFIG.collection,
      step: CONFIG.step,
      tile: CONFIG.tile,
      version: CONFIG.postProcessVersion,
      fpol_threshold: CONFIG.fpolThreshold,
      lulc_water_class: CONFIG.lulcWaterClass,
      year_min: CONFIG.yearMin,
      year_max: CONFIG.yearMax,
      note_1998: 'no correction (no FPOL/LULC T-1)',
      note_1999: 'FPOL only (no LULC 1998)'
    });
}

// -----------------------------------------------------------------------------
// Build result
// -----------------------------------------------------------------------------
var RESULT_IMAGE = buildMultibandResult();
var EXPORT_ASSET_ID =
  CONFIG.exportAssetBase + '/' + CONFIG.exportDescription;

// -----------------------------------------------------------------------------
// Preview
// -----------------------------------------------------------------------------
if (CONFIG.previewOnMap) {
  var vis = {
    min: CLASS_PALETTE.min,
    max: CLASS_PALETTE.max,
    palette: CLASS_PALETTE.colors
  };
  var previewBand = yearBandName(CONFIG.previewYear);
  var gapFillPreview = GAP_FILL_IMAGE.select(previewBand);
  var correctedPreview = RESULT_IMAGE.select(previewBand);

  Map.addLayer(
    MACROZONES.style({color: 'FF4400', fillColor: '00000000'}),
    {},
    'Macrozones Austral + Sur_sur',
    true
  );
  Map.addLayer(
    mosaicForYear(CONFIG.previewYear),
    {
      bands: CONFIG.mosaicRgbBands,
      min: CONFIG.mosaicVisMin,
      max: CONFIG.mosaicVisMax
    },
    'Mosaic ' + CONFIG.previewYear,
    false
  );
  Map.addLayer(gapFillPreview, vis, 'Gap-fill ' + CONFIG.previewYear, false);
  Map.addLayer(correctedPreview, vis, 'Water corrected ' + CONFIG.previewYear, true);
  Map.addLayer(
    gapFillPreview
      .eq(CLASS_VALUES.glacier)
      .and(correctedPreview.eq(CLASS_VALUES.nonGlacier))
      .selfMask(),
    {palette: ['#0088FF']},
    'Glacier removed by water correction',
    false
  );
  Map.centerObject(MACROZONES, 6);
}

// -----------------------------------------------------------------------------
// Logs and export
// -----------------------------------------------------------------------------
print('Collection 01 | Patagonia step 02 water correction (FPOL + LULC)');
print('Tile:', CONFIG.tile);
print('Input:', CONFIG.gapFillAsset);
print('FPOL threshold:', CONFIG.fpolThreshold);
print('LULC water class:', CONFIG.lulcWaterClass);
print('Years:', CONFIG.yearMin, '–', CONFIG.yearMax);
print('Export bands:', RESULT_IMAGE.bandNames());

if (CONFIG.runExport) {
  Export.image.toAsset({
    image: RESULT_IMAGE,
    description: CONFIG.exportDescription,
    assetId: EXPORT_ASSET_ID,
    region: EXPORT_REGION,
    scale: CONFIG.scale,
    maxPixels: 1e13,
    pyramidingPolicy: {'.default': 'mode'}
  });
  print('Export task:', CONFIG.exportDescription);
  print('Export asset:', EXPORT_ASSET_ID);
} else {
  print('Export disabled (CONFIG.runExport = false).');
}
