/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Combined ecoregions E3, E4, E5S1, E6S1 — southern processing unit (ps).
 * Landsat via get_images_landsat (qaProfile: cloud_shadow). ANDSI added before export.
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover]
 * Export folder: COLLECTION-01/RASTERS/E3-6S1_ZS/
 */

var area = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-68.41366412695884, -26.59638277313827],
                  [-68.99452125655472, -26.741763289245995],
                  [-69.46835162695884, -27.20382787467183],
                  [-70.45712115820884, -29.140643437442936],
                  [-70.74276568945884, -30.39940781480536],
                  [-70.98446490820884, -31.379899417908284],
                  [-70.65025046237704, -32.52156406501111],
                  [-70.67222311862704, -33.516428982131],
                  [-70.92996142027319, -34.40105533638846],
                  [-70.33669970152319, -35.19494659041723],
                  [-69.78738329527319, -34.49165474781922],
                  [-69.58962938902319, -33.159205577419606],
                  [-69.87784110216974, -32.14092477256653],
                  [-70.22561657384603, -31.34497289005726],
                  [-69.59025622878684, -30.225642100594747],
                  [-69.48039294753684, -28.71565782264936],
                  [-68.49162341628684, -27.436156180309236],
                  [-67.92033435378684, -26.888775722276602]]]),
            {
              "system:index": "0"
            })]),
    pn = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-70.27286251430543, -28.7120996500416],
                  [-69.82376660082262, -28.819248171168002],
                  [-69.37878943470764, -28.81924864095165],
                  [-69.38428288580167, -28.694031871864283],
                  [-68.52729206300577, -27.545774210311635],
                  [-67.90927351032423, -26.886260678067163],
                  [-68.35424991233438, -26.545224382967596],
                  [-68.99973552293066, -26.744080827596733],
                  [-69.4556975221484, -27.179859915786356]]]),
            {
              "system:index": "0"
            })]),
    ps = /* color: #d63000 */ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-70.46705086123882, -29.127788131661912],
                  [-70.9971024792891, -31.370652142129707],
                  [-70.6510331433516, -32.51266861457151],
                  [-70.6839921277266, -33.498472317876946],
                  [-70.9421708386641, -34.414285441589755],
                  [-70.3434159558516, -35.20356149423891],
                  [-69.7940995496016, -34.5048705091423],
                  [-69.58369293066217, -33.17805369700922],
                  [-70.22421634684484, -31.340607061445386],
                  [-69.54306400309484, -30.26252623770816],
                  [-69.38569135948808, -28.656240882979336],
                  [-69.73176069542558, -28.545314927594358],
                  [-70.17670698448808, -28.49222202569718]]]),
            {
              "system:index": "0"
            })]);

var params = {
    'regionGlacier': 'E3-6S1',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':3,
    'exportar': true,
    'qaProfile': 'cloud_shadow',
};


var YearsSensors =  [
//                [1998,  'l5', '1998-02-01', '1998-05-01',      50],
//                [1999,  'l5', '1999-02-01', '1999-04-01',      10], 
//                [2000,  'l5', '2000-02-01', '2000-05-01',      50], 
//                [2001,  'l5', '2001-02-01', '2001-04-01',      10], 
//                [2002,  'l7', '2002-01-01', '2002-03-01',      10], 
//                [2003,  'l7', '2003-02-01', '2003-04-01',      10], 
//                [2004,  'l5', '2004-01-01', '2004-03-01',      10], 
//                [2005,  'l5', '2005-02-01', '2005-04-01',      5 ],
//                [2006,  'l5', '2006-03-01', '2006-05-01',      10], 
//                [2007,  'l5', '2007-03-01', '2007-05-01',      10],
//                [2008,  'l5', '2007-10-01', '2008-04-01',      10],
//                [2009,  'l5', '2009-02-01', '2009-05-01',      50],
                [2010,  'l5', '2010-02-01', '2010-05-01',      50],
//                [2011,  'l5', '2011-01-01', '2011-03-01',      8], 
//                [2012,  'l7', '2012-01-01', '2012-02-01',      5],
//                  [2013,  'l7', '2013-01-01', '2013-05-01',      50],
//                  [2014,  'l8', '2013-12-01', '2014-02-01',      50],
//                [2015,  'l8', '2015-01-01', '2015-03-01',      5], 
//                [2016,  'l8', '2016-02-01', '2016-04-01',      6], 
//                [2017,  'l8', '2017-02-01', '2017-04-01',      5], 
//                [2018,  'l8', '2018-02-01', '2018-04-01',      5],
//                [2019,  'l8', '2019-02-01', '2019-04-01',      5],
//                [2020,  'l8', '2020-02-01', '2020-04-01',      5],
//                [2021,  'l8', '2020-12-01', '2021-02-01',      5],
//                [2022,  'l8', '2021-12-01', '2022-02-01',      5],
//                [2023,  'l8', '2023-02-01', '2023-04-01',      5],
//                [2024,  'l8', '2024-02-01', '2024-04-01',      5],
//                [2025,  'l8', '2025-02-01', '2025-04-01',      30]
             ]  
             

var AssetGlaciers = 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario';
var ec = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/E4");
var ec2 = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/E3");
var ec3 = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/E5S1");
var ec4 = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/E6S1_v2");

ec = ec.merge(ec2).merge(ec3).merge(ec4);
Map.addLayer(ec,{},'ecorregiones',false);

ec = ps


var glaciers = ee.FeatureCollection(AssetGlaciers).filterBounds(ec).map(
            function (feat) {
                return feat.buffer(5000);
            }
        );

var regionRaster = ee.Image(0).paint(ec,1).selfMask();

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

  print('# imagenes:'+yearsensor[0], Collection)
  
    Map.addLayer(Collection, {
          bands: 'swir1,nir,red',
          min:300,
          max:5000
      },'Mosaic-'+yearsensor[0], false)

  
  if(params.exportar){
    Export.image.toAsset({
      image: Mosaic,
      description:'Mosaic-'+params.regionGlacier + '-ZS-'+ yearsensor[0] + '-'+ params.version,
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E3-6S1_ZS/Mosaic-'+params.regionGlacier + '-ZS-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: ps
    });
   }
  } )

