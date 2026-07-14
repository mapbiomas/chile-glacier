/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Patagonia E7–E9, part 2 — northern subzone (ZN). Sentinel-2 via get_images_sentinel
 * (Cloud Score+).
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover, cs_threshold]
 * Export folder: COLLECTION-01/RASTERS/E789_p2/
 */

var aoi = 
    ee.FeatureCollection(
        [ee.Feature(
            ee.Geometry.Polygon(
                [[[-75.65337013493853, -49.588068193925885],
                  [-75.71934174951978, -49.7446122185699],
                  [-75.41159437290223, -51.61139511823141],
                  [-74.36214071783209, -53.36909389295149],
                  [-73.2167770898645, -53.4009260116151],
                  [-72.55707220166269, -53.43368513889248],
                  [-72.35366889154196, -53.28604447899709],
                  [-71.40261609013723, -53.025603018869624],
                  [-71.74350195778099, -52.22569563910977],
                  [-72.39220555976537, -51.744958069660306],
                  [-72.46918231228119, -51.272804877264186],
                  [-72.19914685413752, -50.897568084683584],
                  [-72.23213995693305, -50.61937471217768],
                  [-73.04571985804697, -50.177874005500634],
                  [-73.06771456961047, -49.7322516682438],
                  [-73.61741397548425, -49.682485422833835],
                  [-73.73834773311454, -49.70382077289909],
                  [-73.99120796415184, -49.547143467697204],
                  [-74.31003168123006, -49.51860107090071],
                  [-74.65084069579132, -49.40426862126064],
                  [-74.87072204303571, -49.5185956574912],
                  [-75.11259074371519, -49.58278563370782],
                  [-75.36544936450834, -49.53286065395988]]]),
            {
              "system:index": "0"
            })]);


var params = {
    'regionGlacier': 'E7-8-9-p2-ZN',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':3,
    'exportar': true,
    'qa_band': 'cs_cdf'
};

var YearsSensors =  [
              [2017,  's2_l1c', '2016-11-01', '2017-06-30',      70, 0.8],
              [2018,  's2_l1c', '2017-11-01', '2018-06-01',      60, 0.8],
              [2019,  's2_l1c', '2018-11-01', '2019-06-01',      50, 0.8],
              [2020,  's2_l1c', '2019-12-01', '2020-05-30',      60, 0.8],
              [2021,  's2_l1c', '2020-11-01', '2021-05-30',      60, 0.8],
              [2022,  's2_l1c', '2021-12-01', '2022-04-20',      60, 0.8],
              [2023,  's2_l1c', '2022-11-10', '2023-05-01',      65, 0.8],
              [2024,  's2_l1c', '2023-11-01', '2024-04-01',      70, 0.8],
              [2025,  's2_l1c', '2025-02-01', '2025-04-25',      70, 0.8],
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
