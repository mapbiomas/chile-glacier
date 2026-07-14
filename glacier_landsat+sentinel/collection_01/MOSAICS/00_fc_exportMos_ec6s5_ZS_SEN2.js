/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Ecoregion E6S5, southern subzone (ZS). Sentinel-2 harmonized TOA with
 * Cloud Score+ (get_images_sentinel); ANDSI added to export stack.
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover, cs_threshold]
 * Export folder: COLLECTION-01/RASTERS/E6S5_ZS/
 */

var aoi = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-72.93637647643504, -41.823557373616055],
                  [-72.95285596862254, -41.9830054371599],
                  [-72.87045850768504, -42.556366755873995],
                  [-72.88626199701098, -42.94515209082459],
                  [-73.16201159826235, -43.33395601863715],
                  [-73.30272752759488, -43.9564518349007],
                  [-72.97588426587613, -44.01178695515097],
                  [-72.78362352368863, -44.067070494371386],
                  [-72.63530809400113, -44.09666545696591],
                  [-72.50896532056363, -44.12230244922305],
                  [-72.41558153150113, -44.15384040473434],
                  [-72.21772576168753, -44.198697030628104],
                  [-72.01722527340628, -44.26757513065289],
                  [-71.57777214840628, -44.36583256946062],
                  [-71.36800368631407, -44.447055421351386],
                  [-71.15916791376478, -44.10360019525065],
                  [-71.20752816617572, -43.4376345476248],
                  [-71.43672212247968, -42.678645736678845],
                  [-71.07966645841718, -41.76746692611949],
                  [-71.37628493204816, -41.58695982519701],
                  [-71.79101881876693, -41.59312244236086],
                  [-72.04095778361066, -41.64240219970888],
                  [-72.22223219767316, -41.599284471227534],
                  [-72.50238356486066, -41.62392670342115],
                  [-72.70563063517316, -41.63419152179839],
                  [-72.83181984185528, -41.72073250547068]]]),
            {
              "system:index": "0"
            })]);

var params = {
    'regionGlacier': 'E6S5-ZS',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':1,
    'exportar': true,
    'qa_band': 'cs_cdf'
};

var YearsSensors =  [
              [2017,  's2_l1c', '2017-01-01', '2017-05-01',      60, 0.8],
//              [2018,  's2_l1c', '2018-01-01', '2018-04-21',      60, 0.8],
//              [2019,  's2_l1c', '2019-02-01', '2019-06-01',      60, 0.8],
//              [2020,  's2_l1c', '2020-02-01', '2020-04-01',      50, 0.8],
//              [2021,  's2_l1c', '2021-02-01', '2021-05-01',      60, 0.8],
//              [2022,  's2_l1c', '2022-01-01', '2022-04-01',      60, 0.8],
//              [2023,  's2_l1c', '2023-02-01', '2023-05-01',      50, 0.8],
//              [2024,  's2_l1c', '2024-02-01', '2024-04-01',      60, 0.8],
//              [2025,  's2_l1c', '2025-01-01', '2025-04-25',      40, 0.8]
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
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E6S5_ZS/Mosaic-'+params.regionGlacier + '-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: aoi.geometry()
    });
   }
  } )