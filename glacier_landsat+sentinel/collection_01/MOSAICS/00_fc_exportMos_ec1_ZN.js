/**
 * MapBiomas Water — Glacier mosaic export (Chile)
 *
 * Ecoregion E1, northern subzone (ZN). Landsat via get_images_landsat (qaProfile: cloud_shadow).
 * Export mask from parte_norte; collection extent uses full E1 ecoregion.
 * Dry-season date windows (mostly Oct–Feb).
 *
 * YearsSensors: [year, satellite, t0, t1, maxCloudCover]
 * Export folder: COLLECTION-01/RASTERS/E1_ZN/
 */

var parte_sur = 
    ee.Geometry.Polygon(
        [[[-67.70398806566577, -22.93042274831273],
          [-67.97092832936573, -22.977837440653424],
          [-68.11208916457726, -23.27784123173606],
          [-68.21096611770226, -24.152926223301606],
          [-68.7638715231602, -24.660776166791845],
          [-68.81137967774364, -25.534265066969336],
          [-69.17302517062761, -27.15325275623588],
          [-68.0809556150421, -27.053898299842537],
          [-68.27216977027821, -25.335015718601518],
          [-68.29448317680463, -24.55538789441162],
          [-67.57016603485187, -24.21052261464891],
          [-67.24329285184709, -24.027511037048143],
          [-67.05950887294328, -23.14848865035992],
          [-67.41907410184709, -22.893746789749226]]]),
    parte_norte = 
    ee.Geometry({
      "type": "GeometryCollection",
      "geometries": [
        {
          "type": "Polygon",
          "coordinates": [
            [
              [
                -67.92150029525052,
                -22.935490508086996
              ],
              [
                -67.81988092057449,
                -23.01008887450701
              ],
              [
                -67.69216408456164,
                -23.007099667905948
              ],
              [
                -67.56305813482157,
                -22.97753043090152
              ],
              [
                -67.55070155562284,
                -22.880445762036647
              ],
              [
                -67.60562371558665,
                -22.793755056487615
              ],
              [
                -67.65844405142107,
                -22.760835140270377
              ],
              [
                -67.67616662973629,
                -22.732338259634144
              ],
              [
                -67.69442073917504,
                -22.708893992025704
              ],
              [
                -67.70208319549184,
                -22.696861348641164
              ],
              [
                -67.70798080553254,
                -22.68157671461864
              ],
              [
                -67.71828354746266,
                -22.631549446195105
              ],
              [
                -67.79653460894077,
                -22.506285475759597
              ],
              [
                -67.94829536858649,
                -21.991705763034002
              ],
              [
                -68.11056459415005,
                -21.58326202370038
              ],
              [
                -68.09833591781324,
                -21.246946172262493
              ],
              [
                -68.19992711210602,
                -21.11007183754753
              ],
              [
                -68.365932128216,
                -21.03463984941925
              ],
              [
                -68.69291779400162,
                -21.04603988941825
              ],
              [
                -68.68570139104018,
                -21.694694003806294
              ],
              [
                -68.37808680064445,
                -22.35667565025836
              ],
              [
                -68.21329336049776,
                -22.529295750418246
              ]
            ]
          ],
          "geodesic": true,
          "evenOdd": true
        },
        {
          "type": "Polygon",
          "coordinates": [
            [
              [
                -69.60068179553578,
                -18.47477695797686
              ],
              [
                -69.18580010851441,
                -18.534984576948528
              ],
              [
                -68.95370306337809,
                -18.52313587080582
              ],
              [
                -68.90304995959828,
                -18.328833250797715
              ],
              [
                -68.98173805225422,
                -17.984253066650737
              ],
              [
                -69.19730899615301,
                -17.869276002032088
              ],
              [
                -69.26010562366078,
                -17.694124914241694
              ],
              [
                -69.44709271716934,
                -17.487619101549534
              ],
              [
                -69.79843570178578,
                -17.571100411004696
              ],
              [
                -69.87533999866078,
                -17.675807440859337
              ],
              [
                -69.89182592220047,
                -17.870540008629003
              ],
              [
                -69.83139468616078,
                -18.099244439004757
              ]
            ]
          ],
          "evenOdd": true
        },
        {
          "type": "Polygon",
          "coordinates": [
            [
              [
                -68.80680251152444,
                -19.710689189201908
              ],
              [
                -68.79512567353783,
                -19.750765433130024
              ],
              [
                -68.6952187521511,
                -19.869954156436364
              ],
              [
                -68.56063623261986,
                -19.784690011686873
              ],
              [
                -68.6457802755886,
                -19.658001476618736
              ],
              [
                -68.81881494355736,
                -19.680955056879228
              ]
            ]
          ],
          "geodesic": true,
          "evenOdd": true
        }
      ],
      "coordinates": []
    });
    
    


