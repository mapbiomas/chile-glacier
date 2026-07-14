/**
 * Step 04 — Spatial filter + final export (Norte + Centro + Sur integrated).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  step 03 temporal multiband asset (bands c_YYYY).
 * Output: final spatially filtered multiband stack exported to INTEGRACION.
 * Next:   use exported asset in step 05 (Chile + Patagonia integration).
 *
 * Removes glacier patches below a macrozone-specific minimum area. Optionally:
 *   - rescues glacier pixels within selected glacier-inventory classes;
 *   - masks pixels outside Chile (this removes the 5 km Argentina overlap).
 *
 * The inventory is only a location mask where the minimum-area removal is
 * relaxed. It does not impose inventory area or glacier presence: rescue is
 * restricted to pixels classified as glacier in each year.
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
  step: '04_spatial_filter_ncs',
  postProcessVersion: 'p2CRI-GCT',

  integrationAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION',
  inputTemporalAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION/glacier_mz123_step03-temporal-p2',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',

  glacierInventory:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario',
  macrozoneVector:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/VECTOR/MZ_CHILE_v3',

  /** Minimum connected glacier-patch area (ha) by glaciological macrozone. */
  minAreaHaByMacrozone: {
    1: {name: 'Norte', minHa: 1},
    2: {name: 'Centro', minHa: 1},
    3: {name: 'Sur', minHa: 1},
    4: {name: 'Austral', minHa: 2}
  },
  minAreaHaOutsideMacrozones: 1,
  connectedMaxPixels: 200,

  rescueInventory: true,
  inventoryClassProperty: 'CLASIFICA',
  rescueInventoryClasses: ['GLACIARETE'],
  filterInventoryRescueByClass: true,

  chileRaster:
    'projects/mapbiomas-chile/assets/ANCILLARY_DATA/STATISTICS/COLLECTION1/VERSION-1/nivel-politico-1-raster',
  applyChileMask: false,
  reprojectChileMask: false,

  scale: 30,
  exportDestination: 'asset',
  exportRegionMode: 'eco',
  exportBaseName: 'glacier_mz123_step04-final',

  previewOnMap: true,
  previewYear: 2025,
  verifyNoNotObserved: true,
  runExport: false
};

// -----------------------------------------------------------------------------
// Auxiliary layers
// -----------------------------------------------------------------------------
var INVENTORY = ee.FeatureCollection(CONFIG.glacierInventory);
var MZ_CHILE_RAW = ee.FeatureCollection(CONFIG.macrozoneVector);

// Codes aligned with MZ_CHILE_v3: Norte=1, Centro=2, Sur=3, Austral=4.
var MACROZONE_FC = MZ_CHILE_RAW.map(function (feature) {
  var name = ee.String(feature.get('MZG'));
  var code = ee.Number(
    ee.Algorithms.If(
      name.equals('Norte'),
      1,
      ee.Algorithms.If(
        name.equals('Centro'),
        2,
        ee.Algorithms.If(
          name.equals('Sur'),
          3,
          ee.Algorithms.If(name.equals('Austral'), 4, null)
        )
      )
    )
  );
  return feature.set({cod: code, nombre: name});
});

var MACROZONE_IMG = MACROZONE_FC.filter(ee.Filter.notNull(['cod']))
  .reduceToImage(['cod'], ee.Reducer.first())
  .rename('cod')
  .toUint8();

// -----------------------------------------------------------------------------
// Stack and region helpers
// -----------------------------------------------------------------------------
function loadStackFromMultibandAsset(assetId, renameBand, yearMin, yearMax) {
  var image = ee.Image(assetId);
  var years = ee.List.sequence(yearMin, yearMax);
  var images = years.map(function (year) {
    year = ee.Number(year);
    var band = ee.String(CONFIG.bandPrefix).cat('_').cat(year.format('%d'));
    return image.select([band]).rename(renameBand).set('year', year);
  });
  return ee.ImageCollection.fromImages(images);
}

function yearLayer(stack, year, band) {
  return ee.Image(stack.filter(ee.Filter.eq('year', year)).first()).select(band);
}

function regionFromAsset(assetId) {
  return ee.Image(assetId).geometry();
}

function inventoryInRegion(inventory, region) {
  return inventory.filterBounds(region);
}

