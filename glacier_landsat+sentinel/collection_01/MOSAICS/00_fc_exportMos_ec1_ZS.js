/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Ecoregion E1, southern subzone (ZS). Landsat via get_images_landsat (qaProfile: cloud_shadow).
 * Export mask from parte_sur; collection extent uses full E1 ecoregion.
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover]
 * Export folder: COLLECTION-01/RASTERS/E1_ZS/
 */

var parte_sur = 
    ee.Geometry.Polygon(
        [[[-67.70398806566577, -22.93042274831273],
          [-67.97092832936573, -22.977837440653424],
          [-68.11208916457726, -23.27784123173606],
          [-68.35378838332726, -24.13788851724283],
          [-68.7638715231602, -24.660776166791845],
          [-68.81137967774364, -25.534265066969336],
          [-69.17302517062761, -27.15325275623588],
          [-68.64872073845204, -27.285410031077046],
          [-68.0425034666046, -27.07835611715849],
          [-68.20625180152821, -25.349909316387137],
          [-68.23955153617963, -24.635304186715622],
          [-67.57016603485187, -24.21052261464891],
          [-67.24329285184709, -24.027511037048143],
          [-66.98260457606828, -23.138386460289826],
          [-67.41907410184709, -22.893746789749226]]])


var params = {
    'regionGlacier': 'E1',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':3,
    'exportar': true,
    'qaProfile': 'cloud_shadow',
};


var YearsSensors =  [
              [1998,  'l5', '1997-11-01', '1997-12-01',      90],
              [1999,  'l5', '1998-12-01', '1999-04-01',      90],
              [2000,  'l5', '1999-12-01', '2000-02-01',      90],
              [2001,  'l5', '2000-10-01', '2000-12-01',      90], 
              [2002,  'l7', '2002-01-01', '2002-04-01',      90],
              [2003,  'l7', '2003-01-01', '2003-02-01',      90],
              [2004,  'l5', '2003-10-01', '2003-12-01',      90], 
              [2005,  'l5', '2004-10-01', '2004-12-01',      90],
//              [2006,  'l5', '2005-10-01', '2005-12-01',      90], 
//              [2007,  'l5', '2006-11-01', '2007-03-01',      90],              
//              [2008,  'l7', '2007-11-01', '2008-02-01',      100], //falta parte
//              [2009,  'l5', '2008-11-01', '2009-03-01',      90],
//              [2010,  'l5', '2009-10-01', '2009-12-01',      90],
//              [2011,  'l5', '2011-01-01', '2011-06-01',      90],
//              [2012,  'l7', '2011-09-01', '2011-12-01',      90],
//              [2013,  'l7', '2012-10-01', '2012-12-01',      90],
//              [2014,  'l8', '2013-10-01', '2013-12-01',      90], //año con agujeros
//              [2015,  'l8', '2015-01-01', '2015-04-01',      90],
//              [2016,  'l8', '2016-01-01', '2016-02-01',      90], 
//              [2017,  'l8', '2016-11-01', '2016-12-01',      90], 
//              [2018,  'l8', '2018-01-01', '2018-02-01',      90], 
//              [2019,  'l8', '2019-01-01', '2019-04-01',      90],
//              [2020,  'l8', '2019-10-01', '2019-12-01',      90], //año con agujeros
//              [2021,  'l8', '2020-10-01', '2020-12-01',      90],
//              [2022,  'l8', '2021-10-01', '2021-12-01',      90],
//              [2023,  'l8', '2022-09-01', '2023-02-01',      90], //año con agujeros
//              [2024,  'l8', '2024-01-01', '2024-02-01',      90],
//              [2025,  'l8', '2024-11-01', '2025-04-01',      90],
             ]  
             

var AssetGlaciers = 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario';
var ec = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/" + params.regionGlacier);

var glaciers = ee.FeatureCollection(AssetGlaciers).filterBounds(parte_sur).map(
            function (feat) {
                return feat.buffer(6000);
            }
        );

var regionRaster = ee.Image(0).paint(parte_sur,1).selfMask();

Map.addLayer(
    glaciers.style({ fillColor: '000000', color: '00000000'}), 
    {}, 'GLACIARES ' + params.regionGlacier, false);
           
Map.addLayer(ec,{},'ECORREGIÓN de trabajo ' + params.regionGlacier,false);

var getImages = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/getimages/get_images_landsat');

YearsSensors.forEach(
  function(yearsensor) {
    var param = {
    't0': yearsensor[2],
    't1': yearsensor[3],
    'satellite': yearsensor[1],
    'cloud_cover': yearsensor[4],
    'pais': params.pais,                  
    'regionMosaic': params.regionGlacier,
    'shadowSum':params.shadowSum,
    'qaProfile': params.qaProfile,
    };
  var ImagesYear = getImages.getImages(param,[],ec);
  var Mosaic = ImagesYear[0].updateMask(regionRaster);
  var Collection = ImagesYear[1];
  print('# imagenes:'+yearsensor[0], Collection.size())
  
    Map.addLayer(Mosaic, {
          bands: 'swir1,nir,red',
          min:300,
          max:5000
      },'Mosaic-'+yearsensor[0], false)
      
    Map.addLayer(Mosaic, {
          bands: 'ndsi',
          min:0,
          max:200
      },'NDSI-'+yearsensor[0], false)    

  if(params.exportar){
    Export.image.toAsset({
      image: Mosaic,
      description:'Mosaic-'+params.regionGlacier + '-ZS-'+ yearsensor[0] + '-'+ params.version,
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E1_ZS/Mosaic-'+params.regionGlacier + '-ZS-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: parte_sur
    });
   }
  } )
