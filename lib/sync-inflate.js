"use strict";

const zlib = require("zlib");

module.exports = function inflateSync(data, imageSize, interlace) {
  return zlib.inflateSync(data, {
    maxOutputLength: imageSize,
    // Preserve support for unterminated non-interlaced streams (#78).
    finishFlush: interlace
      ? zlib.constants.Z_FINISH
      : zlib.constants.Z_SYNC_FLUSH,
  });
};
