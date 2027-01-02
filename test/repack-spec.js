"use strict";

const { Writable } = require("stream");
const test = require("tape");
const { PNG } = require("../lib/png");

function pipePack(png) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const dest = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk);
        callback();
      },
    });
    dest.on("finish", () => resolve(Buffer.concat(chunks)));
    dest.on("error", reject);
    png.pack().pipe(dest);
  });
}

function fillColor(png, r, g, b, a) {
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = a;
  }
}

test("packing the same PNG instance repeatedly produces valid PNGs", async (t) => {
  const png = new PNG({ width: 8, height: 8 });
  const warnings = [];
  const onWarning = (warning) => warnings.push(warning);
  process.on("warning", onWarning);

  try {
    for (let i = 0; i < 12; i++) {
      fillColor(png, (i * 20) & 0xff, (i * 40) & 0xff, 128, 255);
      const output = await pipePack(png);
      const decoded = PNG.sync.read(output);
      t.equal(decoded.width, 8);
      t.equal(decoded.height, 8);
      t.ok(decoded.data.equals(png.data), "pixels match on pack #" + (i + 1));
    }
    t.equal(
      warnings.filter((w) => w.name === "MaxListenersExceededWarning").length,
      0,
      "no MaxListenersExceededWarning emitted"
    );
  } finally {
    process.removeListener("warning", onWarning);
  }
});

test("packing the same PNG with gamma and palette preserves metadata", async (t) => {
  const png = new PNG({
    width: 2,
    height: 2,
    colorType: 3,
    inputColorType: 3,
    inputHasAlpha: false,
  });
  png.gamma = 0.45455;
  png.palette = [
    [255, 0, 0, 255],
    [0, 255, 0, 128],
  ];
  png.data = Buffer.from([0, 1, 1, 0]);

  const first = await pipePack(png);
  const second = await pipePack(png);
  t.ok(second.equals(first), "subsequent pack output matches first");

  const decoded = PNG.sync.read(second);
  t.equal(decoded.gamma, png.gamma);
  t.deepEqual(decoded.palette, png.palette);
});

test("packing a PNG without pixel data still emits an error", (t) => {
  t.plan(1);
  const png = new PNG();
  png.on("error", (err) => {
    t.equal(err, "No data provided");
  });
  png.pack();
});
