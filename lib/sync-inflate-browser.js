"use strict";

const zlib = require("zlib");

// browserify-zlib ignores maxOutputLength. Read at most one extra byte
// so oversized output is detected without inflating the entire stream.
module.exports = function inflateSync(data, imageSize, interlace) {
  const inflater = zlib.createInflate();
  const flush = interlace ? zlib.Z_FINISH : zlib.Z_SYNC_FLUSH;
  const chunks = [];
  let offset = 0;
  let length = 0;
  let error;
  inflater.on("error", (err) => {
    error = err;
  });
  try {
    while (length <= imageSize) {
      const chunk = Buffer.alloc(Math.min(16384, imageSize + 1 - length));
      const remaining = inflater._handle.writeSync(
        flush,
        data,
        offset,
        data.length - offset,
        chunk,
        0,
        chunk.length
      );
      if (error) throw error;
      const [inputLeft, outputLeft] = remaining;
      offset = data.length - inputLeft;
      const written = chunk.length - outputLeft;
      chunks.push(chunk.slice(0, written));
      length += written;
      if (outputLeft) break;
    }
    return Buffer.concat(chunks, length);
  } finally {
    inflater.close();
  }
};
