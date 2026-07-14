/**
 * Landsat Collection 2 TOA pixel_qa masks for glacier mosaics.
 *
 * MapBiomas Chile — Chile Water / Glaciers, Collection 01.
 *
 * Profiles (param.qaProfile in get_images_landsat.js):
 *   cloud_cirrus  — clear cloud (bit 3) and cirrus (bit 2)
 *   cloud_shadow  — mask cloud (bit 3) or shadow (bit 4)
 *   shadow_only   — mask shadow only (bit 4)
 */

var PROFILES = {
  cloud_cirrus: function (qa) {
    var cloud = Math.pow(2, 3);
    var cirrus = Math.pow(2, 2);
    return qa.bitwiseAnd(cloud).eq(0).and(qa.bitwiseAnd(cirrus).eq(0));
  },
  cloud_shadow: function (qa) {
    var cloud = qa.bitwiseAnd(1 << 3).neq(0);
    var shadow = qa.bitwiseAnd(1 << 4).neq(0);
    return cloud.or(shadow).not();
  },
  shadow_only: function (qa) {
    var shadow = qa.bitwiseAnd(1 << 4).neq(0);
    return shadow.not();
  }
};

exports.applyLandsatMask = function (image, profile) {
  profile = profile || 'cloud_cirrus';
  var fn = PROFILES[profile];
  if (!fn) {
    throw new Error('Unknown qaProfile: ' + profile);
  }
  var qa = image.select('pixel_qa').int16();
  return image.updateMask(fn(qa));
};

exports.profiles = Object.keys(PROFILES);