function inventoryForRescue(inventoryEco, filterByClass, classProperty, classes) {
  if (filterByClass) {
    return inventoryEco.filter(ee.Filter.inList(classProperty, classes));
  }
  return inventoryEco;
}

// -----------------------------------------------------------------------------
// Spatial parameters
// -----------------------------------------------------------------------------
function buildMinPixelsByMacrozone(
  macrozoneImg,
  thresholds,
  regionEco,
  defaultMinHa,
  pixelAreaHa
) {
  var codes = Object.keys(thresholds).map(function (key) {
    return parseInt(key, 10);
  });
  var minAreaList = codes.map(function (code) {
    return thresholds[code].minHa;
  });

  return macrozoneImg
    .clip(ee.Geometry(regionEco))
    .remap(ee.List(codes), ee.List(minAreaList))
    .unmask(defaultMinHa)
    .divide(pixelAreaHa)
    .ceil()
    .toUint16()
    .rename('minPx');
}

function buildInventoryRescue(inventoryEco, regionEco) {
  return ee.Image(0)
    .byte()
    .paint(inventoryEco, 1)
    .clip(regionEco)
    .rename('rescue');
}

function rescueMask(inventoryRescueEco, regionEco, enabled) {
  if (enabled) {
    return buildInventoryRescue(inventoryRescueEco, regionEco);
  }
  return ee.Image(0).byte().clip(regionEco).rename('rescue');
}

function chileMaskOnGrid(referenceImage, scale, reproject) {
  var mask = ee.Image(CONFIG.chileRaster).gt(0);
  if (reproject) {
    mask = mask.reproject({
      crs: referenceImage.projection(),
      scale: scale
    });
  }
  return mask.rename('chile');
}

// -----------------------------------------------------------------------------
// Spatial filter
// -----------------------------------------------------------------------------
function spatialFilter(
  stack,
  minPixelsImg,
  rescueImg,
  glacierClass,
  nonGlacierClass,
  maxConnectedPixels,
  scale,
  applyChileMask,
  reprojectChileMask
) {
  maxConnectedPixels = maxConnectedPixels || 200;
  scale = scale || 30;

  return stack.map(function (img) {
    img = ee.Image(img);
    var countryMask = applyChileMask
      ? chileMaskOnGrid(img, scale, reprojectChileMask)
      : ee.Image(1).rename('chile');

    var glacier = img.select('c_post').eq(glacierClass).updateMask(countryMask);
    var patchSize = glacier
      .selfMask()
      .connectedPixelCount(maxConnectedPixels, true);
    var passesArea = patchSize.gte(minPixelsImg).unmask(0);
    var rescued = rescueImg.unmask(0).and(countryMask);

    // Rescue preserves only pixels already classified as glacier that year.
    var keepGlacier = passesArea.or(rescued).and(glacier);
    var output = keepGlacier
      .multiply(glacierClass)
      .add(keepGlacier.eq(0).multiply(nonGlacierClass))
      .rename('c_post');

    if (applyChileMask) {
      output = output.updateMask(countryMask);
    }

    return output
      .toUint8()
      .copyProperties(img, ['year'])
      .set('year', img.get('year'));
  });
}

// -----------------------------------------------------------------------------
// Export helpers
// -----------------------------------------------------------------------------
function stackToMultibandImage(stack, band, prefix) {
  var sorted = stack.sort('year');
  var n = sorted.size();
  var list = sorted.toList(n);
  var images = ee.List.sequence(0, n.subtract(1)).map(function (index) {
    index = ee.Number(index);
    var image = ee.Image(list.get(index));
    var year = ee.Number(image.get('year'));
    return image
      .select(band)
      .rename(ee.String(prefix).cat('_').cat(year.format('%d')));
  });

  return ee.Image(
    images.iterate(function (image, accumulator) {
      return ee.Image(accumulator).addBands(ee.Image(image));
    }, ee.Image([]))
  );
}

function exportRegionForMaps(mode, regionEco, regionGraphic, macrozoneFc) {
  if (mode === 'graphic') {
    return ee.Geometry(regionGraphic);
  }
  if (mode === 'macrozonas') {
    return macrozoneFc.geometry();
  }
  return ee.Geometry(regionEco);
}

