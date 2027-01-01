"use strict";

const PNG = require("../lib/png").PNG;
const test = require("tape");

test("writes 16-bit RGB from aligned and unaligned buffer slices", function (t) {
  const rgb = new Uint16Array([0x1234, 0x5678, 0x9abc]);

  for (const offset of [2, 1]) {
    const data = Buffer.alloc(10).subarray(offset, offset + rgb.byteLength);
    data.set(new Uint8Array(rgb.buffer));

    const encoded = PNG.sync.write(
      { width: 1, height: 1, data },
      { bitDepth: 16, inputColorType: 2 }
    );
    const decoded = PNG.sync.read(encoded, { skipRescale: true });
    t.deepEqual(Array.from(decoded.data), [...rgb, 0xffff], "offset " + offset);
  }
  t.end();
});
