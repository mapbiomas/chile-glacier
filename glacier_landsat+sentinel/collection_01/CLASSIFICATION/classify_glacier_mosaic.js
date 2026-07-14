/**
 * Glacier mosaic classification — Random Forest template (Chile).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Classifies exported glacier mosaics (bands: swir1, nir, red, ndsi, andsi)
 * with Smile Random Forest. Output classes:
 *   34 — glacier
 *   25 — non-glacier
 *   27 — not observed
 *
 * Training samples — CONFIG.trainingSource:
 *
 *   'asset' — FeatureCollection already exported to GEE (classes 25, 27, 34;
 *             property "class" + five input bands).
 *
 *   'geometries' — One FeatureCollection per class (Geometry Imports).
 *             glacierGeometries → 34 | nonGlacierGeometries → 25 |
 *             notObservedGeometries → 27 (optional).
 *             Points are created ONLY via stratified sampling inside polygons.
 *
 *   'both' — Merge exported samples ('asset') with new stratified points
 *             from imported class polygons ('geometries').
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
  colors: ['#DB4D4F', '#FFFFFF', '#93DFE6'],
  labels: [
    'Non-glacier (25) #DB4D4F',
    'Not observed (27) #FFFFFF',
    'Glacier (34) #93DFE6'
  ]
};

// -----------------------------------------------------------------------------
// Configuration — edit per run
// -----------------------------------------------------------------------------
var CONFIG = {
  collection: '01',
  zoneId: 'E6S5_ZN',
  regionLabel: 'E6S5-ZN',
  version: 1,
  mosaicVersion: 1,
  country: 'CHILE',
  exportToAsset: true,
  exportSamples: true,
  previewOnMap: true,

  // 'asset' | 'geometries' | 'both'
  trainingSource: 'both',

  workArea: ee.FeatureCollection([
    ee.Feature(ee.Geometry.Rectangle([-72.5, -44.5, -71.0, -41.5]))
  ]),

  glacierInventory:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario',
  glacierBufferM: 8000,

  // --- Option 1 ('asset'): exported sample table ---
  referenceSamplesAsset: null,
  usePerYearSampleAssets: true,

  // --- Option 2 ('geometries'): one FeatureCollection per class (Geometry Imports) ---
  glacierGeometries: null,
  nonGlacierGeometries: null,
  notObservedGeometries: null,
  stratifiedSamplePoints: 5000,

  mosaicAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS',
  samplesAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/SAMPLES',
  classificationAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01',

  rfNumberOfTrees: 500,
  classProperty: 'class',
  inputBands: ['swir1', 'nir', 'red', 'ndsi', 'andsi'],

  scale: 30,
  maxPixels: 1e13
};

/** Years to classify (one mosaic asset per year). */
var YEARS = [2009];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function workGeometry(area) {
  return ee.Geometry(area.geometry());
}

function mosaicAssetId(year) {
  return (
    CONFIG.mosaicAssetRoot +
    '/' +
    CONFIG.zoneId +
    '/Mosaic-' +
    CONFIG.regionLabel +
    '-' +
    year +
    '-' +
    CONFIG.mosaicVersion
  );
}

function perYearSamplesAssetId(year) {
  return (
    CONFIG.samplesAssetRoot +
    '/GLACIERS_SAMPLES_' +
    CONFIG.regionLabel +
    '-' +
    year +
    '-' +
    CONFIG.version
  );
}

function classificationAssetId(year) {
  return (
    CONFIG.classificationAssetRoot +
    '/' +
    CONFIG.zoneId +
    '/Classification-' +
    CONFIG.regionLabel +
    '-' +
    year +
    '-' +
    CONFIG.version
  );
}

function setClassOnCollection(collection, classValue) {
  if (collection === null) {
    return ee.FeatureCollection([]);
  }
  return collection.map(function (feature) {
    return feature.set(CONFIG.classProperty, classValue);
  });
}

function buildClassPolygons() {
  return setClassOnCollection(CONFIG.glacierGeometries, CLASS_VALUES.glacier)
    .merge(setClassOnCollection(CONFIG.nonGlacierGeometries, CLASS_VALUES.nonGlacier))
    .merge(setClassOnCollection(CONFIG.notObservedGeometries, CLASS_VALUES.notObserved));
}

function getSamplesFromAsset(year) {
  if (CONFIG.referenceSamplesAsset) {
    return ee.FeatureCollection(CONFIG.referenceSamplesAsset);
  }
  if (CONFIG.usePerYearSampleAssets) {
    return ee.FeatureCollection(perYearSamplesAssetId(year));
  }
  return ee.FeatureCollection([]);
}

function usesExportedSamples() {
  return CONFIG.trainingSource === 'asset' || CONFIG.trainingSource === 'both';
}

function usesStratifiedGeometries() {
  return CONFIG.trainingSource === 'geometries' || CONFIG.trainingSource === 'both';
}

function stratifiedSamplePoints(classPolygons, numPoints) {
  var classRaster = ee.Image()
    .paint({featureCollection: classPolygons, color: CONFIG.classProperty})
    .rename(CONFIG.classProperty);

  return classRaster.stratifiedSample({
    numPoints: numPoints,
    classBand: CONFIG.classProperty,
    region: classPolygons,
    scale: CONFIG.scale,
    seed: 1,
    dropNulls: true,
    geometries: true
  });
}

