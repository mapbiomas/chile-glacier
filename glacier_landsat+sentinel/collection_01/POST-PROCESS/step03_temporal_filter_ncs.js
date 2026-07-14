/**
 * Step 03 — Asymmetric temporal filter + Rule C (Norte + Centro + Sur integrated).
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  step 02 multiband integrated asset (bands c_YYYY).
 * Output: temporally filtered multiband stack exported to INTEGRACION.
 * Next:   use exported asset in step 04 (spatial filter + final export).
 *
 * Applies to the full asset extent when macrozoneCode is null. Classification
 * is NOT clipped — only export/map can be limited to one macrozone for debugging.
 *
 * Uniform temporal thresholds (gainK, lossM, kMin) across the image.
 * Spatial variation: minimum allowed elevation per basin (HMIN). Below
 * (HMIN_basin − elevationBufferM) glacier pixels are reclassified to non-glacier
 * (hard cutoff 34→25, not masked). Basins without glaciers → no cutoff.
 *
 * Rule C (minimum persistence): active in macrozones 1–3 (N, C, S); excluded
 * in Austral (4).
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
  step: '03_temporal_filter_ncs',
  postProcessVersion: 'p2',

  integrationAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION',
  inputIntegrationAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/INTEGRACION/glacier_mz123_gap_integrado-p1',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',

  glacierInventory:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario',
  inventoryHminProperty: 'HMIN',

  /** null = process and export full asset. 1–4 = debug one macrozone only. */
  macrozoneCode: null,

  useInputAssetGeometry: true,
  classificationGeometryAsset: null,

  demCollection: 'projects/sat-io/open-datasets/FABDEM',
  macrozoneVector:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/VECTOR/MZ_CHILE_v3',

  basinRaster:
    'projects/mapbiomas-chile/assets/ANCILLARY_DATA/STATISTICS/COLLECTION1/VERSION-1/cuencas-raster',
  basinVector:
    'projects/mapbiomas-chile/assets/ANCILLARY_DATA/STATISTICS/COLLECTION1/VERSION-1/cuencas',
  basinRasterBand: 'territory_id',
  basinIdProperty: 'FEATURE_ID',

  gainK: 5,
  lossM: 2,

  runHardMinElevation: true,
  elevationBufferM: 100,

  runPersistenceRule: true,
  persistenceMinK: 5,

  warmupAnchorYear: 1999,
  warmupYears: 3,

  scale: 30,
  exportDestination: 'asset',
  exportRegionMode: 'eco',

  exportBaseName: 'glacier_mz123_step03-temporal',

  previewOnMap: true,
  previewYear: 2025,
  previewIncludeRaw: false,
  rawClassificationCollection: null,

  runExport: false
};

// -----------------------------------------------------------------------------
// Auxiliary layers
// -----------------------------------------------------------------------------
var DEM = ee.ImageCollection(CONFIG.demCollection)
  .mosaic()
  .setDefaultProjection('EPSG:3857', null, 30);

var MZ_CHILE_RAW = ee.FeatureCollection(CONFIG.macrozoneVector);

var MACROZONE_FC = MZ_CHILE_RAW.map(function (f) {
  var mzg = ee.String(f.get('MZG'));
  var cod = ee.Number(
    ee.Algorithms.If(
      mzg.equals('Norte'),
      1,
      ee.Algorithms.If(
        mzg.equals('Centro'),
        2,
        ee.Algorithms.If(
          mzg.equals('Sur'),
          3,
          ee.Algorithms.If(mzg.equals('Austral'), 4, null)
        )
      )
    )
  );
  return f.set({cod: cod, nombre: mzg});
});

var MACROZONE_IMG = MACROZONE_FC.filter(ee.Filter.notNull(['cod']))
  .reduceToImage(['cod'], ee.Reducer.first())
  .rename('cod')
  .toUint8();

var CUENCA_RASTER = ee.Image(CONFIG.basinRaster);
var CUENCA_FC = ee.FeatureCollection(CONFIG.basinVector);