var params = {
    'regionGlacier': 'E1',
    'pais': 'CHILE',
    'shadowSum':3500,
    'version':3,
    'exportar': true,
    'qaProfile': 'cloud_shadow',
};


var YearsSensors =  [
              [1998,  'l5', '1997-10-01', '1998-02-01',      90],
              [1999,  'l5', '1998-10-01', '1999-01-01',      90], 
              [2000,  'l5', '1999-09-20', '1999-12-15',      100],
              [2001,  'l5', '2000-10-01', '2000-12-30',      90],
              [2002,  'l5', '2001-10-01', '2001-12-01',      90], 
              [2003,  'l7', '2002-10-01', '2002-12-01',      90], 
              [2004,  'l5', '2003-10-01', '2003-12-01',      90], 
              [2005,  'l5', '2004-10-01', '2004-12-01',      90], 
//              [2006,  'l5', '2005-10-01', '2006-02-01',      90],
//              [2007,  'l5', '2006-10-01', '2006-12-01',      90], 
//              [2008,  'l5', '2007-09-01', '2007-12-15',      100],
//              [2009,  'l5', '2008-10-01', '2008-12-01',      90],
//              [2010,  'l5', '2009-10-01', '2010-02-01',      90],
//              [2011,  'l5', '2010-10-01', '2010-12-01',      90],
//              [2012,  'l5', '2011-09-01', '2012-01-20',      90],
//              [2013,  'l7', '2012-10-01', '2012-12-30',      90],
//              [2014,  'l8', '2013-09-01', '2014-02-20',      90],
//              [2015,  'l8', '2014-10-01', '2014-12-01',      90], 
//              [2016,  'l8', '2015-10-01', '2016-03-01',      90],
//              [2017,  'l8', '2016-10-01', '2017-02-01',      90],
//              [2018,  'l8', '2017-10-01', '2018-02-01',      90],
//              [2019,  'l8', '2018-10-01', '2018-12-01',      90], 
//              [2020,  'l8', '2019-10-01', '2019-12-01',      90], 
//              [2021,  'l8', '2020-10-01', '2021-02-01',      90],
//              [2022,  'l8', '2021-10-01', '2021-12-01',      90],
//              [2023,  'l8', '2022-10-01', '2022-12-01',      90], 
//              [2024,  'l8', '2023-10-01', '2023-12-01',      90],
//              [2025,  'l8', '2024-10-01', '2025-02-01',      90]
             ]  
             

var AssetGlaciers = 'projects/mapbiomas-chile/assets/WATER/GLACIERS/Glaciares_Inventario';
var ec = ee.FeatureCollection("projects/mapbiomas-chile/assets/LULC/COLLECTION-02/ANCILLARY_DATA/GENERAL/ECORREGIONES/" + params.regionGlacier);

var glaciers = ee.FeatureCollection(AssetGlaciers).filterBounds(parte_norte).map(
            function (feat) {
                return feat.buffer(6000);
            }
        );

var regionRaster = ee.Image(0).paint(parte_norte,1).selfMask();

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
      

  if(params.exportar){
    Export.image.toAsset({
      image: Mosaic,
      description:'Mosaic-'+params.regionGlacier + '-ZN-'+ yearsensor[0] + '-'+ params.version,
      assetId:'projects/mapbiomas-chile/assets/WATER/GLACIERS/COLLECTION-01/RASTERS/E1_ZN/Mosaic-'+params.regionGlacier + '-ZN-'+ yearsensor[0] + '-'+ params.version,
      scale: 30,
      pyramidingPolicy: {
        '.default': 'mode'
      },
      maxPixels: 1e13,
      region: parte_norte
    });
   }
  } );