"use strict";

let fs = require("fs");
let path = require("path");
let zlib = require("zlib");
let test = require("tape");
let PNG = require("../lib/png").PNG;

let source = PNG.sync.read(
  fs.readFileSync(path.join(__dirname, "in", "basn2c08.png"))
);

// The filter type is the first byte of every scanline
function usedFilterTypes(buffer) {
  let idat = [];
  for (let pos = 8; pos < buffer.length;) {
    let length = buffer.readUInt32BE(pos);
    if (buffer.toString("latin1", pos + 4, pos + 8) === "IDAT") {
      idat.push(buffer.subarray(pos + 8, pos + 8 + length));
    }
    pos += length + 12;
  }

  let raw = zlib.inflateSync(Buffer.concat(idat));
  let stride = raw.length / source.height;
  let types = new Set();
  for (let y = 0; y < source.height; y++) {
    types.add(raw[y * stride]);
  }
  return [...types].sort();
}

test("chooses between the filter types of an array", function (t) {
  let auto = PNG.sync.write(source, { filterType: -1 });
  let all = PNG.sync.write(source, { filterType: [0, 1, 2, 3, 4] });
  t.ok(all.equals(auto), "all filter types are the same as auto");

  let single = PNG.sync.write(source, { filterType: 2 });
  t.ok(PNG.sync.write(source, { filterType: [2] }).equals(single));

  for (let filterType of [
    [0, 1],
    [1, 4],
    [4, 2, 0],
  ]) {
    let buffer = PNG.sync.write(source, { filterType });
    t.ok(
      usedFilterTypes(buffer).every((type) => filterType.includes(type)),
      `only uses ${filterType}`
    );
    t.deepEqual(PNG.sync.read(buffer).data, source.data);
  }
  t.end();
});

test("packs a stream with an array of filter types", function (t) {
  let png = new PNG({
    width: source.width,
    height: source.height,
    filterType: [1, 4],
  });
  source.data.copy(png.data);

  let chunks = [];
  png
    .pack()
    .on("data", (chunk) => chunks.push(chunk))
    .on("error", t.end)
    .on("end", function () {
      let buffer = Buffer.concat(chunks);
      t.deepEqual(usedFilterTypes(buffer), [1, 4], "uses both Sub and Paeth");
      t.deepEqual(PNG.sync.read(buffer).data, source.data);
      t.end();
    });
});

test("rejects filter types that do not exist", function (t) {
  for (let filterType of [
    5,
    [],
    [1, 5],
    [-1],
    "1",
    new Array(1),
    [1].concat(new Array(1), 4),
  ]) {
    t.throws(
      () => PNG.sync.write(source, { filterType }),
      /unrecognised filter types/,
      JSON.stringify(filterType)
    );
  }
  t.end();
});
