/**
 * Step 05 — Final integration: Chile (N+C+Sur) + Patagonia (E7-8-9).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  final multiband stacks from both regional pipelines (bands c_YYYY).
 * Output: national integrated glacier product exported to INTEGRACION.
 *
 * Merge rule: Patagonia over Chile (Patagonia prevails where it has data).
 * Optional: mask Patagonia class 27 so Chile shows through where Patagonia
 * has no observation.
 *
 * Export mask:
 *   allowed = CHILE_POLITICAL_RASTER  OR  RESCUE_POLYGONS
 *
 *   - Political raster: precise Argentina border cut, but also removes Pacific
 *     calving glaciers in fjords (Pío XI, Jorge Montt, Steffen, etc.).
 *   - Rescue polygons: hand-drawn areas that restore the Pacific fringe.
 *     Draw generously over water, but away from the Argentina border.
 *
 * Optional manual correction: force glacier (34) → non-glacier (25) inside
 * user-drawn polygons, all years.
 *
 * Draw in GEE editor:
 *   - geom_rescate  → Pacific rescue polygons
 *   - geom_res      → manual non-glacier correction polygons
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
  step: '05_integrate_chile_patagonia',
  postProcessVersion: 'p3',

  integrationAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION',

  chileAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION/glacier_mz123_step04-final-p2CRI-GCT',
  patagoniaAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step05-final-p2CRI-GCT',

  chilePoliticalRaster:
    'projects/mapbiomas-chile/assets/ANCILLARY_DATA/STATISTICS/COLLECTION1/VERSION-1/nivel-politico-1-raster',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',

  maskPatagoniaNotObserved: true,
  maskScale: 60,

  applyManualNonGlacier: true,
  exportDescription: 'glacier_chile_patagonia_step05-integrado-p3',

  scale: 30,
  exportCrs: 'EPSG:4326',
  exportDestination: 'asset',
  previewOnMap: true,
  previewYear: 2025,
  runExport: false
};

// -----------------------------------------------------------------------------
// User-drawn geometries (GEE editor)
// -----------------------------------------------------------------------------
var HAS_RESCUE_GEOMETRY = typeof geom_rescate !== 'undefined';
var HAS_NO_GLACIER_GEOMETRY = typeof geom_res !== 'undefined';

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function yearBandName(year) {
  return CONFIG.bandPrefix + '_' + year;
}

function paintedMask(geomOrFc, maskScale) {
  var fc =
    geomOrFc instanceof ee.FeatureCollection
      ? geomOrFc
      : ee.FeatureCollection([ee.Feature(geomOrFc)]);
  return ee
    .Image(0)
    .byte()
    .paint(fc, 1)
    .reproject({crs: 'EPSG:4326', scale: maskScale})
    .rename('rescate');
}

function buildExportMask() {
  var chileLand = ee
    .Image(CONFIG.chilePoliticalRaster)
    .select(0)
    .gt(0)
    .unmask(0)
    .reproject({crs: 'EPSG:4326', scale: CONFIG.maskScale})
    .rename('chile');

  var allowed = chileLand;

  if (HAS_RESCUE_GEOMETRY) {
    allowed = allowed.max(
      paintedMask(geom_rescate, CONFIG.maskScale).unmask(0)
    );
  }

  return allowed.gt(0).rename('allowed');
}

function integrateYear(year, chileImage, patagoniaImage) {
  var band = yearBandName(year);
  var chile = chileImage.select([band]);
  var pat = patagoniaImage.select([band]);

  if (CONFIG.maskPatagoniaNotObserved) {
    pat = pat.updateMask(pat.neq(CLASS_VALUES.notObserved));
  }

  return ee.ImageCollection([chile, pat]).mosaic().rename(band);
}

function buildIntegratedMultiband(chileImage, patagoniaImage, yearMin, yearMax) {
  var output = ee.Image([]);
  for (var year = yearMin; year <= yearMax; year++) {
    output = output.addBands(integrateYear(year, chileImage, patagoniaImage));
  }
  return output;
}

function reclassifyToNonGlacier(multibandImage, geom, glacierClass, nonGlacierClass) {
  var inside = ee
    .Image(0)
    .byte()
    .paint(ee.FeatureCollection([ee.Feature(geom)]), 1)
    .rename('inside');
  var condition = multibandImage.eq(glacierClass).and(inside);
  return multibandImage.where(condition, nonGlacierClass);
}

function exportImage(image, description, assetId, region, scale, crs, destination) {
  var params = {
    image: image,
    description: description,
    region: region,
    scale: scale,
    crs: crs,
    maxPixels: 1e13,
    pyramidingPolicy: {'.default': 'mode'}
  };

  if (destination === 'asset' || destination === 'both') {
    Export.image.toAsset({
      image: params.image,
      description: params.description,
      assetId: assetId,
      region: params.region,
      scale: params.scale,
      crs: params.crs,
      maxPixels: params.maxPixels,
      pyramidingPolicy: params.pyramidingPolicy
    });
  }

  if (destination === 'drive' || destination === 'both') {
    Export.image.toDrive({
      image: params.image,
      description: params.description,
      folder: 'GEE_glacier_postprocess',
      fileNamePrefix: params.description,
      region: params.region,
      scale: params.scale,
      crs: params.crs,
      maxPixels: params.maxPixels
    });
  }
}

// -----------------------------------------------------------------------------
// Main execution
// -----------------------------------------------------------------------------
var CHILE_IMAGE = ee.Image(CONFIG.chileAsset);
var PATAGONIA_IMAGE = ee.Image(CONFIG.patagoniaAsset);
var regionChile = CHILE_IMAGE.geometry();
var regionPatagonia = PATAGONIA_IMAGE.geometry();
var exportRegion = regionChile.union(regionPatagonia, ee.ErrorMargin(1));

var exportMask = buildExportMask();
var integrated = buildIntegratedMultiband(
  CHILE_IMAGE,
  PATAGONIA_IMAGE,
  CONFIG.yearMin,
  CONFIG.yearMax
);

if (CONFIG.applyManualNonGlacier && HAS_NO_GLACIER_GEOMETRY) {
  integrated = reclassifyToNonGlacier(
    integrated,
    geom_res,
    CLASS_VALUES.glacier,
    CLASS_VALUES.nonGlacier
  );
} else if (CONFIG.applyManualNonGlacier && !HAS_NO_GLACIER_GEOMETRY) {
  print(
    'Manual non-glacier reclassification enabled but geom_res not found. ' +
      'Draw polygons in the editor or set CONFIG.applyManualNonGlacier = false.'
  );
}

var integratedUnmasked = integrated;
integrated = integrated.updateMask(exportMask);

var expectedBands = [];
for (var y = CONFIG.yearMin; y <= CONFIG.yearMax; y++) {
  expectedBands.push(yearBandName(y));
}
integrated = integrated.select(expectedBands).toUint8();

var exportAssetId =
  CONFIG.integrationAssetBase + '/' + CONFIG.exportDescription;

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

  var chileLandBase = ee
    .Image(CONFIG.chilePoliticalRaster)
    .select(0)
    .gt(0)
    .unmask(0)
    .reproject({crs: 'EPSG:4326', scale: CONFIG.maskScale});

  Map.addLayer(
    integratedUnmasked.select(yearBandName(CONFIG.yearMin)),
    vis,
    'Classification ' + CONFIG.yearMin + ' (unmasked)',
    false
  );
  Map.addLayer(
    integratedUnmasked.select([previewBand]),
    vis,
    'Classification ' + CONFIG.previewYear + ' (unmasked)',
    false
  );
  Map.addLayer(
    chileLandBase.selfMask(),
    {palette: ['#FFAA00']},
    'Chile political mask (base)',
    true
  );
  Map.addLayer(
    exportMask.selfMask(),
    {palette: ['#00AAFF']},
    'Export mask (base + rescue polygons)',
    false
  );
  Map.addLayer(
    integrated.select([previewBand]),
    vis,
    'Classification ' + CONFIG.previewYear + ' (masked)',
    true
  );
  Map.centerObject(regionPatagonia, 6);
}

// -----------------------------------------------------------------------------
// Logs and export
// -----------------------------------------------------------------------------
print('Collection 01 | Step 05 integrate Chile + Patagonia');
print('Chile input:', CONFIG.chileAsset);
print('Patagonia input:', CONFIG.patagoniaAsset);
print('Chile bands:', CHILE_IMAGE.bandNames());
print('Patagonia bands:', PATAGONIA_IMAGE.bandNames());
print('Integrated bands:', integrated.bandNames());
print('Mask scale (m):', CONFIG.maskScale);
print('Mask Patagonia class 27:', CONFIG.maskPatagoniaNotObserved);
print(
  'Rescue polygons:',
  HAS_RESCUE_GEOMETRY ? 'geom_rescate detected' : 'none (draw geom_rescate)'
);
print(
  'Manual non-glacier:',
  CONFIG.applyManualNonGlacier && HAS_NO_GLACIER_GEOMETRY
    ? 'geom_res active'
    : 'inactive'
);

if (CONFIG.runExport) {
  exportImage(
    integrated.set({
      collection: CONFIG.collection,
      step: CONFIG.step,
      version: CONFIG.postProcessVersion,
      chile_input: CONFIG.chileAsset,
      patagonia_input: CONFIG.patagoniaAsset,
      mask_patagonia_not_observed: CONFIG.maskPatagoniaNotObserved,
      manual_non_glacier: CONFIG.applyManualNonGlacier && HAS_NO_GLACIER_GEOMETRY
    }),
    CONFIG.exportDescription,
    exportAssetId,
    exportRegion,
    CONFIG.scale,
    CONFIG.exportCrs,
    CONFIG.exportDestination
  );
  print('Export task:', CONFIG.exportDescription);
  print('Export asset:', exportAssetId);
} else {
  print('Export disabled (CONFIG.runExport = false).');
}