// -----------------------------------------------------------------------------
// Stack loading
// -----------------------------------------------------------------------------
function loadStackFromMultibandAsset(assetId, renameBand, yearMin, yearMax) {
  var img = ee.Image(assetId);
  var years = ee.List.sequence(yearMin, yearMax);
  var images = years.map(function (y) {
    y = ee.Number(y);
    var band = ee.String(CONFIG.bandPrefix).cat('_').cat(y.format('%d'));
    return img.select([band]).rename(renameBand).set('year', y);
  });
  return ee.ImageCollection.fromImages(images);
}

function loadAnnualStack(collectionPath, yearMin, yearMax) {
  var ic = ee
    .ImageCollection(collectionPath)
    .filter(ee.Filter.gte('year', yearMin))
    .filter(ee.Filter.lte('year', yearMax))
    .map(function (img) {
      return ee.Image(img).select(0).rename('c').copyProperties(img, img.propertyNames());
    });
  var years = ee.List(ic.aggregate_array('year')).distinct().sort();
  var list = years.map(function (y) {
    return ic
      .filter(ee.Filter.eq('year', y))
      .mosaic()
      .rename('c')
      .toUint8()
      .set('year', y);
  });
  return ee.ImageCollection.fromImages(list);
}

function yearLayer(stack, year, band) {
  return ee.Image(stack.filter(ee.Filter.eq('year', year)).first()).select(band);
}

// -----------------------------------------------------------------------------
// Regions and macrozones
// -----------------------------------------------------------------------------
function macrozoneFcForRun(macrozoneFc, code) {
  return code === null || code === undefined
    ? macrozoneFc
    : macrozoneFc.filter(ee.Filter.eq('cod', code));
}

function regionFromInputAsset(inputAsset, classificationAsset, useInputGeometry) {
  if (useInputGeometry !== false) {
    return ee.Image(inputAsset).geometry();
  }
  return ee.ImageCollection(classificationAsset).geometry();
}

function processRegionFromMacrozone(regionEco, macrozoneFc, macrozoneCode) {
  regionEco = ee.Geometry(regionEco);
  if (macrozoneCode === null || macrozoneCode === undefined) {
    return regionEco;
  }
  var mzGeom = macrozoneFcForRun(macrozoneFc, macrozoneCode).geometry();
  return mzGeom.intersection(regionEco, 1);
}

function inventoryInRegion(inventory, region) {
  return inventory.filterBounds(region);
}

function activeMacrozoneMask(macrozoneImg, regionEco, macrozoneCode) {
  regionEco = ee.Geometry(regionEco);
  if (macrozoneCode === null || macrozoneCode === undefined) {
    return ee.Image(1).clip(regionEco);
  }
  return macrozoneImg.eq(macrozoneCode).clip(regionEco);
}

function minElevationFromHminByBasin(
  inventoryEco,
  basinRaster,
  basinFc,
  region,
  hminProperty,
  rasterBand,
  basinIdProperty
) {
  region = ee.Geometry(region);
  var invHmin = inventoryEco.filter(ee.Filter.notNull([hminProperty]));

  var hminPerPixel = invHmin
    .reduceToImage({properties: [hminProperty], reducer: ee.Reducer.first()})
    .rename('hmin')
    .clip(region);

  var basinsInRegion = basinFc.filterBounds(region);
  var basinCodes = basinsInRegion.aggregate_array(basinIdProperty).distinct();

  var hminMinBasinList = basinCodes.map(function (cod) {
    cod = ee.Number(cod);
    var geom = basinsInRegion.filter(ee.Filter.eq(basinIdProperty, cod)).geometry();
    var hminMin = invHmin.filterBounds(geom).aggregate_min(hminProperty);
    return ee.Algorithms.If(ee.Algorithms.IsEqual(hminMin, null), -9999, hminMin);
  });

  var basinImg = basinRaster.select(rasterBand).clip(region).toInt();
  var hminBasinImg = basinImg.remap(basinCodes, hminMinBasinList).unmask(-9999);

  var minElevImg = hminPerPixel
    .unmask(hminBasinImg)
    .unmask(-9999)
    .rename('cota_min');

  return {minElevImg: minElevImg, basinImg: basinImg};
}

