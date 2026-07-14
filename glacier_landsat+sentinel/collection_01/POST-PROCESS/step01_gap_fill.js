/**
 * Step 01 — Bidirectional gap-fill (glacier classification stack).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  annual classification ImageCollection for one tile (e.g. E6S2).
 * Output: multiband image (bands c_YYYY) exported to GEE assets.
 * Next:   NCS → step 02 integrate | Patagonia (E7-8-9) → PATAGONIA/step02 water.
 *
 * Valid classes: 25 non-glacier | 27 not observed | 34 glacier.
 * Gap-fill replaces only class 27 when bidirectional rules are met.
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
  step: '01_gap_fill',
  postProcessVersion: 'p1',

  classificationCollection:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/E6S2',

  yearMin: 1998,
  yearMax: 2025,

  notObservedClass: CLASS_VALUES.notObserved,
  maxGapFill: 5,
  maxGapFillEdge: 2,

  scale: 30,
  exportDestination: 'asset',
  exportAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS',

  previewYear: 2008,
  previewOnMap: true,
  runExport: false,

  // Expected classification version suffix per year (system:index …-YEAR-V)
  yearVersionMap: {
    '1998': 2, '1999': 3, '2000': 2, '2001': 2, '2002': 2, '2003': 2,
    '2004': 2, '2005': 2, '2006': 2, '2007': 2, '2008': 2, '2009': 2,
    '2010': 2, '2011': 3, '2012': 3, '2013': 3, '2014': 3, '2015': 3,
    '2016': 2, '2017': 2, '2018': 2, '2019': 2, '2020': 2, '2021': 2,
    '2022': 2, '2023': 2, '2024': 2, '2025': 2
  }
};

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function loadAnnualStack(collectionPath, yearMin, yearMax, versionByYear) {
  var versionDict = ee.Dictionary(versionByYear);

  var ic = ee
    .ImageCollection(collectionPath)
    .filter(ee.Filter.gte('year', yearMin))
    .filter(ee.Filter.lte('year', yearMax))
    .map(function (img) {
      return ee.Image(img).select(0).rename('c').copyProperties(img, img.propertyNames());
    });

  var years = ee.List(ic.aggregate_array('year')).distinct().sort();
  var stack = years.map(function (y) {
    y = ee.Number(y);
    var version = ee.Number(versionDict.get(y.format('%d')));
    var suffix = ee.String('-').cat(y.format('%d')).cat('-').cat(version.format('%d'));

    var yearImage = ic
      .filter(ee.Filter.eq('year', y))
      .filter(ee.Filter.stringEndsWith('system:index', suffix))
      .first();

    return ee.Image(yearImage).rename('c').toUint8().set('year', y);
  });

  return ee.ImageCollection.fromImages(stack);
}

function exportRegionFromCollection(collectionPath, yearMin, yearMax) {
  return ee
    .ImageCollection(collectionPath)
    .filter(ee.Filter.gte('year', yearMin))
    .filter(ee.Filter.lte('year', yearMax))
    .geometry();
}

function bidirectionalGapFill(stack, notObservedClass, maxGap, maxGapEdge) {
  maxGap = maxGap || 5;
  maxGapEdge = maxGapEdge || 2;

  var sorted = stack.sort('year');
  var imageList = sorted.toList(sorted.size());
  var years = ee.List(sorted.aggregate_array('year'));
  var n = imageList.size();

  function toPair(img) {
    img = ee.Image(img).select('c');
    var isValid = img.neq(notObservedClass);
    return ee.Image.cat([img.toUint8().rename('val'), isValid.toUint8().rename('valid')]);
  }

  var pairs = imageList.map(toPair);

  var first = ee.Image(pairs.get(0));
  var firstValid = first.select('valid');
  var forwardSeed = ee.Image.cat([
    first.select('val').multiply(firstValid).rename('fwd_val'),
    ee.Image(0).toUint16().rename('fwd_dist'),
    firstValid.rename('fwd_valid')
  ]);

  function forwardStep(currentPair, accumulator) {
    var acc = ee.List(accumulator);
    var last = ee.Image(acc.get(0));
    var outputs = ee.List(acc.get(1));
    var current = ee.Image(currentPair);
    var currentVal = current.select('val');
    var currentValid = current.select('valid');
    var lastVal = last.select('fwd_val');
    var lastDist = last.select('fwd_dist');
    var lastValid = last.select('fwd_valid');
    var newValid = currentValid.or(lastValid);
    var newVal = lastVal.where(currentValid, currentVal).rename('fwd_val');
    var newDist = lastDist.add(1).where(currentValid, 0).toUint16().rename('fwd_dist');
    var newImage = ee.Image.cat([newVal, newDist, newValid.rename('fwd_valid')]);
    return ee.List([newImage, outputs.add(newImage)]);
  }

  var forwardList = ee.List(
    ee.List(pairs.slice(1)).iterate(forwardStep, ee.List([forwardSeed, ee.List([forwardSeed])]))
  ).get(1);

  var pairsReverse = pairs.reverse();
  var firstReverse = ee.Image(pairsReverse.get(0));
  var firstReverseValid = firstReverse.select('valid');
  var backwardSeed = ee.Image.cat([
    firstReverse.select('val').multiply(firstReverseValid).rename('bwd_val'),
    ee.Image(0).toUint16().rename('bwd_dist'),
    firstReverseValid.rename('bwd_valid')
  ]);

  function backwardStep(currentPair, accumulator) {
    var acc = ee.List(accumulator);
    var last = ee.Image(acc.get(0));
    var outputs = ee.List(acc.get(1));
    var current = ee.Image(currentPair);
    var currentVal = current.select('val');
    var currentValid = current.select('valid');
    var lastVal = last.select('bwd_val');
    var lastDist = last.select('bwd_dist');
    var lastValid = last.select('bwd_valid');
    var newValid = currentValid.or(lastValid);
    var newVal = lastVal.where(currentValid, currentVal).rename('bwd_val');
    var newDist = lastDist.add(1).where(currentValid, 0).toUint16().rename('bwd_dist');
    var newImage = ee.Image.cat([newVal, newDist, newValid.rename('bwd_valid')]);
    return ee.List([newImage, outputs.add(newImage)]);
  }

  var backwardListReverse = ee.List(
    ee.List(pairsReverse.slice(1)).iterate(backwardStep, ee.List([backwardSeed, ee.List([backwardSeed])]))
  ).get(1);
  var backwardList = ee.List(backwardListReverse).reverse();

  var forwardImages = ee.List(forwardList);
  var backwardImages = ee.List(backwardList);

  var filled = ee.List.sequence(0, n.subtract(1)).map(function (idx) {
    idx = ee.Number(idx);
    var original = ee.Image(imageList.get(idx)).select('c');
    var forward = ee.Image(forwardImages.get(idx));
    var backward = ee.Image(backwardImages.get(idx));
    var year = years.get(idx);

    var forwardVal = forward.select('fwd_val');
    var forwardDist = forward.select('fwd_dist');
    var forwardValid = forward.select('fwd_valid');
    var backwardVal = backward.select('bwd_val');
    var backwardDist = backward.select('bwd_dist');
    var backwardValid = backward.select('bwd_valid');

    var isNotObserved = original.eq(notObservedClass);
    var bothValid = forwardValid.and(backwardValid);
    var valuesMatch = forwardVal.eq(backwardVal);
    var withinGap = forwardDist.add(backwardDist).lte(maxGap);
    var fillInterior = isNotObserved.and(bothValid).and(valuesMatch).and(withinGap);
    var fillStartEdge = isNotObserved.and(forwardValid.eq(0)).and(backwardValid.eq(1)).and(backwardDist.lte(maxGapEdge));
    var fillEndEdge = isNotObserved.and(backwardValid.eq(0)).and(forwardValid.eq(1)).and(forwardDist.lte(maxGapEdge));

    var fillValue = forwardVal.where(fillStartEdge, backwardVal);
    var canFill = fillInterior.or(fillStartEdge).or(fillEndEdge);

    return original.where(canFill, fillValue).rename('c').toUint8().set('year', year);
  });

  return ee.ImageCollection.fromImages(filled);
}

function stackToMultibandImage(stack, bandName, prefix) {
  var sorted = stack.sort('year');
  var n = sorted.size();
  var imageList = sorted.toList(n);
  var bands = ee.List.sequence(0, n.subtract(1)).map(function (i) {
    return ee.Image(imageList.get(ee.Number(i))).select(bandName).rename('b');
  });
  var multiband = ee.ImageCollection.fromImages(bands).toBands();
  var bandNames = ee.List.sequence(0, n.subtract(1)).map(function (i) {
    var year = ee.Number(ee.Image(imageList.get(ee.Number(i))).get('year'));
    return ee.String(prefix).cat('_').cat(year.format('%d'));
  });
  return multiband.rename(bandNames);
}

function tileNameFromPath(collectionPath) {
  return String(collectionPath).split('/').pop();
}

function exportImage(image, description, assetId, region, scale, destination) {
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
      fileNamePrefix: params.description,
      region: params.region,
      scale: params.scale,
      maxPixels: params.maxPixels,
      pyramidingPolicy: params.pyramidingPolicy
    });
  }
}

// -----------------------------------------------------------------------------
// Run
// -----------------------------------------------------------------------------
var rawStack = loadAnnualStack(
  CONFIG.classificationCollection,
  CONFIG.yearMin,
  CONFIG.yearMax,
  CONFIG.yearVersionMap
);

var gapFilledStack = bidirectionalGapFill(
  rawStack,
  CONFIG.notObservedClass,
  CONFIG.maxGapFill,
  CONFIG.maxGapFillEdge
);

var tileName = tileNameFromPath(CONFIG.classificationCollection);
var exportRegion = exportRegionFromCollection(
  CONFIG.classificationCollection,
  CONFIG.yearMin,
  CONFIG.yearMax
);

var gapFillMultiband = stackToMultibandImage(gapFilledStack, 'c', 'c').set({
  collection: CONFIG.collection,
  step: CONFIG.step,
  ecorregion: tileName,
  version: CONFIG.postProcessVersion
});

var exportDescription = tileName + '-step01-gap-' + CONFIG.postProcessVersion;
var exportAssetId =
  CONFIG.exportAssetBase + '/' + tileName + '/' + exportDescription;

print('Collection 01 | Step 01 gap-fill');
print('Tile:', tileName);
print('Years after gap-fill:', gapFilledStack.size());
print('Export asset:', exportAssetId);
print('→ NCS: step 02 integrate | Patagonia E7-8-9: PATAGONIA/step02 water');

if (CONFIG.runExport) {
  exportImage(
    gapFillMultiband,
    exportDescription,
    exportAssetId,
    exportRegion,
    CONFIG.scale,
    CONFIG.exportDestination
  );
  print('Export task enqueued. Panel Tasks → Run.');
} else {
  print('Export disabled (CONFIG.runExport = false).');
}

if (CONFIG.previewOnMap) {
  var vis = {
    min: CLASS_PALETTE.min,
    max: CLASS_PALETTE.max,
    palette: CLASS_PALETTE.colors
  };

  Map.addLayer(
    gapFilledStack.filter(ee.Filter.eq('year', CONFIG.previewYear)).first().select('c'),
    vis,
    'After gap-fill ' + CONFIG.previewYear,
    true
  );
  Map.addLayer(
    rawStack.filter(ee.Filter.eq('year', CONFIG.previewYear)).first().select('c'),
    vis,
    'Raw ' + CONFIG.previewYear,
    false
  );
  Map.centerObject(exportRegion, 8);
}