function getSamplesFromStratifiedGeometries(mosaic, classPolygons) {
  var points = stratifiedSamplePoints(classPolygons, CONFIG.stratifiedSamplePoints);

  return mosaic
    .reduceRegions({
      collection: points,
      reducer: ee.Reducer.first(),
      scale: CONFIG.scale
    })
    .filter(ee.Filter.notNull(CONFIG.inputBands));
}

function buildTrainingSamples(year, mosaic) {
  if (
    CONFIG.trainingSource !== 'asset' &&
    CONFIG.trainingSource !== 'geometries' &&
    CONFIG.trainingSource !== 'both'
  ) {
    throw new Error('CONFIG.trainingSource must be "asset", "geometries", or "both".');
  }

  var samples = ee.FeatureCollection([]);
  var exported = ee.FeatureCollection([]);
  var stratified = ee.FeatureCollection([]);

  if (usesExportedSamples()) {
    exported = getSamplesFromAsset(year);
    samples = samples.merge(exported);
  }

  if (usesStratifiedGeometries()) {
    stratified = getSamplesFromStratifiedGeometries(mosaic, buildClassPolygons());
    samples = samples.merge(stratified);
  }

  if (CONFIG.trainingSource === 'both') {
    print('Year ' + year + ' | exported samples:', exported.size());
    print('Year ' + year + ' | stratified samples:', stratified.size());
  }

  return samples;
}

function addClassificationLayer(image, year) {
  Map.addLayer(
    image,
    {
      min: CLASS_PALETTE.min,
      max: CLASS_PALETTE.max,
      palette: CLASS_PALETTE.colors
    },
    'CLASIFICACION_RF_' + year,
    false
  );
}

// -----------------------------------------------------------------------------
// Setup
// -----------------------------------------------------------------------------
var workGeom = workGeometry(CONFIG.workArea);
var workMask = ee.Image(0).paint(workGeom, 1).selfMask();
var classPolygons = buildClassPolygons();

var glaciers = ee.FeatureCollection(CONFIG.glacierInventory)
  .filterBounds(CONFIG.workArea)
  .map(function (feat) {
    return feat.buffer(CONFIG.glacierBufferM);
  });

print('Training source:', CONFIG.trainingSource);
print('Legend:', CLASS_PALETTE.labels.join(' | '));

if (CONFIG.previewOnMap) {
  Map.addLayer(
    glaciers.style({fillColor: '000000', color: '00000000'}),
    {},
    'Glaciers ' + CONFIG.regionLabel,
    false
  );
  Map.addLayer(CONFIG.workArea, {}, 'Work area ' + CONFIG.regionLabel, false);
  if (CONFIG.trainingSource === 'geometries' || CONFIG.trainingSource === 'both') {
    Map.addLayer(classPolygons, {}, 'Class polygons (imports)', false);
  }
}

// -----------------------------------------------------------------------------
// Classification loop
// -----------------------------------------------------------------------------
YEARS.forEach(function (year) {
  var mosaic = ee.Image(mosaicAssetId(year)).clip(workGeom);

  print('Mosaic ' + year, mosaic);

  if (CONFIG.previewOnMap) {
    Map.addLayer(
      mosaic,
      {bands: 'swir1,nir,red', min: 300, max: 5000},
      'Mosaic ' + year,
      false
    );
    Map.addLayer(
      mosaic,
      {bands: 'ndsi', min: 0, max: 200},
      'NDSI ' + year,
      false
    );
  }

  var trainingSamples = buildTrainingSamples(year, mosaic);
  print('Year ' + year + ' | training samples:', trainingSamples.size());

  var classifier = ee.Classifier.smileRandomForest({
    numberOfTrees: CONFIG.rfNumberOfTrees
  }).train({
    features: trainingSamples,
    classProperty: CONFIG.classProperty,
    inputProperties: CONFIG.inputBands
  });

  var classification = mosaic
    .classify(classifier)
    .rename('classification')
    .updateMask(workMask)
    .toInt8()
    .set('ecorregion', CONFIG.regionLabel)
    .set('collection', CONFIG.collection)
    .set('year', year)
    .set('version', CONFIG.version)
    .set('pais', CONFIG.country);

  if (CONFIG.previewOnMap) {
    addClassificationLayer(classification, year);
  }

  if (CONFIG.exportToAsset) {
    Export.image.toAsset({
      image: classification,
      description:
        'Classification-' + CONFIG.regionLabel + '-' + year + '-' + CONFIG.version,
      assetId: classificationAssetId(year),
      scale: CONFIG.scale,
      pyramidingPolicy: {'.default': 'mode'},
      maxPixels: CONFIG.maxPixels,
      region: workGeom
    });
  }

  if (CONFIG.exportSamples) {
    Export.table.toAsset({
      collection: trainingSamples,
      description: 'Samples-' + CONFIG.regionLabel + '-' + year + '-' + CONFIG.version,
      assetId:
        CONFIG.samplesAssetRoot +
        '/Samples_' +
        CONFIG.regionLabel +
        '-' +
        year +
        '-' +
        CONFIG.version
    });
  }
});
