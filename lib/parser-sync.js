"use strict";

const inflateSync = require("./sync-inflate");
const { getImagePasses } = require("./interlace");
let SyncReader = require("./sync-reader");
let FilterSync = require("./filter-parse-sync");
let Parser = require("./parser");
let bitmapper = require("./bitmapper");
let formatNormaliser = require("./format-normaliser");

function getImageSize({ width, height, depth, bpp, interlace }) {
  const passes = interlace
    ? getImagePasses(width, height)
    : [{ width, height }];
  // Each pass pads its rows to whole bytes and has one filter byte per row.
  return passes.reduce((size, pass) => {
    const rowBytes = Math.ceil((pass.width * depth * bpp) / 8);
    return size + (rowBytes + 1) * pass.height;
  }, 0);
}

module.exports = function (buffer, options) {
  function handleError(err) {
    // Stop before SyncReader reports the remaining bytes as trailing data.
    throw err;
  }

  let metaData;
  function handleMetaData(_metaData_) {
    metaData = _metaData_;
  }

  function handleTransColor(transColor) {
    metaData.transColor = transColor;
  }

  function handlePalette(palette) {
    metaData.palette = palette;
  }

  function handleSimpleTransparency() {
    metaData.alpha = true;
  }

  let gamma;
  function handleGamma(_gamma_) {
    gamma = _gamma_;
  }

  let physical;
  function handlePhysical(x, y, unit) {
    physical = {
      x: x,
      y: y,
      unit: unit,
    };
  }

  let inflateDataList = [];
  function handleInflateData(inflatedData) {
    inflateDataList.push(inflatedData);
  }

  let reader = new SyncReader(buffer);

  let parser = new Parser(options, {
    read: reader.read.bind(reader),
    error: handleError,
    metadata: handleMetaData,
    gamma: handleGamma,
    physical: handlePhysical,
    palette: handlePalette,
    transColor: handleTransColor,
    inflateData: handleInflateData,
    simpleTransparency: handleSimpleTransparency,
  });

  parser.start();
  reader.process();

  const imageSize = getImageSize(metaData);
  if (!Number.isSafeInteger(imageSize) || imageSize <= 0) {
    throw new Error("Invalid PNG image size");
  }

  const inflatedData = inflateSync(
    Buffer.concat(inflateDataList),
    imageSize,
    metaData.interlace
  );
  inflateDataList.length = 0;
  if (inflatedData.length !== imageSize) {
    throw new Error("Unexpected PNG image data length");
  }

  let unfilteredData = FilterSync.process(inflatedData, metaData);

  let bitmapData = bitmapper.dataToBitMap(unfilteredData, metaData, options);
  unfilteredData = null;

  let normalisedBitmapData = formatNormaliser(
    bitmapData,
    metaData,
    options.skipRescale,
    options.keepIndexed
  );

  metaData.data = normalisedBitmapData;
  metaData.gamma = gamma || 0;
  if (physical) {
    metaData.physical = physical;
  }

  return metaData;
};
