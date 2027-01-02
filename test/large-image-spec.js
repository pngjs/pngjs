"use strict";

const test = require("tape");
const { PNG } = require("../lib/png");

test("bitblt preserves large RGBA byte offsets (#286)", (t) => {
  // Record the arguments to Buffer.copy without allocating a 4 GiB image.
  const calls = [];
  const large = {
    width: 32768,
    height: 32768,
    data: {
      copy(target, offset, start, end) {
        calls.push([offset, start, end]);
      },
    },
  };
  const tile = { width: 2000, height: 2000, data: {} };
  PNG.bitblt(large, tile, 0, 16383, 2000, 2, 0, 0);
  PNG.bitblt(large, large, 32767, 32767, 1, 1, 32767, 32767);
  t.deepEqual(calls, [
    [0, 0x7ffe0000, 0x7ffe0000 + 8000],
    [8000, 0x80000000, 0x80000000 + 8000],
    [0xfffffffc, 0xfffffffc, 0x100000000],
  ]);
  t.end();
});

for (const colorType of [2, 6]) {
  test(
    "async decode preserves RGB and alpha across rows, color type " + colorType,
    (t) => {
      const data = Buffer.from([
        1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255,
      ]);
      if (colorType === 6) data[11] = 42;
      const input = PNG.sync.write(
        { width: 2, height: 2, data },
        { colorType, filterType: 2 }
      );
      new PNG().parse(input, (err, image) => {
        t.error(err);
        if (image) t.deepEqual(image.data, data);
        t.end();
      });
    }
  );
}
