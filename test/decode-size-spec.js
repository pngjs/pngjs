"use strict";

const test = require("tape");
const Packer = require("../lib/packer");
const { PNG } = require("../lib/png");
const { PNG_SIGNATURE, TYPE_IHDR } = require("../lib/constants");

test("reject invalid and oversized dimensions before requesting data", (t) => {
  const packer = new Packer({});
  t.plan(16);
  for (const interlace of [0, 1]) {
    for (const [width, height, expected] of [
      [0, 1, /dimensions/],
      [1, 0x80000000, /dimensions/],
      [65536, 32768, /pixel limit/],
      [0x7fffffff, 1, /Unsupported bit depth/],
    ]) {
      const header = packer.packIHDR(width, height).slice(8, 21);
      header[12] = interlace;
      // Stop after dimension checks without allocating a full image at the limit.
      header[8] = 0;
      const input = Buffer.concat([
        Buffer.from(PNG_SIGNATURE),
        packer._packChunk(TYPE_IHDR, header),
      ]);
      t.throws(() => PNG.sync.read(input), expected);
      new PNG().parse(input, (err) => t.match(err.message, expected));
    }
  }
});

test("maxPixels is inclusive and configurable in both APIs", (t) => {
  const input = PNG.sync.write({ width: 2, height: 2, data: Buffer.alloc(16) });
  t.plan(7);
  for (const maxPixels of [0, 1.5, Infinity]) {
    t.throws(() => PNG.sync.read(input, { maxPixels }), /maxPixels/);
  }
  t.throws(() => PNG.sync.read(input, { maxPixels: 3 }), /pixel limit/);
  t.equal(PNG.sync.read(input, { maxPixels: 4 }).data.length, 16);
  new PNG({ maxPixels: 3 }).parse(input, (err) =>
    t.match(err.message, /pixel limit/)
  );
  new PNG({ maxPixels: 4 }).parse(input, (err) => t.error(err));
});
