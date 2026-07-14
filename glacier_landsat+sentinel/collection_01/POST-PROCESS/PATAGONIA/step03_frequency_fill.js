/**
 * Step 03 — Temporal frequency fill (internal glacier gaps) for Austral / Patagonia.
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Input:  E7-8-9 water-corrected multiband asset (bands c_YYYY, glacier = 34).
 * Output: frequency-filled multiband stack for temporal filter (step 04).
 *
 * Computes per-pixel glacier frequency over the full period and fills internal
 * gaps in pixels with frequency >= threshold. An internal gap is a non-glacier
 * year between the first and last glacier year, preserving real onset and retreat.
 *
 * IMPORTANT: filter calculation runs on the FULL asset footprint (no macrozone
 * clip). Clip/geometry is only for preview and optional export — draw a polygon
 * in the GEE editor to inspect a subregion.
 *
 * Next: use output in step 04 temporal filter (reuse step03_temporal_filter_ncs.js
 * with Patagonia parameters; see PATAGONIA/README.md).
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
  step: '03_frequency_fill',
  tile: 'E7-8-9',
  postProcessVersion: '1',

  yearMin: 1998,
  yearMax: 2025,
  bandPrefix: 'c',
  frequencyThreshold: 17,

  inputAsset:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9/E7-8-9-step02-water-1',
  exportAssetBase:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/CLASSIFICATION/COL_01/POST-PROCESS/E7-8-9',
  exportDescription: 'E7-8-9-step03-freq-1',

  macrozoneVector:
    'projects/mapbiomas-chile/assets/WATER/AUXILIARY_DATA/VECTOR/MZ_CHILE_v3',
  macrozonesReference: ['Austral', 'Sur_sur'],
  glacierInventory:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario',

  mosaicAssetRoot:
    'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E789_p1/Mosaic-EC7-8-9-',
  mosaicRgbBands: ['swir1', 'nir', 'red'],
  mosaicVisMin: 300,
  mosaicVisMax: 5000,

  frequencyPalette: [
    '#0d0887', '#5c01a6', '#9e179d', '#cc4778',
    '#ed7953', '#fb9f3a', '#fdca26', '#f0f921'
  ],
  areaChartColors: ['#E07A5F', '#3D5A80'],

  scale: 30,
  previewYear: 2023,
  previewOnMap: true,
  showAreaChart: true,
  clipExportToGeometry: true,
  runExport: false
};

// -----------------------------------------------------------------------------
// Geometry (draw polygon in GEE editor as `geometry`)
// -----------------------------------------------------------------------------
var HAS_DRAWN_GEOMETRY = typeof geometry !== 'undefined';
var clipGeometry = HAS_DRAWN_GEOMETRY
  ? ee.Geometry(geometry)
  : ee.Image(CONFIG.inputAsset).geometry();

if (HAS_DRAWN_GEOMETRY) {
  print(
    'Drawn geometry detected — preview' +
      (CONFIG.clipExportToGeometry ? ' and export' : '') +
      ' use this region.'
  );
} else {
  print(
    'No drawn geometry. Draw a polygon in the editor to clip preview/export. ' +
      'Using full asset footprint for now.'
  );
}

// -----------------------------------------------------------------------------
// Inputs
// -----------------------------------------------------------------------------
var INPUT_IMAGE = ee.Image(CONFIG.inputAsset);
var MACROZONES = ee.FeatureCollection(CONFIG.macrozoneVector).filter(
  ee.Filter.inList('MZG', CONFIG.macrozonesReference)
);
var INVENTORY = ee.FeatureCollection(CONFIG.glacierInventory).filterBounds(
  clipGeometry
);

var YEARS = ee.List.sequence(CONFIG.yearMin, CONFIG.yearMax).getInfo();
var BAND_NAMES = YEARS.map(function (year) {
  return CONFIG.bandPrefix + '_' + year;
});
var N_YEARS = YEARS.length;

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function yearBand(year) {
  return CONFIG.bandPrefix + '_' + year;
}

function mosaicVersionSuffix(year) {
  if (year <= 2007) return '-2';
  if (year <= 2016) return '-1';
  return '-3';
}

function mosaicForYear(year) {
  return ee.Image(CONFIG.mosaicAssetRoot + year + mosaicVersionSuffix(year));
}

function selectYearBand(image, year) {
  return image.select(yearBand(year));
}

function classFrequency(image, bandNames, targetClass) {
  var stack = image.select(bandNames);
  var hits = stack.eq(targetClass).uint8().unmask(0);
  return hits.reduce(ee.Reducer.sum()).rename('freq');
}

/**
 * Fills internal gaps in persistent glacier pixels (frequency >= threshold).
 * Operates on the full multiband cube without spatial clipping.
 */