function buildZonesAndParams(
  inventoryEco,
  dem,
  macrozoneImg,
  regionEco,
  hminProperty,
  rasterBand,
  basinIdProperty,
  gainK,
  lossM,
  elevationBufferM
) {
  var region = ee.Geometry(regionEco);
  macrozoneImg = macrozoneImg.clip(region);
  var demClip = dem.clip(region);

  var elevPack = minElevationFromHminByBasin(
    inventoryEco,
    CUENCA_RASTER,
    CUENCA_FC,
    region,
    hminProperty,
    rasterBand,
    basinIdProperty
  );
  var minElevImg = elevPack.minElevImg;

  var belowMinElev = demClip
    .lt(minElevImg.subtract(ee.Number(elevationBufferM)))
    .rename('bajo_cota');

  var gainKImg = ee.Image(gainK).toUint8().rename('gainK');
  var lossMImg = ee.Image(lossM).toUint8().rename('lossM');

  return {
    belowMinElev: belowMinElev,
    minElevImg: minElevImg,
    basinImg: elevPack.basinImg,
    macrozoneImg: macrozoneImg,
    gainKImg: gainKImg,
    lossMImg: lossMImg
  };
}

function classificationFromState(state, glacierClass, nonGlacierClass) {
  return state
    .multiply(glacierClass)
    .add(state.eq(0).multiply(nonGlacierClass))
    .rename('c_post')
    .toUint8();
}

