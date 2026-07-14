/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Patagonia ecoregions E7–E9, part 1 (single large AOI). Sentinel-2 via
 * get_images_sentinel (Cloud Score+); summer-season windows.
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover, cs_threshold]
 * Export folder: COLLECTION-01/RASTERS/E789_p1/
 */

var aoi = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-71.36528209710497, -44.36101871503145],
                  [-71.93657115960497, -44.21159012526954],
                  [-72.17827037835497, -44.180083039554304],
                  [-72.43095592522997, -43.93533198707237],
                  [-72.56279186272997, -44.014394474257266],
                  [-72.82646373772997, -43.92741994902352],
                  [-73.14506725335497, -43.84824167940847],
                  [-73.43071178460497, -44.48655846839864],
                  [-73.54057506585497, -44.97825038011199],
                  [-73.54057506585497, -45.58890864712715],
                  [-73.71635631585497, -46.25380187109431],
                  [-74.15580944085497, -46.79803488522701],
                  [-74.54083658818554, -47.3963472610332],
                  [-74.70563151006054, -47.951164183614566],
                  [-74.88900407907654, -48.65326147387417],
                  [-74.99886736032654, -48.92108247130164],
                  [-75.21859392282654, -49.115617774910966],
                  [-75.58114275095156, -49.369927081683386],
                  [-75.19662126657654, -49.5024093123507],
                  [-75.03744086904284, -49.55462934167209],
                  [-74.79594776984275, -49.481699874966516],
                  [-74.68608448859275, -49.40490928813262],
                  [-74.42172489708821, -49.43840764602618],
                  [-74.22397099083821, -49.52049513741005],
                  [-74.0976282174007, -49.52762667789773],
                  [-73.9383264595882, -49.54545097844714],
                  [-73.8394495064632, -49.648703753479595],
                  [-73.7350793892757, -49.684257478316866],
                  [-73.6856409127132, -49.68958829602596],
                  [-73.5922571236507, -49.66470614518107],
                  [-73.31009995904053, -49.71873814301314],
                  [-73.07637244531318, -49.71751980709238],
                  [-73.0520505022895, -49.467224892409575],
                  [-72.76950819764042, -48.99909213212919],
                  [-72.36955244682, -48.79317979433593],
                  [-72.380538774945, -48.58285130555914],
                  [-72.12785322807, -48.34609388901679],
                  [-72.2116708336877, -48.08473547007394],
                  [-72.3819589196252, -47.8972451700212],
                  [-72.2281503258752, -47.63879597216567],
                  [-72.1787118493127, -47.471971664446635],
                  [-71.72585729070232, -47.20217625028948],
                  [-71.80276158757732, -47.01524153882209],
                  [-71.83022740788982, -46.868976609845376],
                  [-71.58232074688883, -46.69660432574379],
                  [-71.62077289532633, -46.3526686756678],
                  [-71.71778711288236, -46.155024480799625],
                  [-71.84558287166975, -45.92118721358977],
                  [-72.07629576229475, -45.65689064635541],
                  [-71.70579895915476, -45.16287063971305],
                  [-71.43681812818635, -44.825167308742216],
                  [-71.40935230787385, -44.587016050904765]]]),
            {
              "system:index": "0"
            })]);

var params = {
    'regionGlacier': 'EC7-8-9',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':3,
    'exportar': true,
    'qa_band': 'cs_cdf'
};

var YearsSensors =  [
              [2017,  's2_l1c', '2016-12-01', '2017-05-01',      60, 0.8],
              [2018,  's2_l1c', '2017-12-01', '2018-05-21',      50, 0.8],
              [2019,  's2_l1c', '2019-02-01', '2019-06-01',      60, 0.8],
              [2020,  's2_l1c', '2020-01-01', '2020-05-01',      50, 0.8],
            [2021,  's2_l1c', '2021-02-01', '2021-05-01',      60, 0.8],
            [2022,  's2_l1c', '2021-12-01', '2022-04-01',      60, 0.8],
            [2023,  's2_l1c', '2023-01-01', '2023-05-01',      40, 0.8],
            [2024,  's2_l1c', '2023-12-01', '2024-04-01',      60, 0.8],
              [2025,  's2_l1c', '2025-01-01', '2025-04-25',      40, 0.8]
             ]  
             

var AssetGlaciers = 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario';


var glaciers = ee.FeatureCollection(AssetGlaciers).filterBounds(aoi).map(
            function (feat) {
                return feat.buffer(8000);
            }
        );

var regionRaster = ee.Image(0).paint(aoi,1).selfMask();

Map.addLayer(
    glaciers.style({ fillColor: '000000', color: '00000000'}), 
    {}, 'GLACIARES ' + params.regionGlacier, false);
           
Map.addLayer(aoi,{},'ECORREGIÓN de trabajo ' + params.regionGlacier,false);

var getImages = require('users/gepudechile/mapbiomas:GLACIERS/MODULES/getimages/get_images_sentinel');

YearsSensors.forEach(
  function(yearsensor) {
    var param = {
  't0': yearsensor[2],
  't1': yearsensor[3],
  'satellite': yearsensor[1],
  'cloud_cover': yearsensor[4],
  'pais': params.pais,
  'regionMosaic': params.regionGlacier,
  'shadowSum': params.shadowSum,
  'qa_band': params.qa_band,
  'cs_threshold': yearsensor[5],
};
  var ImagesYear = getImages.getImages(param,[],aoi);
  var Mosaic = ImagesYear[0];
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
      description:'Mosaic-'+params.regionGlacier + '-'+ yearsensor[0] + '-'+ params.version,
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E789_p1/Mosaic-'+params.regionGlacier + '-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: aoi.geometry()
    });
   }
  } )