function exportClassificationImage(
  image,
  description,
  assetId,
  region,
  scale,
  destination
) {
  var params = {
    image: image.uint8(),
    description: description,
    region: region,
    scale: scale,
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
      maxPixels: params.maxPixels,
      pyramidingPolicy: params.pyramidingPolicy
    });
  }

  if (destination === 'drive' || destination === 'both') {
    Export.image.toDrive({
      image: params.image,
      description: params.description,
      folder: 'GEE_glacier_postprocess',
      fileNamePrefix: description,
      region: params.region,
      scale: params.scale,
      maxPixels: params.maxPixels,
      pyramidingPolicy: params.pyramidingPolicy
    });
  }
}

// -----------------------------------------------------------------------------
// Preview
// -----------------------------------------------------------------------------
function addPreviewLayers(
  temporalStack,
  finalStack,
  inventoryEco,
  inventoryRescueEco,
  macrozoneImg,
  minPixelsImg,
  rescueImg,
  year,
  regionEco
) {
  var vis = {
    min: CLASS_PALETTE.min,
    max: CLASS_PALETTE.max,
    palette: CLASS_PALETTE.colors
  };
  var temporal = yearLayer(temporalStack, year, 'c_post');
  var final = yearLayer(finalStack, year, 'c_post');

  Map.addLayer(temporal, vis, 'Temporal + Rule C ' + year, false);
  Map.addLayer(final, vis, 'Final spatial ' + year, true);
  Map.addLayer(
    temporal
      .eq(CLASS_VALUES.glacier)
      .and(final.eq(CLASS_VALUES.nonGlacier))
      .selfMask(),
    {palette: ['#FF6600']},
    'Glacier removed by spatial filter',
    false
  );

  if (CONFIG.rescueInventory) {
    Map.addLayer(
      rescueImg.selfMask(),
      {palette: ['#FFFF00']},
      'Inventory rescue mask',
      false
    );
    Map.addLayer(
      ee.Image(0).byte().paint(inventoryRescueEco, 1, 2).selfMask(),
      {palette: ['#FF00FF']},
      'Rescued inventory classes (outline)',
      false
    );
  }

  Map.addLayer(
    macrozoneImg.clip(regionEco).selfMask(),
    {
      min: 1,
      max: 4,
      palette: ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3']
    },
    'Macrozone (1=N, 2=C, 3=S, 4=A)',
    false
  );
  Map.addLayer(
    minPixelsImg.selfMask(),
    {min: 1, max: 50, palette: ['#edf8fb', '#8856a7']},
    'Minimum pixels by macrozone',
    false
  );

  if (CONFIG.applyChileMask) {
    Map.addLayer(
      chileMaskOnGrid(final, CONFIG.scale, CONFIG.reprojectChileMask).selfMask(),
      {palette: ['#cccccc']},
      'Chile mask',
      false
    );
  }

  Map.addLayer(
    ee.Image(0).byte().paint(inventoryEco, 1, 2).clip(regionEco).selfMask(),
    {palette: ['FFD700']},
    'Glacier inventory (all classes)',
    true
  );
  Map.centerObject(regionEco, 4);
}

// -----------------------------------------------------------------------------
// Main execution
// -----------------------------------------------------------------------------
var inputImage = ee.Image(CONFIG.inputTemporalAsset);
var regionEco = regionFromAsset(CONFIG.inputTemporalAsset);
var inventoryEco = inventoryInRegion(INVENTORY, regionEco);
var inventoryRescueEco = inventoryForRescue(
  inventoryEco,
  CONFIG.filterInventoryRescueByClass,
  CONFIG.inventoryClassProperty,
  CONFIG.rescueInventoryClasses
);
var regionExport = exportRegionForMaps(
  CONFIG.exportRegionMode,
  regionEco,
  regionEco,
  MACROZONE_FC
);

var macrozoneEco = MACROZONE_IMG.clip(regionEco);
var pixelAreaHa = (CONFIG.scale * CONFIG.scale) / 10000;
var minPixelsImg = buildMinPixelsByMacrozone(
  macrozoneEco,
  CONFIG.minAreaHaByMacrozone,
  regionEco,
  CONFIG.minAreaHaOutsideMacrozones,
  pixelAreaHa
);
var inventoryRescueImg = rescueMask(
  inventoryRescueEco,
  regionEco,
  CONFIG.rescueInventory
);

