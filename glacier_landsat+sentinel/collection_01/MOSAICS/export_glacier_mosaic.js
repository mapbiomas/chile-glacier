/**
 * Glacier mosaic export — template (Chile).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Single script for all zones. Configure the block below, then Run.
 * Builds mosaics via get_images_landsat or get_images_sentinel (auto-selected
 * from the sensor in each YearsSensors row) and exports to Earth Engine assets.
 *
 * Mosaic bands: swir1, nir, red, ndsi, andsi
 */

// -----------------------------------------------------------------------------
// GEE module path (update to your published assets)
// -----------------------------------------------------------------------------
var MODULES = 'users/mapbiomas-chile/GLACIERS/MODULES';
var getImagesLandsat = require(MODULES + '/getimages/get_images_landsat');
var getImagesSentinel = require(MODULES + '/getimages/get_images_sentinel');

// -----------------------------------------------------------------------------
// Configuration — edit per run
// -----------------------------------------------------------------------------
var CONFIG = {
  collection: '01',
  zoneId: 'E6S5_ZS',
  regionLabel: 'E6S5-ZS',
  version: 1,
  exportToAsset: true,
  previewOnMap: true,

  // Area used to query images (FeatureCollection or Geometry)
  imageCollectionArea: ee.FeatureCollection([
    ee.Feature(ee.Geometry.Polygon([[
      [-72.93637647643504, -41.823557373616055],
      [-72.95285596862254, -41.9830054371599],
      [-72.87045850768504, -42.556366755873995],
      [-72.88626199701098, -42.94515209082459],
      [-73.16201159826235, -43.33395601863715],
      [-73.30272752759488, -43.9564518349007],
      [-72.97588426587613, -44.01178695515097],
      [-72.78362352368863, -44.067070494371386],
      [-72.63530809400113, -44.09666545696591],
      [-72.50896532056363, -44.12230244922305],
      [-72.41558153150113, -44.15384040473434],
      [-72.21772576168753, -44.198697030628104],
      [-72.01722527340628, -44.26757513065289],
      [-71.57777214840628, -44.36583256946062],
      [-71.36800368631407, -44.447055421351386],
      [-71.15916791376478, -44.10360019525065],
      [-71.20752816617572, -43.4376345476248],
      [-71.43672212247968, -42.678645736678845],
      [-71.07966645841718, -41.76746692611949],
      [-71.37628493204816, -41.58695982519701],
      [-71.79101881876693, -41.59312244236086],
      [-72.04095778361066, -41.64240219970888],
      [-72.22223219767316, -41.599284471227534],
      [-72.50238356486066, -41.62392670342115],
      [-72.70563063517316, -41.63419152179839],
      [-72.83181984185528, -41.72073250547068]
    ]]))
  ]),

  // Export extent (null = same as imageCollectionArea)
  exportGeometry: null,

  // If true, mosaic is masked to exportGeometry before export
  clipMosaicToExportArea: false,

  // Landsat (ignored for Sentinel rows)
  qaProfile: 'cloud_shadow',
  geometricRmseMax: null,
  medianSort: 'cloud_cover',

  // Sentinel (ignored for Landsat rows)
  qaBand: 'cs_cdf',

  glacierInventory: 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario',
  glacierBufferM: 8000,

  exportAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS',
  scale: 30,
  maxPixels: 1e13
};

/**
 * YearsSensors rows:
 *   Landsat:  [year, satellite, t0, t1, maxCloudCover]
 *   Sentinel: [year, satellite, t0, t1, maxCloudCover, cs_threshold]
 *
 * satellite: l4 | l5 | l7 | l5l7 | l8 | l9 | s2_l1c | s2_l2a | s2
 */
var YearsSensors = [
  [2017, 's2_l1c', '2017-01-01', '2017-05-01', 60, 0.8]
];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function isSentinel(sensor) {
  return String(sensor).indexOf('s2') === 0;
}

function getWorkGeometry(area) {
  return ee.Geometry(area.geometry());
}

function getExportGeometry(config) {
  if (config.exportGeometry) {
    return ee.Geometry(config.exportGeometry);
  }
  return getWorkGeometry(config.imageCollectionArea);
}

var exportGeom = getExportGeometry(CONFIG);
var exportMask = ee.Image(0).paint(exportGeom, 1).selfMask();

var glaciers = ee.FeatureCollection(CONFIG.glacierInventory)
  .filterBounds(CONFIG.imageCollectionArea)
  .map(function (feat) {
    return feat.buffer(CONFIG.glacierBufferM);
  });

if (CONFIG.previewOnMap) {
  Map.addLayer(
    glaciers.style({fillColor: '000000', color: '00000000'}),
    {},
    'Glaciers ' + CONFIG.regionLabel,
    false
  );
  Map.addLayer(
    CONFIG.imageCollectionArea,
    {},
    'Image collection area ' + CONFIG.regionLabel,
    false
  );
  Map.addLayer(exportGeom, {}, 'Export area ' + CONFIG.regionLabel, false);
}

// -----------------------------------------------------------------------------
// Processing loop
// -----------------------------------------------------------------------------
YearsSensors.forEach(function (row) {
  var year = row[0];
  var sensor = row[1];
  var sentinel = isSentinel(sensor);
  var getImages = sentinel ? getImagesSentinel : getImagesLandsat;

  var param = {
    t0: row[2],
    t1: row[3],
    satellite: sensor,
    cloud_cover: row[4],
    qaProfile: CONFIG.qaProfile,
    medianSort: CONFIG.medianSort
  };

  if (!sentinel && CONFIG.geometricRmseMax != null) {
    param.geometricRmseMax = CONFIG.geometricRmseMax;
  }

  if (sentinel) {
    param.qa_band = CONFIG.qaBand;
    if (row.length > 5 && row[5] != null) {
      param.cs_threshold = row[5];
    }
  }

  var result = getImages.getImages(param, [], CONFIG.imageCollectionArea);
  var mosaic = result[0];
  var collection = result[1];

  if (CONFIG.clipMosaicToExportArea) {
    mosaic = mosaic.updateMask(exportMask);
  }

  print('Year ' + year + ' | sensor ' + sensor + ' | images:', collection.size());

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

  if (CONFIG.exportToAsset) {
    var description =
      'Mosaic-' + CONFIG.regionLabel + '-' + year + '-' + CONFIG.version;
    var assetId =
      CONFIG.exportAssetRoot + '/' + CONFIG.zoneId + '/' + description;

    mosaic = mosaic
      .set('collection', CONFIG.collection)
      .set('year', year)
      .set('region', CONFIG.regionLabel)
      .set('version', CONFIG.version);

    Export.image.toAsset({
      image: mosaic,
      description: description,
      assetId: assetId,
      scale: CONFIG.scale,
      pyramidingPolicy: {'.default': 'mode'},
      maxPixels: CONFIG.maxPixels,
      region: exportGeom
    });
  }
});
