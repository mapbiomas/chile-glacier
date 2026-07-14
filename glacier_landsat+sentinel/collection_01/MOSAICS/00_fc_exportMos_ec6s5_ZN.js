/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Ecoregion E6S5, northern subzone (ZN). Landsat via get_images_landsat (qaProfile: cloud_cirrus).
 * Custom AOI; export stack from get_images_landsat (swir1, nir, red, ndsi, andsi).
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover]
 * Export folder: COLLECTION-01/RASTERS/E6S5_ZN/
 */

var aoi = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-72.1969837304813, -39.03149176117745],
                  [-72.08437386720006, -39.22112204139867],
                  [-72.11183968751256, -39.46256621345352],
                  [-72.23291999947362, -39.86665206703057],
                  [-72.36458083537225, -40.31331732880743],
                  [-72.5453550662177, -40.84313330334639],
                  [-72.77557973260315, -41.20271889043663],
                  [-72.84699086541565, -41.5140136074173],
                  [-72.67120961541565, -41.711148237513676],
                  [-72.49043226210738, -41.699243974637284],
                  [-72.22950696913863, -41.62742847485164],
                  [-72.05359930339968, -41.74434414485925],
                  [-71.86655887574308, -41.65103383124894],
                  [-71.78416141480558, -41.59765287618832],
                  [-71.35294803589933, -41.621269133836876],
                  [-71.108115077408, -40.663928565315246],
                  [-71.0037449602205, -39.762028806782055],
                  [-70.90285238998922, -39.011639842420614],
                  [-71.49336752670797, -39.19280933535886],
                  [-72.2088521458486, -39.00203554266231]]]),
            {
              "system:index": "0"
            })]);


var params = {
    'regionGlacier': 'E6S5',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':1,
    'exportar': true,
    'qaProfile': 'cloud_cirrus',
};
var YearsSensors =  [
//              [1998,  'l5', '1998-02-01', '1998-04-01',      95],
//              [1999,  'l5', '1999-01-01', '1999-03-01',      95],
//              [2000,  'l7', '2000-01-01', '2000-03-01',      95], 
//              [2001,  'l5', '2001-01-01', '2001-04-01',      95],
//              [2002,  'l5l7', '2002-01-01', '2002-03-01',    95],
//              [2003,  'l7', '2003-03-01', '2003-05-01',      95],
//              [2004,  'l5', '2004-02-01', '2004-05-01',      95],
//              [2005,  'l5', '2005-02-01', '2005-05-01',      95],
//              [2006,  'l5', '2006-03-01', '2006-05-01',      95],
//              [2007,  'l5', '2007-03-01', '2007-05-01',      95],
//              [2008,  'l5', '2008-01-01', '2008-03-01',      95],
//              [2009,  'l5', '2009-02-01', '2009-05-01',      95],
//              [2010,  'l5', '2010-01-10', '2010-05-01',      95],
//              [2011,  'l5', '2011-01-01', '2011-03-01',      95],
//              [2012,  'l7', '2012-02-01', '2012-05-01',      95],
//              [2013,  'l7', '2013-03-01', '2013-05-01',      95],
//              [2014,  'l8', '2014-02-01', '2014-04-01',      95],
//              [2015,  'l8', '2015-03-01', '2015-05-01',      95],
//              [2016,  'l8', '2016-03-01', '2016-05-01',      95],
//              [2017,  'l8', '2017-01-01', '2017-03-01',      95],
//              [2018,  'l8', '2018-01-01', '2018-03-01',      95],
//              [2019,  'l8', '2019-03-21', '2019-05-01',      95],
//              [2020,  'l8', '2020-03-01', '2020-05-01',      95],
//              [2021,  'l8', '2021-02-01', '2021-04-01',      95],
//              [2022,  'l8', '2022-01-01', '2022-03-01',      95],
//              [2023,  'l8', '2023-01-15', '2023-04-20',      95],
//              [2024,  'l8', '2024-01-01', '2024-03-01',      95],
//              [2025,  'l8', '2025-02-01', '2025-04-01',      95],
             ]  
             

var AssetGlaciers = 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario';
var ec = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/" + params.regionGlacier);

var glaciers = ee.FeatureCollection(AssetGlaciers).filterBounds(aoi).map(
            function (feat) {
                return feat.buffer(8000);
            }
        );


var regionRaster = ee.Image(0).paint(aoi,1).selfMask();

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
     var ImagesYear = getImages.getImages(param,[],aoi);
       var Mosaic = ImagesYear[0].updateMask(regionRaster);

  var Collection = ImagesYear[1];
  
  print('# imagenes:'+yearsensor[0], Collection.size())
  
    Map.addLayer(Mosaic, {
          bands: 'swir1,nir,red',
          min:300,
          max:5000
      },'Mosaic-'+yearsensor[0], false)
      

      
  if(params.exportar){
    Export.image.toAsset({
      image: Mosaic,
      description:'Mosaic-'+params.regionGlacier + '-ZN-'+ yearsensor[0] + '-'+ params.version,
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E6S5_ZN/Mosaic-'+params.regionGlacier + '-ZN-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: aoi.geometry()
    });
    
    
   }
  } )