// -----------------------------------------------------------------------------
// Asymmetric temporal filter
// -----------------------------------------------------------------------------
function asymmetricTemporalFilter(
  stack,
  gainKImg,
  lossMImg,
  glacierClass,
  nonGlacierClass,
  notObservedClass,
  warmupYears,
  anchorYearIdx
) {
  warmupYears = warmupYears || 3;
  anchorYearIdx =
    anchorYearIdx === null || anchorYearIdx === undefined ? -1 : anchorYearIdx;

  var sorted = stack.sort('year');
  var n = sorted.size();
  var list = sorted.toList(n);
  var years = ee.List(sorted.aggregate_array('year'));

  function toBinary(img) {
    img = ee.Image(img).select('c');
    var isGlacier = img.eq(glacierClass);
    var isNonGlacier = img.eq(nonGlacierClass);
    var valid = isGlacier.or(isNonGlacier);
    return ee.Image.cat([isGlacier.rename('obs'), valid.rename('valid')]).toUint8();
  }

  var useAnchor = ee.Number(anchorYearIdx).gte(0);

  var warmupN = ee.Number(warmupYears).min(n);
  var firstWarmup = ee.ImageCollection(
    ee.List.sequence(0, warmupN.subtract(1)).map(function (idx) {
      return toBinary(ee.Image(list.get(idx)));
    })
  );
  var glCount = firstWarmup.select('obs').sum();
  var validCount = firstWarmup.select('valid').sum();
  var stateWarmup = glCount.gt(validCount.subtract(glCount)).updateMask(validCount.gt(0));

  var binAnchor = toBinary(ee.Image(list.get(ee.Number(anchorYearIdx))));
  var stateAnchor = binAnchor.select('obs').updateMask(binAnchor.select('valid')).toUint8();

  var state0 = ee.Image(ee.Algorithms.If(useAnchor, stateAnchor, stateWarmup)).toUint8();
  var stateInit = ee.Image.cat([
    state0.rename('state'),
    ee.Image(0).toUint8().rename('gainCount'),
    ee.Image(0).toUint8().rename('lossCount')
  ]);

  var outsBeforeAnchor = ee.List.sequence(0, ee.Number(anchorYearIdx).subtract(1)).map(function (idx) {
    idx = ee.Number(idx);
    return classificationFromState(state0, glacierClass, nonGlacierClass).set('year', years.get(idx));
  });
  var outsBeforeLegacy = ee.List([
    classificationFromState(state0, glacierClass, nonGlacierClass).set('year', years.get(0))
  ]);
  var outsBefore = ee.List(
    ee.Algorithms.If(
      useAnchor,
      ee.Algorithms.If(ee.Number(anchorYearIdx).gt(0), outsBeforeAnchor, ee.List([])),
      outsBeforeLegacy
    )
  );

  var startIdx = ee.Number(ee.Algorithms.If(useAnchor, anchorYearIdx, 1));
  var accInit = ee.List([stateInit, outsBefore]);

  var accFinal = ee.List(
    ee.List.sequence(startIdx, n.subtract(1)).iterate(function (idx, accObj) {
      idx = ee.Number(idx);
      var acc = ee.List(accObj);
      var st = ee.Image(acc.get(0));
      var outs = ee.List(acc.get(1));
      var cur = toBinary(ee.Image(list.get(idx)));
      var obs = cur.select('obs');
      var valid = cur.select('valid');
      var y = years.get(idx);
      var prevState = st.select('state');
      var prevG = st.select('gainCount');
      var prevL = st.select('lossCount');
      var inGlacier = prevState.eq(1);
      var inNonGlacier = prevState.eq(0);
      var gAfter = prevG
        .where(inNonGlacier.and(obs.eq(1)).and(valid), prevG.add(1))
        .where(inNonGlacier.and(obs.eq(0)).and(valid), 0)
        .where(inGlacier, 0);
      var lAfter = prevL
        .where(inGlacier.and(obs.eq(0)).and(valid), prevL.add(1))
        .where(inGlacier.and(obs.eq(1)).and(valid), 0)
        .where(inNonGlacier, 0);
      var nowState = prevState
        .where(inNonGlacier.and(gAfter.gte(gainKImg)), 1)
        .where(inGlacier.and(lAfter.gte(lossMImg)), 0);
      var changed = nowState.neq(prevState);
      var gFinal = gAfter.where(changed, 0).toUint8();
      var lFinal = lAfter.where(changed, 0).toUint8();
      var stateRes = nowState.unmask(obs.updateMask(valid)).toUint8();
      var stOut = ee.Image.cat([
        stateRes.rename('state'),
        gFinal.rename('gainCount'),
        lFinal.rename('lossCount')
      ]);
      var cPost = classificationFromState(stateRes, glacierClass, nonGlacierClass).set('year', y);
      return ee.List([stOut, outs.add(cPost)]);
    }, accInit)
  );

  return ee.ImageCollection.fromImages(ee.List(accFinal.get(1)));
}

// -----------------------------------------------------------------------------
// Rule C — minimum persistence
// -----------------------------------------------------------------------------
function minimumPersistenceRule(stack, ruleMask, kMinImg, glacierClass, nonGlacierClass) {
  var sorted = stack.sort('year');
  var n = sorted.size();
  var list = sorted.toList(n);

  var state0 = ee.Image.cat([
    ee.Image(0).rename('cur'),
    ee.Image(0).rename('maxRun')
  ]);

  var stateFinal = ee.List(
    ee.List.sequence(0, n.subtract(1)).iterate(function (idx, acc) {
      idx = ee.Number(idx);
      acc = ee.Image(acc);
      var isGlacier = ee.Image(list.get(idx)).select('c_post').eq(glacierClass);
      var cur = acc.select('cur');
      var maxRun = acc.select('maxRun');
      var newCur = cur.where(isGlacier, cur.add(1)).where(isGlacier.not(), 0);
      var newMax = maxRun.max(newCur);
      return ee.Image.cat([newCur.rename('cur'), newMax.rename('maxRun')]);
    }, state0)
  );

  var lacksPersistence = ee.Image(stateFinal).select('maxRun').lt(kMinImg).and(ruleMask);

  return sorted.map(function (img) {
    img = ee.Image(img);
    var cOut = img
      .select('c_post')
      .where(lacksPersistence, nonGlacierClass)
      .rename('c_post')
      .toUint8();
    return cOut.copyProperties(img, ['year']).set('year', img.get('year'));
  });
}

