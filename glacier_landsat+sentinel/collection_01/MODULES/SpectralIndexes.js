/** 
 *
 * @param {*} image
 */
exports.getNDVI = function (image) {

	var exp = '( b("nir") - b("red") ) / ( b("nir") + b("red") )';

	var ndvi = image.expression(exp).rename("ndvi")
		.multiply(100)
		.byte();

	return image.addBands(ndvi);
};

/**
 * 
 * @param {*} image 
 */
exports.getNDWI = function (image) {

	var exp = 'float(b("nir") - b("swir1"))/(b("nir") + b("swir1"))';

	var ndwi = image.expression(exp).rename("ndwi")
		.multiply(100)
		.byte();

	return image.addBands(ndwi);
};

/**
 *
 * @param {*} image
 */
exports.getSAVI = function (image) {

	var exp = '1.5 * (b("nir") - b("red")) / (0.5 + b("nir") + b("red"))';

	var savi = image.expression(exp).rename("savi")
		.multiply(100)
		.byte();

	return image.addBands(savi);
};

/**
 *
 * @param {*} image
 */
exports.getPRI = function (image) {

	var exp = 'float(b("blue") - b("green"))/(b("blue") + b("green"))';

	var pri = image.expression(exp).rename("pri")
		.multiply(100)
		.byte();

	return image.addBands(pri);
};

/**
 *
 * @param {*} image
 */
exports.getCAI = function (image) {

	var exp = 'float( b("swir2") / b("swir1") )';

	var cai = image.expression(exp).rename("cai")
		.multiply(100)
		.byte();

	return image.addBands(cai);
};

/**
 *
 * @param {*} image
 */
exports.getEVI = function (image) {

	var exp = '2.5 * ((b("nir") - b("red")) / (b("nir") + 6 * b("red") - 7.5 * b("blue") + 1))';

	var evi = image.expression(exp).rename("evi")
		.multiply(100)
		.byte();

	return image.addBands(evi);

};

/**
 *
 * @param {*} image
 */
exports.getEVI2 = function (image) {

	var exp = '2.5 * (b("nir") - b("red")) / (b("nir") + (2.4 * b("red")) + 1)';

	var evi2 = image.expression(exp).rename("evi2")
		.multiply(100)
		.byte();

	return image.addBands(evi2);
};

/**
 *
 * @param {*} image
 */
exports.getHallCover = function (image) {

	var exp = '( (-b("red") * 0.017) - (b("nir") * 0.007) - (b("swir2") * 0.079) + 5.22 )';

	var hallcover = image.expression(exp).rename("hallcover")
		.multiply(100);

	return image.addBands(hallcover);
};

/**
 *
 * @param {*} image
 */
exports.getHallHeigth = function (image) {

	var exp = '( (-b("red") * 0.039) - (b("nir") * 0.011) - (b("swir1") * 0.026) + 4.13 )';

	var hallheigth = image.expression(exp).rename("hallheigth")
		.multiply(100);

	return image.addBands(hallheigth);
};

/**
 *
 * @param {*} image
 */
exports.getGCVI = function (image) {

	var exp = 'b("nir") / b("green") - 1';

	var gcvi = image.expression(exp).rename("gcvi")
		.multiply(100)
		.byte();

	return image.addBands(gcvi);
};


/**
 *
 * @param {*} image
 */
exports.getNDSI = function (image) {

	var exp = '( b("green") - b("swir1") ) / ( b("green") + b("swir1") )';

	var ndsi = image.expression(exp).rename("ndsi")
		.multiply(100).add(100)
		.byte();

	return image.addBands(ndsi);
};

/**
 *
 * @param {*} image
 */
exports.getNDWImf= function (image) {

	var exp = '( b("green") - b("nir") ) / ( b("green") + b("nir") )';

	var ndwimf = image.expression(exp).rename("ndwimf")
		.multiply(100).add(100)
		.byte();

	return image.addBands(ndwimf);
};

/**
 *
 * @param {*} image
 */
exports.getCSI = function (image) {

	var exp = '(b("nir") - b("swir2")) / (b("nir") + b("swir2")) ';

	var csi = image.expression(exp).rename("csi")
		.multiply(100).add(100)
		.byte();

	return image.addBands(csi);
};

/**
 *
 * ANDSI on per-image stack (CSI / NDSI). Legacy per-image path; export mosaics use getANDSIFromMosaicDry.
 * @param {*} image
 */
exports.getANDSI = function (image) {

	var exp = '(b("csi") - b("ndsi") ) / ( b("csi") + b("ndsi") )';

	var andsi = image.expression(exp).rename("andsi")
		.multiply(100).add(100)
		.byte();

	return image.addBands(andsi);
};

/**
 * ANDSI on dry-season mosaic composites (Sentinel export stack).
 * Uses green/nir/swir1/swir2 median_dry bands from Mosaic.getMosaic output.
 * @param {*} mosaic
 */
exports.getANDSIFromMosaicDry = function (mosaic) {
	return mosaic.expression(
		'(NIR * (GREEN + SWIR1) - SWIR2 * (GREEN - SWIR1)) / ' +
		'(NIR * (GREEN + SWIR1) + SWIR2 * (GREEN - SWIR1))', {
			GREEN: mosaic.select('green_median_dry'),
			NIR: mosaic.select('nir_median_dry'),
			SWIR1: mosaic.select('swir1_median_dry'),
			SWIR2: mosaic.select('swir2_median_dry')
		}).rename('andsi');
};

/**
 * Glacier export bands: swir1, nir, red, ndsi, andsi.
 * ANDSI from dry-season mosaic composites (green/nir/swir1/swir2 median_dry).
 * @param {*} mosaic — full output from Mosaic.getMosaic
 */
exports.selectGlacierExportBands = function (mosaic) {
	var withAndsi = mosaic.addBands(exports.getANDSIFromMosaicDry(mosaic));

	return ee.Image.cat([
		withAndsi.select('swir1_median_dry').toUint16().rename('swir1'),
		withAndsi.select('nir_median_dry').toUint16().rename('nir'),
		withAndsi.select('red_median_dry').toUint16().rename('red'),
		withAndsi.select('ndsi_min').toUint8().rename('ndsi'),
		withAndsi.select('andsi')
	]);
};

/** @deprecated Use selectGlacierExportBands */
exports.selectSentinelExportBands = exports.selectGlacierExportBands;