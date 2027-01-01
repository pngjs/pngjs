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

test("writes RGB input when inputHasAlpha is false", function (t) {
  const rgb = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
  const expected = {
    0: [20, 20, 20, 50, 50, 50, 80, 80, 80, 110, 110, 110],
    2: rgb,
    4: [20, 20, 20, 50, 50, 50, 80, 80, 80, 110, 110, 110],
    6: rgb,
  };

  for (const bitDepth of [8, 16]) {
    const data = Buffer.from(
      bitDepth === 8 ? rgb : new Uint16Array(rgb).buffer
    );
    for (const colorType of [0, 2, 4, 6]) {
      const encoded = PNG.sync.write(
        { width: 2, height: 2, data },
        { bitDepth, colorType, inputHasAlpha: false }
      );
      const decoded = PNG.sync.read(encoded, { skipRescale: true });
      const name = "color type " + colorType + ", bit depth " + bitDepth;
      const samples = Array.from(decoded.data);
      t.deepEqual(
        samples.filter((_, i) => i % 4 !== 3),
        expected[colorType],
        name + " keeps the colors"
      );
      t.deepEqual(
        samples.filter((_, i) => i % 4 === 3),
        Array(4).fill(2 ** bitDepth - 1),
        name + " is opaque"
      );
    }
  }
  t.end();
});