function fillInternalGapsByFrequency(image, bandNames, targetClass, threshold) {
  var stack = image.select(bandNames);
  var isGlacier = stack.eq(targetClass).uint8().unmask(0);
  var totalFreq = isGlacier.reduce(ee.Reducer.sum()).rename('freq');
  var persistent = totalFreq.gte(threshold);

  var forwardOr = ee.Image(0);
  var forwardBands = [];
  var i;
  for (i = 0; i < bandNames.length; i++) {
    forwardOr = forwardOr.max(isGlacier.select(bandNames[i]));
    forwardBands.push(forwardOr.rename(bandNames[i]));
  }
  var seenBefore = ee.Image.cat(forwardBands);

  var backwardOr = ee.Image(0);
  var backwardBands = new Array(bandNames.length);
  for (i = bandNames.length - 1; i >= 0; i--) {
    backwardOr = backwardOr.max(isGlacier.select(bandNames[i]));
    backwardBands[i] = backwardOr.rename(bandNames[i]);
  }
  var seenAfter = ee.Image.cat(backwardBands);

  var insideActiveSpan = seenBefore.and(seenAfter);
  var internalGap = insideActiveSpan.and(isGlacier.not());
  var toFill = internalGap.and(persistent);

  var correctedBands = bandNames.map(function (bandName) {
    var original = stack.select(bandName);
    return original.where(toFill.select(bandName), targetClass).rename(bandName);
  });

  return ee.Image(ee.Image.cat(correctedBands).copyProperties(image));
}

function frequencyVis() {
  return {min: 1, max: N_YEARS, palette: CONFIG.frequencyPalette};
}

function annualAreaSeries(image, bandNames, seriesName, region) {
  var stats = ee.Dictionary(
    image
      .select(bandNames)
      .eq(CLASS_VALUES.glacier)
      .multiply(ee.Image.pixelArea())
      .reduceRegion({
        reducer: ee.Reducer.sum(),
        geometry: region,
        scale: CONFIG.scale,
        maxPixels: 1e13,
        bestEffort: true,
        tileScale: 8
      })
  );

  return ee.FeatureCollection(
    ee.List(YEARS).map(function (year) {
      year = ee.Number(year);
      var band = ee.String(CONFIG.bandPrefix)
        .cat('_')
        .cat(year.format('%d'));
      return ee.Feature(null, {
        year: year,
        area_km2: ee.Number(stats.get(band)).divide(1e6),
        series: seriesName
      });
    })
  );
}

function areaChart(featureCollection, title) {
  return ui.Chart.feature
    .groups(featureCollection, 'year', 'area_km2', 'series')
    .setChartType('LineChart')
    .setOptions({
      title: title,
      interpolateNulls: true,
      lineWidth: 2,
      pointSize: 4,
      colors: CONFIG.areaChartColors,
      legend: {position: 'bottom'},
      width: 420,
      height: 280,
      hAxis: {title: 'Year', format: '####'},
      vAxis: {title: 'Glacier area (km²)', viewWindowMode: 'pretty'}
    });
}

function addFrequencyLegend() {
  var panel = ui.Panel({
    style: {
      position: 'bottom-right',
      padding: '10px 14px',
      backgroundColor: 'rgba(255,255,255,0.93)',
      maxWidth: '300px'
    }
  });

  panel.add(
    ui.Label({
      value: 'Glacier frequency (class ' + CLASS_VALUES.glacier + ')',
      style: {fontWeight: 'bold', fontSize: '13px', margin: '0 0 4px 0'}
    })
  );
  panel.add(
    ui.Label({
      value:
        'Years classified as glacier in ' +
        CONFIG.yearMin +
        '–' +
        CONFIG.yearMax,
      style: {fontSize: '11px', color: '#444', margin: '0 0 8px 0'}
    })
  );

  var segmentWidth = Math.max(2, Math.floor(220 / CONFIG.frequencyPalette.length));
  var bar = ui.Panel({
    layout: ui.Panel.Layout.flow('horizontal'),
    style: {margin: '0 0 4px 0'}
  });
  CONFIG.frequencyPalette.forEach(function (color) {
    bar.add(
      ui.Label('', {
        backgroundColor: color,
        padding: '14px 0',
        width: segmentWidth + 'px',
        margin: '0'
      })
    );
  });
  panel.add(bar);
  panel.add(
    ui.Panel(
      [
        ui.Label({value: '1', style: {fontSize: '11px', margin: '0'}}),
        ui.Label({
          value: '← more persistent →',
          style: {fontSize: '10px', color: '#555', margin: '0 8px'}
        }),
        ui.Label({
          value: String(N_YEARS),
          style: {fontSize: '11px', margin: '0'}
        })
      ],
      ui.Panel.Layout.flow('horizontal')
    )
  );
  panel.add(
    ui.Label({
      value: 'Fill threshold: freq >= ' + CONFIG.frequencyThreshold + ' years',
      style: {fontSize: '10px', color: '#555', margin: '8px 0 0 0'}
    })
  );
  Map.add(panel);
}

