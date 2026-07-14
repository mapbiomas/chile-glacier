/**
 * Sentinel-2 glacier mosaics — harmonized collections + Cloud Score+.
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Builds a seasonal glacier mosaic. Masks clouds and shadows with Google
 * Cloud Score+ (snow and ice preserved).
 *
 * Data:
 *   - COPERNICUS/S2_HARMONIZED (TOA) or COPERNICUS/S2_SR_HARMONIZED (SR)
 *   - GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED (bands: cs, cs_cdf)
 *
 * param:
 *   t0, t1          — date range
 *   cloud_cover     — CLOUDY_PIXEL_PERCENTAGE filter (0–100)
 *   satellite       — sensor / processing level (see below)
 *   qa_band         — 'cs_cdf' (default) | 'cs'
 *   cs_threshold    — Cloud Score+ threshold (default 0.80)
 *
 * satellite:
 *   s2_l1c  — Sentinel-2 Level-1C: top-of-atmosphere (TOA) reflectance.
 *             GEE: COPERNICUS/S2_HARMONIZED. Default.
 *   s2_l2a  — Sentinel-2 Level-2A: surface reflectance (atmospheric correction).
 *             GEE: COPERNICUS/S2_SR_HARMONIZED.
 *   s2      — alias of s2_l2a.
 *
 * Returns: [mosaic, collMasked_median]
 *   mosaic — swir1, nir, red, ndsi, andsi
 */

var ind = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/SpectralIndexes');
var mos = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/Mosaic');
var sma = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/SmaAndNdfi');

var CSPLUS = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');

exports.getImages = function (param, blackList, grid) {
  var options = {
    dates: { t0: param.t0, t1: param.t1 },
    cloudCover: param.cloud_cover,
    blackList: blackList,
    collectionid: param.satellite || 's2_l1c',
    qa_band: param.qa_band || 'cs_cdf',
    cs_threshold:
      param.cs_threshold === undefined || param.cs_threshold === null
        ? 0.8
        : param.cs_threshold,
    collectionIds: {
      s2_l1c: ['COPERNICUS/S2_HARMONIZED'],
      s2: ['COPERNICUS/S2_SR_HARMONIZED'],
      s2_l2a: ['COPERNICUS/S2_SR_HARMONIZED']
    },
    endmembers_s2: sma.endmembers['sentinel-2'] || null,
    useSMAforS2: !!sma.endmembers['sentinel-2']
  };

  function selectS2Bands(img) {
    return img.select(
      ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'],
      ['blue', 'green', 'red', 'nir', 'swir1', 'swir2']
    );
  }

  function applyCloudMaskWithLink(s2col, qaBand, thr) {
    return s2col.linkCollection(CSPLUS, [qaBand]).map(function (img) {
      return img.updateMask(img.select(qaBand).gte(ee.Number(thr)));
    });
  }

  function processCollectionS2(collectionid, applyCloudMask) {
    var qaBand = options.qa_band;
    var thr = options.cs_threshold;
    var endm = options.endmembers_s2;

    var s2 = ee
      .ImageCollection(collectionid)
      .filterBounds(grid.geometry())
      .filterDate(options.dates.t0, options.dates.t1)
      .filter(ee.Filter.lte('CLOUDY_PIXEL_PERCENTAGE', options.cloudCover))
      .filter(ee.Filter.inList('system:index', options.blackList).not());

    if (applyCloudMask) {
      s2 = applyCloudMaskWithLink(s2, qaBand, thr);
    }

    s2 = s2.map(selectS2Bands).map(function (img) {
      return img.toInt16().copyProperties(img, img.propertyNames());
    });

    if (options.useSMAforS2 && endm) {
      s2 = s2
        .map(function (image) {
          return sma.getFractions(image, endm);
        })
        .map(sma.getNDFI);
    }

    s2 = s2.map(ind.getNDSI).map(ind.getNDWImf).map(ind.getCSI);

    return s2;
  }

  function makeCollection(applyCloudMask) {
    var ids = options.collectionIds[options.collectionid];
    if (!ids || ids.length === 0) {
      throw new Error('collectionIds not defined for satellite: ' + options.collectionid);
    }
    var collection = processCollectionS2(ids[0], applyCloudMask);
    for (var i = 1; i < ids.length; i++) {
      collection = collection.merge(processCollectionS2(ids[i], applyCloudMask));
    }
    return collection;
  }

  var collMasked = makeCollection(true);
  var collMasked_median = collMasked.filterDate(options.dates.t0, options.dates.t1);

  var mosaic = mos.getMosaic({
    collection: collMasked,
    dateStart: options.dates.t0,
    dateEnd: options.dates.t1,
    bandReference: 'ndsi',
    percentileDry: 25,
    percentileWet: 75
  });

  mosaic = ind.selectGlacierExportBands(mosaic);

  return [mosaic, collMasked_median];
};
