"use strict";

const test = require("tape");
const zlib = require("zlib");
const Packer = require("../lib/packer");
const { PNG } = require("../lib/png");
const { PNG_SIGNATURE, TYPE_IHDR } = require("../lib/constants");

function makePng(data, interlace = false) {
  const packer = new Packer({});
  const header = packer.packIHDR(2, 2).slice(8, 21);
  header[12] = interlace ? 1 : 0;
  return Buffer.concat([
    Buffer.from(PNG_SIGNATURE),
    packer._packChunk(TYPE_IHDR, header),
    packer.packIDAT(data),
    packer.packIEND(),
  ]);
}

test("sync inflate rejects missing and invalid compressed data", function (t) {
  for (const input of [Buffer.alloc(0), Buffer.from("invalid")]) {
    t.throws(() => PNG.sync.read(makePng(input)));
  }
  t.end();
});

test("sync read requires exactly the expected filtered scanlines", function (t) {
  // A 2x2 RGBA image has 16 pixel bytes and either two or three filter bytes.
  for (const interlace of [false, true]) {
    const size = interlace ? 19 : 18;
    const image = (n) => makePng(zlib.deflateSync(Buffer.alloc(n)), interlace);
    t.equal(PNG.sync.read(image(size)).data.length, 16);
    t.throws(() => PNG.sync.read(image(size - 1)), /data length/);
    t.throws(() => PNG.sync.read(image(size + 1)), {
      code: "ERR_BUFFER_TOO_LARGE",
    });
  }
  t.end();
});

test("sync read accepts a missing zlib trailer only with complete non-interlaced rows", function (t) {
  const withoutTrailer = (n) => zlib.deflateSync(Buffer.alloc(n)).slice(0, -4);
  t.equal(PNG.sync.read(makePng(withoutTrailer(18))).data.length, 16);
  t.throws(() => PNG.sync.read(makePng(withoutTrailer(17))));
  t.throws(() => PNG.sync.read(makePng(withoutTrailer(19), true)));
  t.end();
});

test("browser bundle limits sync output across multiple chunks", function (t) {
  const BrowserPNG = require("../browser").PNG;
  const pixels = Buffer.alloc(100 * 100 * 4, 42);
  const png = PNG.sync.write({ width: 100, height: 100, data: pixels });
  t.ok(pixels.equals(Buffer.from(BrowserPNG.sync.read(png).data)));
  const tooLarge = zlib.deflateSync(Buffer.alloc(40000));
  for (const interlace of [false, true]) {
    t.throws(
      () => BrowserPNG.sync.read(makePng(tooLarge, interlace)),
      /data length/
    );
  }
  t.end();
});