// -----------------------------------------------------------------------------
// Main processing (full footprint — no macrozone clip)
// -----------------------------------------------------------------------------
var FREQUENCY = classFrequency(INPUT_IMAGE, BAND_NAMES, CLASS_VALUES.glacier);
var FILTERED_IMAGE = fillInternalGapsByFrequency(
  INPUT_IMAGE,
  BAND_NAMES,
  CLASS_VALUES.glacier,
  CONFIG.frequencyThreshold
);

var exportImage = FILTERED_IMAGE;
var exportRegion = INPUT_IMAGE.geometry();
if (HAS_DRAWN_GEOMETRY && CONFIG.clipExportToGeometry) {
  exportImage = FILTERED_IMAGE.clip(clipGeometry);
  exportRegion = clipGeometry;
}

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
  var freqClip = FREQUENCY.updateMask(FREQUENCY.gt(0)).clip(clipGeometry);
  var inputPreview = selectYearBand(INPUT_IMAGE, CONFIG.previewYear).clip(
    clipGeometry
  );
  var filteredPreview = selectYearBand(FILTERED_IMAGE, CONFIG.previewYear).clip(
    clipGeometry
  );

  Map.centerObject(clipGeometry, 8);
  Map.setOptions('SATELLITE');

  if (HAS_DRAWN_GEOMETRY) {
    Map.addLayer(
      ee.FeatureCollection([ee.Feature(clipGeometry)]).style({
        color: '00E5FF',
        fillColor: '00000000',
        width: 2
      }),
      {},
      'Clip geometry',
      true
    );
  }

  Map.addLayer(
    MACROZONES.style({color: 'FF4400', fillColor: '00000000', width: 1}),
    {},
    'Macrozones (reference only)',
    false
  );
  Map.addLayer(
    INVENTORY.style({color: 'FFD700', fillColor: '00000000', width: 1}),
    {},
    'Glacier inventory',
    false
  );
  Map.addLayer(
    mosaicForYear(CONFIG.previewYear).clip(clipGeometry),
    {
      bands: CONFIG.mosaicRgbBands,
      min: CONFIG.mosaicVisMin,
      max: CONFIG.mosaicVisMax
    },
    'Mosaic ' + CONFIG.previewYear,
    false
  );
  Map.addLayer(inputPreview, vis, 'Before frequency fill ' + CONFIG.previewYear, false);
  Map.addLayer(
    filteredPreview,
    vis,
    'After frequency fill (freq>=' + CONFIG.frequencyThreshold + ') ' + CONFIG.previewYear,
    true
  );
  Map.addLayer(
    inputPreview
      .neq(CLASS_VALUES.glacier)
      .and(filteredPreview.eq(CLASS_VALUES.glacier))
      .selfMask(),
    {palette: ['#00FFAA']},
    'Pixels filled ' + CONFIG.previewYear,
    false
  );
  Map.addLayer(
    freqClip,
    frequencyVis(),
    'Glacier frequency (' + N_YEARS + ' years)',
    false
  );
  addFrequencyLegend();
}

// -----------------------------------------------------------------------------
// Logs, chart and export
// -----------------------------------------------------------------------------
print('Collection 01 | Patagonia step 03 frequency fill');
print('Input:', CONFIG.inputAsset);
print('Period:', CONFIG.yearMin, '–', CONFIG.yearMax, '(' + N_YEARS + ' years)');
print('Frequency threshold (>=):', CONFIG.frequencyThreshold);
print(
  'Clip geometry:',
  HAS_DRAWN_GEOMETRY ? 'drawn polygon' : 'full asset footprint'
);

if (CONFIG.showAreaChart) {
  var areaComparison = annualAreaSeries(
    INPUT_IMAGE,
    BAND_NAMES,
    'BEFORE_FILL',
    clipGeometry
  ).merge(
    annualAreaSeries(FILTERED_IMAGE, BAND_NAMES, 'AFTER_FILL', clipGeometry)
  );
  print(
    areaChart(
      areaComparison,
      'Glacier area — before vs after frequency fill (freq>=' +
        CONFIG.frequencyThreshold +
        ')'
    )
  );
}

if (CONFIG.runExport) {
  Export.image.toAsset({
    image: exportImage
      .uint8()
      .set({
        collection: CONFIG.collection,
        step: CONFIG.step,
        tile: CONFIG.tile,
        version: CONFIG.postProcessVersion,
        input_asset: CONFIG.inputAsset,
        frequency_threshold: CONFIG.frequencyThreshold
      }),
    description: CONFIG.exportDescription,
    assetId: EXPORT_ASSET_ID,
    region: exportRegion,
    scale: CONFIG.scale,
    maxPixels: 1e13,
    pyramidingPolicy: {'.default': 'mode'}
  });
  print('Export task:', CONFIG.exportDescription);
  print('Export asset:', EXPORT_ASSET_ID);
} else {
  print('Export disabled (CONFIG.runExport = false). Enable after preview is OK.');
}
