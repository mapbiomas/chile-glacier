/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Patagonia E7–E9, part 2 — southern subzone (ZS). Sentinel-2 via get_images_sentinel
 * (Cloud Score+).
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover, cs_threshold]
 * Export folder: COLLECTION-01/RASTERS/E789_p2/
 */

var aoi = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-73.14959343068027, -54.52626961916937],
                  [-72.57830436818027, -54.589976769230994],
                  [-72.17181022755527, -54.7614893734597],
                  [-69.53509147755527, -55.63304248622232],
                  [-68.78802116505527, -55.608227896403065],
                  [-67.92010124318027, -55.483919183878406],
                  [-67.39275749318027, -54.90070522626116],
                  [-67.59051139943027, -54.77416520246705],
                  [-68.43645866505527, -54.33455050372758],
                  [-69.41424186818027, -54.096859842885195],
                  [-70.31512077443027, -54.032384129994085],
                  [-71.29160193290356, -53.51707237704145],
                  [-71.41245154227856, -52.997873394207566],
                  [-72.35727576102856, -53.248401364494846],
                  [-72.60996130790356, -53.40587792368835],
                  [-74.36777380790356, -53.34033332553748]]]),
            {
              "system:index": "0"
            })]);
var params = {
    'regionGlacier': 'E7-8-9-p2-ZS',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':2,
    'exportar': true,
    'qa_band': 'cs_cdf'
};


var YearsSensors =  [
             [2017,  's2_l1c', '2016-11-01', '2017-07-30',      65, 0.8],
             [2018,  's2_l1c', '2017-11-01', '2018-06-01',      60, 0.8],
             [2019,  's2_l1c', '2018-11-01', '2019-06-01',      60, 0.8],
             [2020,  's2_l1c', '2019-12-01', '2020-05-30',      65, 0.8],
             [2021,  's2_l1c', '2020-11-01', '2021-05-30',      65, 0.8],
             [2022,  's2_l1c', '2021-12-01', '2022-04-20',      60, 0.8],
             [2023,  's2_l1c', '2022-09-10', '2023-05-01',      60, 0.8],
             [2024,  's2_l1c', '2023-11-01', '2024-05-01',      70, 0.8],
             [2025,  's2_l1c', '2024-11-01', '2025-04-25',      65, 0.8],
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
      
  if(params.exportar){
    Export.image.toAsset({
          image: Mosaic,
          description:'Mosaic-'+params.regionGlacier + '-'+ yearsensor[0] + '-'+ params.version,
            assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E789_p2/Mosaic-'+params.regionGlacier + '-'+ yearsensor[0] + '-'+ params.version,
          scale: 30,
          pyramidingPolicy: {
            '.default': 'mode'
          },
          maxPixels: 1e13,
          region: aoi.geometry()
        });
   }
  } )
