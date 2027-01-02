"use strict";

const test = require("tape");
const zlib = require("zlib");
const Packer = require("../lib/packer");
const { PNG } = require("../lib/png");
const { PNG_SIGNATURE, TYPE_tRNS } = require("../lib/constants");

for (const [colorType, length] of [
  [0, 2],
  [2, 6],
]) {
  test("tRNS length for color type " + colorType, (t) => {
    const packer = new Packer({ colorType });
    function image(size) {
      return Buffer.concat([
        Buffer.from(PNG_SIGNATURE),
        packer.packIHDR(1, 1),
        packer._packChunk(TYPE_tRNS, Buffer.alloc(size)),
        packer.packIDAT(zlib.deflateSync(Buffer.alloc(colorType + 2))),
        packer.packIEND(),
      ]);
    }
    t.plan(5);
    t.equal(PNG.sync.read(image(length)).data[3], 0);
    for (const size of [length - 1, length + 1]) {
      t.throws(() => PNG.sync.read(image(size)), /Invalid tRNS chunk length/);
      new PNG().parse(image(size), (err) => {
        t.match(err.message, /Invalid tRNS chunk length/);
      });
    }
  });
}