// -----------------------------------------------------------------------------
// Export helpers
// -----------------------------------------------------------------------------
function stackToMultibandImage(stack, band, prefix) {
  var sorted = stack.sort('year');
  var n = sorted.size();
  var list = sorted.toList(n);
  var images = ee.List.sequence(0, n.subtract(1)).map(function (i) {
    i = ee.Number(i);
    var im = ee.Image(list.get(i));
    var y = ee.Number(im.get('year'));
    return im.select(band).rename(ee.String(prefix).cat('_').cat(y.format('%d')));
  });
  return ee.Image(
    images.iterate(function (im, acc) {
      return ee.Image(acc).addBands(ee.Image(im));
    }, ee.Image([]))
  );
}

function exportRegionForMaps(mode, regionEco, regionGraphic, macrozoneFc, macrozoneCode) {
  regionEco = ee.Geometry(regionEco);
  if (macrozoneCode !== null && macrozoneCode !== undefined) {
    return macrozoneFcForRun(macrozoneFc, macrozoneCode).geometry();
  }
  if (mode === 'graphic') {
    return ee.Geometry(regionGraphic);
  }
  if (mode === 'macrozonas') {
    return macrozoneFc.filterBounds(regionEco).geometry();
  }
  return regionEco;
}

function exportClassificationImage(img, description, assetId, region, scale, destination) {
  var params = {
    image: img.uint8(),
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

function addComparisonLayers(
  stackGap,
  stackPost,
  inventoryEco,
  regionMap,
  zones,
  ruleCMask,
  yearVis,
  includeRaw,
  rawCollection,
  glacierClass,
  nonGlacierClass,
  notObservedClass
) {
  var vis = {
    min: CLASS_PALETTE.min,
    max: CLASS_PALETTE.max,
    palette: CLASS_PALETTE.colors
  };

  var gapImg = yearLayer(stackGap, yearVis, 'c');
  var postImg = yearLayer(stackPost, yearVis, 'c_post');

  Map.addLayer(gapImg, vis, 'Gap-fill ' + yearVis, true);
  Map.addLayer(postImg, vis, 'Temporal + Rule C ' + yearVis, false);
  Map.addLayer(
    gapImg.eq(glacierClass).selfMask(),
    {palette: ['#93DFE6']},
    'Glacier only — gap-fill ' + yearVis,
    false
  );
  Map.addLayer(
    postImg.eq(glacierClass).selfMask(),
    {palette: ['#2E86AB']},
    'Glacier only — temporal ' + yearVis,
    false
  );
  Map.addLayer(
    gapImg.neq(postImg).selfMask(),
    {palette: ['#FF00FF']},
    'Changed temporal vs gap-fill',
    false
  );
  Map.addLayer(
    gapImg.eq(notObservedClass).selfMask(),
    {palette: ['#CCCCCC']},
    'Not observed (27) — gap-fill',
    false
  );
  Map.addLayer(
    zones.macrozoneImg.selfMask(),
    {min: 1, max: 4, palette: ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3']},
    'Macrozone per pixel (1–4)',
    false
  );
  Map.addLayer(
    zones.belowMinElev.selfMask(),
    {palette: ['#ff4444']},
    'Below min elevation (−' + CONFIG.elevationBufferM + ' m)',
    false
  );
  Map.addLayer(
    ruleCMask.selfMask(),
    {palette: ['#ff9900']},
    'Rule C active (N,C,S)',
    false
  );
  Map.addLayer(
    zones.minElevImg,
    {
      min: 0,
      max: 6000,
      palette: ['#313695', '#4575b4', '#74add1', '#abd9e9', '#fee090', '#f46d43', '#d73027']
    },
    'Min elevation per basin (m)',
    false
  );

  if (includeRaw && rawCollection) {
    var stackRaw = loadAnnualStack(rawCollection, CONFIG.yearMin, CONFIG.yearMax);
    var rawImg = yearLayer(stackRaw, yearVis, 'c');
    Map.addLayer(rawImg, vis, 'Raw ' + yearVis, false);
    Map.addLayer(
      rawImg.eq(glacierClass).selfMask(),
      {palette: ['#DB4D4F']},
      'Glacier only — raw ' + yearVis,
      false
    );
    Map.addLayer(
      rawImg.eq(notObservedClass).and(gapImg.neq(notObservedClass)).selfMask(),
      {palette: ['#FFA500']},
      'Gap-fill fill (was 27)',
      false
    );
    Map.addLayer(
      rawImg.neq(gapImg).selfMask(),
      {palette: ['#00CC66']},
      'Any change raw → gap-fill',
      false
    );
  }

  Map.addLayer(
    inventoryEco.style({color: 'FFD700', fillColor: '00000000', width: 1.5}),
    {},
    'Glacier inventory (reference)',
    true
  );
  Map.centerObject(regionMap, CONFIG.macrozoneCode === null ? 4 : 8);
}

// -----------------------------------------------------------------------------
// Main execution
// -----------------------------------------------------------------------------
var INVENTARIO = ee.FeatureCollection(CONFIG.glacierInventory);
var geomAsset = CONFIG.classificationGeometryAsset || CONFIG.inputIntegrationAsset;

var imgInput = ee.Image(CONFIG.inputIntegrationAsset);
var regionEco = regionFromInputAsset(
  CONFIG.inputIntegrationAsset,
  geomAsset,
  CONFIG.useInputAssetGeometry
);
var regionProcess = processRegionFromMacrozone(regionEco, MACROZONE_FC, CONFIG.macrozoneCode);
var regionMap = regionProcess;
var regionExport = exportRegionForMaps(
  CONFIG.exportRegionMode,
  regionEco,
  regionEco,
  MACROZONE_FC,
  CONFIG.macrozoneCode
);
var mzMaskExport = activeMacrozoneMask(MACROZONE_IMG, regionEco, CONFIG.macrozoneCode);

var inventoryEco = inventoryInRegion(INVENTARIO, regionEco);

var zones = buildZonesAndParams(
  inventoryEco,
  DEM,
  MACROZONE_IMG,
  regionEco,
  CONFIG.inventoryHminProperty,
  CONFIG.basinRasterBand,
  CONFIG.basinIdProperty,
  CONFIG.gainK,
  CONFIG.lossM,
  CONFIG.elevationBufferM
);

var stackGap = loadStackFromMultibandAsset(
  CONFIG.inputIntegrationAsset,
  'c',
  CONFIG.yearMin,
  CONFIG.yearMax
);

var gapYears = stackGap.sort('year').aggregate_array('year').getInfo();
var anchorIdx = -1;
if (CONFIG.warmupAnchorYear !== null && CONFIG.warmupAnchorYear !== undefined) {
  anchorIdx = gapYears.indexOf(CONFIG.warmupAnchorYear);
  if (anchorIdx < 0) {
    throw new Error(
      'warmupAnchorYear ' + CONFIG.warmupAnchorYear + ' not found in gap-fill stack.'
    );
  }
}

var stackTemporal = asymmetricTemporalFilter(
  stackGap,
  zones.gainKImg,
  zones.lossMImg,
  CLASS_VALUES.glacier,
  CLASS_VALUES.nonGlacier,
  CLASS_VALUES.notObserved,
  CONFIG.warmupYears,
  anchorIdx
);

var ruleCMask = zones.macrozoneImg.lte(3);
var kMinImg = ee.Image(CONFIG.persistenceMinK).toUint8().rename('kMin');

var stackFiltered = CONFIG.runPersistenceRule
  ? minimumPersistenceRule(
      stackTemporal,
      ruleCMask,
      kMinImg,
      CLASS_VALUES.glacier,
      CLASS_VALUES.nonGlacier
    )
  : stackTemporal;

var stackFinal = stackFiltered;
if (CONFIG.runHardMinElevation) {
  var belowMin = zones.belowMinElev;
  stackFinal = stackFiltered.map(function (img) {
    img = ee.Image(img);
    var cp = img.select('c_post');
    var cOut = cp
      .where(belowMin.and(cp.eq(CLASS_VALUES.glacier)), CLASS_VALUES.nonGlacier)
      .rename('c_post')
      .toUint8();
    return cOut.copyProperties(img, ['year']).set('year', img.get('year'));
  });
}

var mzSuffix =
  CONFIG.macrozoneCode === null || CONFIG.macrozoneCode === undefined
    ? ''
    : '-mz' + CONFIG.macrozoneCode;

var exportDesc = CONFIG.exportBaseName + '-' + CONFIG.postProcessVersion + mzSuffix;
var exportAssetId = CONFIG.integrationAssetBase + '/' + exportDesc;

var imgExportBase = stackToMultibandImage(stackFinal, 'c_post', CONFIG.bandPrefix);
var imgExport =
  CONFIG.macrozoneCode === null || CONFIG.macrozoneCode === undefined
    ? imgExportBase
    : imgExportBase.updateMask(mzMaskExport);

// -----------------------------------------------------------------------------
// Logs
// -----------------------------------------------------------------------------
print('Collection 01 | Step 03 temporal filter + Rule C (MZ123 integrated)');
print('Input:', CONFIG.inputIntegrationAsset);
print('Input bands:', imgInput.bandNames());
print('Export bands:', imgExport.bandNames());
print(
  'Macrozone:',
  CONFIG.macrozoneCode === null
    ? 'full asset (region = ' + CONFIG.exportRegionMode + ')'
    : 'debug cod=' + CONFIG.macrozoneCode
);
print('Export region:', regionExport);
print('HMIN: per basin only. Basin without glaciers → no elevation cutoff.');
print(
  'Hard min elevation:',
  CONFIG.runHardMinElevation,
  '| buffer (m):',
  CONFIG.elevationBufferM,
  '| glacier→non-glacier below cutoff'
);
print('gainK:', CONFIG.gainK, '| lossM:', CONFIG.lossM);
print(
  'Rule C: K_min =',
  CONFIG.persistenceMinK,
  '| active N,C,S (1–3) | excluded Austral (4)'
);

if (anchorIdx >= 0) {
  print('Warmup anchor year:', CONFIG.warmupAnchorYear, '(index', anchorIdx + ')');
  print('Years before anchor inherit anchor state (no backward memory).');
} else {
  print('Warmup: first', CONFIG.warmupYears, 'years (majority vote).');
}

// -----------------------------------------------------------------------------
// Export
// -----------------------------------------------------------------------------
if (CONFIG.runExport) {
  var exportProps = {
    collection: CONFIG.collection,
    step: CONFIG.step,
    tile: 'MZ123',
    input_integration: CONFIG.inputIntegrationAsset,
    version: CONFIG.postProcessVersion
  };
  if (CONFIG.macrozoneCode !== null && CONFIG.macrozoneCode !== undefined) {
    exportProps.macrozone_cod = CONFIG.macrozoneCode;
  }

  exportClassificationImage(
    imgExport.set(exportProps),
    exportDesc,
    exportAssetId,
    regionExport,
    CONFIG.scale,
    CONFIG.exportDestination
  );
  print('Export task:', exportDesc);
  print('Export asset:', exportAssetId);
} else {
  print('Export disabled (CONFIG.runExport = false).');
}

// -----------------------------------------------------------------------------
// Preview
// -----------------------------------------------------------------------------
if (CONFIG.previewOnMap) {
  addComparisonLayers(
    stackGap,
    stackFinal,
    inventoryEco,
    regionMap,
    zones,
    ruleCMask,
    CONFIG.previewYear,
    CONFIG.previewIncludeRaw,
    CONFIG.rawClassificationCollection,
    CLASS_VALUES.glacier,
    CLASS_VALUES.nonGlacier,
    CLASS_VALUES.notObserved
  );
} else {
  Map.centerObject(regionMap, CONFIG.macrozoneCode === null ? 4 : 8);
}