var temporalStack = loadStackFromMultibandAsset(
  CONFIG.inputTemporalAsset,
  'c_post',
  CONFIG.yearMin,
  CONFIG.yearMax
);

if (CONFIG.verifyNoNotObserved) {
  var notObservedCheck = stackToMultibandImage(
    temporalStack,
    'c_post',
    CONFIG.bandPrefix
  );
  print(
    'Class 27 check in step 03 (expected 0):',
    notObservedCheck.eq(CLASS_VALUES.notObserved).reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: regionEco,
      scale: CONFIG.scale,
      maxPixels: 1e13
    })
  );
}

var finalStack = spatialFilter(
  temporalStack,
  minPixelsImg,
  inventoryRescueImg,
  CLASS_VALUES.glacier,
  CLASS_VALUES.nonGlacier,
  CONFIG.connectedMaxPixels,
  CONFIG.scale,
  CONFIG.applyChileMask,
  CONFIG.reprojectChileMask
);

var exportDescription =
  CONFIG.exportBaseName + '-' + CONFIG.postProcessVersion;
var exportAssetId =
  CONFIG.integrationAssetBase + '/' + exportDescription;
var exportImage = stackToMultibandImage(
  finalStack,
  'c_post',
  CONFIG.bandPrefix
);

// -----------------------------------------------------------------------------
// Logs
// -----------------------------------------------------------------------------
print('Collection 01 | Step 04 spatial filter + final export (MZ123)');
print('Input:', CONFIG.inputTemporalAsset);
print('Input bands:', inputImage.bandNames());
print('Export bands:', exportImage.bandNames());
print('Inventory class property:', CONFIG.inventoryClassProperty);
print(
  'Inventory class histogram (verify exact labels):',
  inventoryEco.aggregate_histogram(CONFIG.inventoryClassProperty)
);
print(
  'Inventory rescue:',
  CONFIG.rescueInventory ? 'enabled' : 'disabled',
  '| classes:',
  CONFIG.filterInventoryRescueByClass
    ? CONFIG.rescueInventoryClasses
    : 'all inventory classes'
);
print('Inventory features in region:', inventoryEco.size());
print('Rescue inventory features:', inventoryRescueEco.size());
print(
  'Chile mask:',
  CONFIG.applyChileMask
    ? CONFIG.reprojectChileMask
      ? 'enabled (reprojected)'
      : 'enabled (native EPSG:4326 grid)'
    : 'disabled'
);
print('Chile mask enabled removes the 5 km Argentina overlap.');
print(
  'Minimum area (ha) N/C/S/A:',
  CONFIG.minAreaHaByMacrozone[1].minHa,
  '/',
  CONFIG.minAreaHaByMacrozone[2].minHa,
  '/',
  CONFIG.minAreaHaByMacrozone[3].minHa,
  '/',
  CONFIG.minAreaHaByMacrozone[4].minHa
);

// -----------------------------------------------------------------------------
// Export
// -----------------------------------------------------------------------------
if (CONFIG.runExport) {
  exportClassificationImage(
    exportImage.set({
      collection: CONFIG.collection,
      step: CONFIG.step,
      tile: 'MZ123',
      input_temporal: CONFIG.inputTemporalAsset,
      version: CONFIG.postProcessVersion,
      inventory_rescue: CONFIG.rescueInventory,
      rescue_filter_by_class: CONFIG.filterInventoryRescueByClass,
      rescue_classes: CONFIG.filterInventoryRescueByClass
        ? CONFIG.rescueInventoryClasses.join('|')
        : 'all',
      chile_mask: CONFIG.applyChileMask
    }),
    exportDescription,
    exportAssetId,
    regionExport,
    CONFIG.scale,
    CONFIG.exportDestination
  );
  print('Export task:', exportDescription);
  print('Export asset:', exportAssetId);
} else {
  print('Export disabled (CONFIG.runExport = false).');
}

if (CONFIG.previewOnMap) {
  addPreviewLayers(
    temporalStack,
    finalStack,
    inventoryEco,
    inventoryRescueEco,
    macrozoneEco,
    minPixelsImg,
    inventoryRescueImg,
    CONFIG.previewYear,
    regionEco
  );
}
