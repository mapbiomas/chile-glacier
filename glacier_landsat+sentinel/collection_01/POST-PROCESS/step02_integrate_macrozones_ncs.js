/**
 * Step 02 — Integrate gap-filled tiles (Norte + Centro + Sur macrozones).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  step 01 multiband gap-fill assets per ecoregion tile.
 * Output:  integrated multiband stack (c_YYYY) for Norte, Centro and Sur
 *          (Austral excluded; applied in a separate workflow).
 * Next:   use exported asset in step 03 (temporal filter).
 *
 * Per year:
 *   1. National mosaic: E3-6S1, E1, E6S5, E6S2 + overlap correction (zones 1–3).
 *   2. E7-8-9 gap-fill on top + zone 4 (E789 over E6S5, without class 27).
 *   3. Clip to Norte+Centro+Sur (MZ_CHILE_v3) with export masks:
 *        - 5 km overlap with Argentina via Chile+5km raster
 *        - 200 m overlap strip with Austral macrozone
 *
 * Overlap precedence (mosaic): clip without 27 > upper layer > lower layer.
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
  step: '02_integrate_ncs',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',
  notObservedClass: CLASS_VALUES.notObserved,

  scale: 30,
  exportCrs: 'EPSG:4326',
  postProcessVersion: 'p1',

  macrozoneVector:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/VECTOR/MZ_CHILE_v3',
  macrozonesExport: ['Norte', 'Centro', 'Sur'],
  macrozoneAustral: 'Austral',

  chile5kmRaster:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/RASTER/Chile_continental_5km',
  bufferAustralOverlapM: 200,
  bufferInternationalCapM: 5000,

  tileGapFillAssets: {
    e1: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E1/E1-step01-gap-1',
    e36: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E3-6S1/E3-6S1-step01-gap-p1',
    e6s2: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E6S2/E6S2-step01-gap-p2',
    e6s5: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E6S5/E6S5-step01-gap-p3',
    e789: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step01-gap-1'
  },

  overlapZone1: ee.Geometry.Polygon(
    [
      [
        [-68.05161874696144, -26.51874973302967],
        [-69.20518320008644, -26.511376667957677],
        [-69.27719673791357, -27.345989548995842],
        [-68.91314937747997, -27.47037746254519],
        [-68.63473909461386, -27.647633146441557],
        [-68.10575910801214, -27.441407589647294],
        [-68.01537859972467, -26.78286938177041],
        [-68.05161874696144, -26.51874973302967]
      ]
    ],
    null,
    false
  ),

  overlapZone2: ee.Geometry.Polygon(
    [
      [
        [-69.99337319654951, -34.326843552406345],
        [-70.94231728834639, -34.32911174308774],
        [-71.01098183912764, -35.22023241612078],
        [-69.76128701490889, -35.23593747022189],
        [-69.74206094069014, -34.30642707732167],
        [-69.99337319654951, -34.326843552406345]
      ]
    ],
    null,
    false
  ),

  overlapZone3: ee.Geometry.Polygon(
    [
      [
        [-70.88763330332152, -38.99815663420222],
        [-72.3858938013684, -39.00029115274846],
        [-72.38173906428388, -39.199884229587916],
        [-70.91643755061202, -39.198819995469385],
        [-70.88763330332152, -38.99815663420222]
      ]
    ],
    null,
    false
  ),

  overlapZone4: ee.Geometry.Polygon(
    [
      [
        [-73.5353913255375, -43.60952548051243],
        [-73.77983712631875, -44.31136301717321],
        [-71.25847482163125, -44.3270835378215],
        [-71.12663888413125, -43.47214987362574],
        [-73.4694733567875, -43.478129234699416]
      ]
    ],
    null,
    false
  ),

  exportAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION/glacier_mz123_gap_integrado-p1',
  exportDescription: 'glacier_mz123_gap_integrado-p1',

  previewOnMap: true,
  previewYear: 2008,
  showTiles: false,
  showOverlapZones: false,
  showE789: false,
  showExportMasks: true,
  runExport: false
};

// -----------------------------------------------------------------------------
// Load gap-fill stacks
// -----------------------------------------------------------------------------
var IMG_E1 = ee.Image(CONFIG.tileGapFillAssets.e1);
var IMG_E36 = ee.Image(CONFIG.tileGapFillAssets.e36);
var IMG_E6S2 = ee.Image(CONFIG.tileGapFillAssets.e6s2);
var IMG_E6S5 = ee.Image(CONFIG.tileGapFillAssets.e6s5);
var IMG_E789 = ee.Image(CONFIG.tileGapFillAssets.e789);

// -----------------------------------------------------------------------------
// Macrozone masks
// -----------------------------------------------------------------------------
var MZ_CHILE = ee.FeatureCollection(CONFIG.macrozoneVector);
var FC_NCS = MZ_CHILE.filter(ee.Filter.inList('MZG', CONFIG.macrozonesExport));
var FC_AUSTRAL = MZ_CHILE.filter(ee.Filter.eq('MZG', CONFIG.macrozoneAustral));
var GEOM_NCS = FC_NCS.geometry();

var MASK_CHILE_5KM = ee.Image(CONFIG.chile5kmRaster).select(0).gt(0).unmask(0);

var maskAustral = ee
  .Image()
  .byte()
  .paint({featureCollection: FC_AUSTRAL, color: 1})
  .gt(0)
  .unmask(0);

var maskNCS200 = ee
  .Image()
  .byte()
  .paint({
    featureCollection: FC_NCS.map(function (f) {
      return f.buffer(CONFIG.bufferAustralOverlapM);
    }),
    color: 1
  })
  .gt(0)
  .unmask(0);

var maskNCS5km = ee
  .Image()
  .byte()
  .paint({
    featureCollection: FC_NCS.map(function (f) {
      return f.buffer(CONFIG.bufferInternationalCapM);
    }),
    color: 1
  })
  .gt(0)
  .unmask(0);

var southClip = maskAustral.not().or(maskNCS200);
var MASK_EXPORT = MASK_CHILE_5KM.and(maskNCS5km).and(southClip);
var EXPORT_REGION = GEOM_NCS.bounds().buffer(
  CONFIG.bufferInternationalCapM + CONFIG.bufferAustralOverlapM
);

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function yearBandName(year) {
  return ee.String(CONFIG.bandPrefix)
    .cat('_')
    .cat(ee.Number(year).format('%d'));
}

function yearLayer(multibandImage, year) {
  var band = yearBandName(year);
  var img = multibandImage.select(band);
  return img.toInt8().updateMask(img.mask());
}

function geometryMask(geom) {
  return ee.Image.constant(1).byte().clip(geom).mask();
}

function overlapClipWithoutNotObserved(image, geom) {
  var clipped = image.toInt8().clip(geom);
  return clipped.updateMask(clipped.neq(CONFIG.notObservedClass));
}

function mergeOverlapZoneMosaic(bottom, top, clipSource, geom) {
  var bottomClipped = bottom.clip(geom);
  var topClipped = top.clip(geom);
  var clipLayer = overlapClipWithoutNotObserved(clipSource, geom);
  return ee.ImageCollection([bottomClipped, topClipped, clipLayer]).mosaic();
}

function blendZone4(e6s5, e789) {
  var e6s5Zone = e6s5.clip(CONFIG.overlapZone4);
  var e789Zone = overlapClipWithoutNotObserved(e789, CONFIG.overlapZone4);
  return ee.ImageCollection([e6s5Zone, e789Zone]).mosaic();
}

function integrateNationalYear(year) {
  var e1 = yearLayer(IMG_E1, year);
  var e36 = yearLayer(IMG_E36, year);
  var e6s2 = yearLayer(IMG_E6S2, year);
  var e6s5 = yearLayer(IMG_E6S5, year);

  var national = ee.ImageCollection([e36, e1, e6s5, e6s2]).mosaic();

  var zone1 = mergeOverlapZoneMosaic(e36, e1, e36, CONFIG.overlapZone1);
  var zone2 = mergeOverlapZoneMosaic(e6s2, e36, e6s2, CONFIG.overlapZone2);
  var zone3 = mergeOverlapZoneMosaic(e6s5, e6s2, e6s5, CONFIG.overlapZone3);

  return ee.ImageCollection([national, zone1, zone2, zone3]).mosaic();
}

function integrateYear(year) {
  var national = integrateNationalYear(year);
  var e6s5 = yearLayer(IMG_E6S5, year);
  var e789 = yearLayer(IMG_E789, year);
  var zone4Mask = geometryMask(CONFIG.overlapZone4);

  var zone4Blend = blendZone4(e6s5, e789);
  var e789OutsideZone4 = e789.updateMask(zone4Mask.not());

  return ee.ImageCollection([national, zone4Blend, e789OutsideZone4])
    .mosaic()
    .rename(yearBandName(year));
}

function annualMultibandStack() {
  var years = ee.List.sequence(CONFIG.yearMin, CONFIG.yearMax);
  var bandNames = years.map(function (y) {
    return yearBandName(ee.Number(y));
  });
  var images = years.map(function (y) {
    return integrateYear(ee.Number(y));
  });
  return ee.ImageCollection.fromImages(images).toBands().rename(bandNames);
}

function buildExportImage() {
  return annualMultibandStack()
    .updateMask(MASK_EXPORT)
    .clip(EXPORT_REGION)
    .set({
      collection: CONFIG.collection,
      step: CONFIG.step,
      version: CONFIG.postProcessVersion
    });
}

// -----------------------------------------------------------------------------
// Preview
// -----------------------------------------------------------------------------
if (CONFIG.previewOnMap) {
  var yPrev = CONFIG.previewYear;
  var vis = {
    min: CLASS_PALETTE.min,
    max: CLASS_PALETTE.max,
    palette: CLASS_PALETTE.colors
  };

  var e1p = yearLayer(IMG_E1, yPrev);
  var e36p = yearLayer(IMG_E36, yPrev);
  var e6s2p = yearLayer(IMG_E6S2, yPrev);
  var e6s5p = yearLayer(IMG_E6S5, yPrev);
  var e789p = yearLayer(IMG_E789, yPrev);
  var nationalPreview = integrateNationalYear(yPrev);
  var zone4Preview = blendZone4(e6s5p, e789p);
  var integrated = integrateYear(yPrev).updateMask(MASK_EXPORT);

  Map.addLayer(GEOM_NCS, {color: '888888'}, 'Macrozones N+C+Sur', false);
  Map.addLayer(EXPORT_REGION, {color: '00FFFF'}, 'Export region', false);
  Map.addLayer(integrated, vis, 'Integrated N+C+Sur ' + yPrev, true);

  if (CONFIG.showExportMasks) {
    Map.addLayer(maskNCS200.selfMask(), {palette: ['#4daf4a']}, 'N+C+Sur +200 m', false);
    Map.addLayer(maskNCS5km.selfMask(), {palette: ['#a6d854']}, 'N+C+Sur +5 km cap', false);
    Map.addLayer(MASK_CHILE_5KM.selfMask(), {palette: ['#cccccc']}, 'Chile 5 km raster', false);
    Map.addLayer(southClip.selfMask(), {palette: ['#ff7f00']}, 'South clip (Austral strip)', false);
    Map.addLayer(MASK_EXPORT.selfMask(), {palette: ['#984ea3']}, 'Final export mask', false);
  }

  if (CONFIG.showTiles) {
    Map.addLayer(e1p.updateMask(MASK_EXPORT), vis, 'E1 ' + yPrev, false);
    Map.addLayer(e36p.updateMask(MASK_EXPORT), vis, 'E3-6S1 ' + yPrev, false);
    Map.addLayer(e6s2p.updateMask(MASK_EXPORT), vis, 'E6S2 ' + yPrev, false);
    Map.addLayer(e6s5p.updateMask(MASK_EXPORT), vis, 'E6S5 ' + yPrev, false);
    Map.addLayer(nationalPreview.updateMask(MASK_EXPORT), vis, 'National (no E789) ' + yPrev, false);
  }

  if (CONFIG.showE789) {
    Map.addLayer(e789p.updateMask(MASK_EXPORT), vis, 'E789 ' + yPrev, false);
  }

  if (CONFIG.showOverlapZones) {
    Map.addLayer(CONFIG.overlapZone1, {color: 'd63000'}, 'Zone 1 E1/E36', false);
    Map.addLayer(CONFIG.overlapZone2, {color: '98ff00'}, 'Zone 2 E36/E6S2', false);
    Map.addLayer(CONFIG.overlapZone3, {color: '0b4a8b'}, 'Zone 3 E6S2/E6S5', false);
    Map.addLayer(CONFIG.overlapZone4, {color: 'd63000'}, 'Zone 4 E789/E6S5', false);
    Map.addLayer(zone4Preview.updateMask(MASK_EXPORT), vis, 'Zone 4 blend ' + yPrev, false);
  }

  Map.centerObject(EXPORT_REGION, 5);
}

// -----------------------------------------------------------------------------
// Export
// -----------------------------------------------------------------------------
print('Collection 01 | Step 02 integrate gap-fill (Norte + Centro + Sur)');
print('Years:', CONFIG.yearMin, '–', CONFIG.yearMax);
print('Macrozone vector:', CONFIG.macrozoneVector);
print('MZG values:', MZ_CHILE.aggregate_array('MZG').distinct());
print('Austral overlap buffer (m):', CONFIG.bufferAustralOverlapM);
print('International overlap raster:', CONFIG.chile5kmRaster);

if (CONFIG.runExport) {
  var exportImage = buildExportImage().uint8();
  print('Export bands:', exportImage.bandNames());
  Export.image.toAsset({
    image: exportImage,
    description: CONFIG.exportDescription,
    assetId: CONFIG.exportAsset,
    region: EXPORT_REGION,
    scale: CONFIG.scale,
    crs: CONFIG.exportCrs,
    maxPixels: 1e13,
    pyramidingPolicy: {'.default': 'mode'}
  });
  print('Export asset:', CONFIG.exportAsset);
} else {
  print('Export disabled (CONFIG.runExport = false). Enable after mask preview is OK.');
}
