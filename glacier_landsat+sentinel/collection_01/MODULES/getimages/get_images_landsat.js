/**
 * Landsat glacier mosaics — Collection 2 TOA.
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Builds a seasonal glacier mosaic. Cloud/shadow masking via pixel_qa profiles
 * (see pixel_qa_masks.js).
 *
 * Data:
 *   - LANDSAT/LT04–LC09/C02/T1_TOA (l4, l5, l7, l5l7, l8, l9)
 *
 * param:
 *   t0, t1          — date range
 *   cloud_cover     — metadata cloud cover filter (0–100)
 *   satellite       — l4 | l5 | l7 | l5l7 | l8 | l9
 *   qaProfile       — 'cloud_cirrus' (default) | 'cloud_shadow' | 'shadow_only'
 *   geometricRmseMax — if set (e.g. 6), filters GEOMETRIC_RMSE_MODEL
 *   medianSort      — 'cloud_cover' (default) | 'time_start'
 *
 * Returns: [mosaic, collMasked_median]
 *   mosaic — swir1, nir, red, ndsi, andsi
 */

var bns = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/BandNames');
var col = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/Collection');
var ind = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/SpectralIndexes');
var mos = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/Mosaic');
var sma = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/SmaAndNdfi');
var qaMasks = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/getimages/pixel_qa_masks');

exports.getImages = function (param, blackList, grid) {
  var qaProfile = param.qaProfile || 'cloud_cirrus';
  var geometricRmseMax = param.geometricRmseMax;
  var medianSort = param.medianSort || 'cloud_cover';

  var options = {
    dates: { t0: param.t0, t1: param.t1 },
    cloudCover: param.cloud_cover,
    blackList: blackList,
    collectionid: param.satellite,
    qaProfile: qaProfile,
    collectionIds: {
      l4: ['LANDSAT/LT04/C02/T1_TOA'],
      l5: ['LANDSAT/LT05/C02/T1_TOA'],
      l7: ['LANDSAT/LE07/C02/T1_TOA'],
      l5l7: ['LANDSAT/LT05/C02/T1_TOA', 'LANDSAT/LE07/C02/T1_TOA'],
      l8: ['LANDSAT/LC08/C02/T1_TOA'],
      l9: ['LANDSAT/LC09/C02/T1_TOA']
    },
    endmembers: {
      l4: sma.endmembers['landsat-4'],
      l5: sma.endmembers['landsat-5'],
      l7: sma.endmembers['landsat-7'],
      l8: sma.endmembers['landsat-8'],
      l9: sma.endmembers['landsat-9'],
      lx: sma.endmembers['landsat-5'],
      ly: sma.endmembers['landsat-8']
    },
    bandIds: {
      'LANDSAT/LT04/C02/T1_TOA': 'l4',
      'LANDSAT/LT05/C02/T1_TOA': 'l5',
      'LANDSAT/LE07/C02/T1_TOA': 'l7',
      'LANDSAT/LC08/C02/T1_TOA': 'l8',
      'LANDSAT/LC09/C02/T1_TOA': 'l9'
    }
  };

  function cloudMask(img) {
    return qaMasks.applyLandsatMask(img, options.qaProfile);
  }

  function processCollection(collectionid, applyCloudMask) {
    var spectralBands = ['blue', 'red', 'green', 'nir', 'swir1', 'swir2'];
    var family = options.bandIds[collectionid];
    var bands = bns.get(family);

    var collection = col
      .getCollection({
        collectionid: collectionid,
        geometry: grid.geometry(),
        dateStart: options.dates.t0,
        dateEnd: options.dates.t1,
        cloudCover: options.cloudCover
      })
      .select(bands.bandNames, bands.newNames)
      .filter(ee.Filter.inList('system:index', options.blackList).not());

    if (geometricRmseMax != null) {
      collection = collection.filter(
        ee.Filter.lt('GEOMETRIC_RMSE_MODEL', geometricRmseMax)
      );
    }

    if (applyCloudMask) {
      collection = collection.map(cloudMask);
    }

    collection = collection
      .select(spectralBands)
      .map(function (image) {
        return image
          .multiply(10000)
          .toInt16()
          .copyProperties(image, image.propertyNames());
      })
      .map(function (image) {
        return sma.getFractions(image, options.endmembers[family]);
      })
      .map(sma.getNDFI)
      .map(ind.getNDSI)
      .map(ind.getNDWImf)
      .map(ind.getCSI);

    return collection;
  }

  function makeCollection(applyCloudMask) {
    var ids = options.collectionIds[options.collectionid];
    if (!ids || ids.length === 0) {
      throw new Error('collectionIds not defined for satellite: ' + options.collectionid);
    }
    var collection = processCollection(ids[0], applyCloudMask);
    for (var i = 1; i < ids.length; i++) {
      collection = collection.merge(processCollection(ids[i], applyCloudMask));
    }
    return collection;
  }

  var collMasked = makeCollection(true);
  var collMasked_median = collMasked.filterDate(options.dates.t0, options.dates.t1);
  if (medianSort === 'time_start') {
    collMasked_median = collMasked_median.sort('system:time_start', true);
  } else {
    collMasked_median = collMasked_median.sort('CLOUD_COVER', false);
  }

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
