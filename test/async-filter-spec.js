"use strict";

const test = require("tape");
const zlib = require("zlib");
const Packer = require("../lib/packer");
const { PNG } = require("../lib/png");
const { PNG_SIGNATURE, TYPE_IHDR } = require("../lib/constants");

for (const interlace of [0, 1]) {
  test(
    "async filter errors reach the callback once, interlace " + interlace,
    (t) => {
      t.plan(4);
      const packer = new Packer({});
      const header = packer.packIHDR(1, 1).slice(8, 21);
      header[12] = interlace;
      for (const [row, expected] of [
        [Buffer.alloc(4), /Unexpected end/],
        [Buffer.from([5, 0, 0, 0, 0]), /filter type/],
      ]) {
        const input = Buffer.concat([
          Buffer.from(PNG_SIGNATURE),
          packer._packChunk(TYPE_IHDR, header),
          packer.packIDAT(zlib.deflateSync(row)),
          packer.packIEND(),
        ]);
        new PNG().parse(input, (err, image) => {
          t.match(err.message, expected);
          t.equal(image, null);
        });
      }
    }
  );
}
