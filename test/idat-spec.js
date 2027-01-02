"use strict";

const test = require("tape");
const { PNG } = require("../lib/png");

function idatLengths(buffer) {
  const lengths = [];
  for (let offset = 8; offset < buffer.length; ) {
    const length = buffer.readUInt32BE(offset);
    if (buffer.toString("ascii", offset + 4, offset + 8) === "IDAT") {
      lengths.push(length);
    }
    offset += length + 12;
  }
  return lengths;
}

function pack(png) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    png
      .on("data", (chunk) => chunks.push(chunk))
      .on("error", reject)
      .on("end", () => resolve(Buffer.concat(chunks)))
      .pack();
  });
}

const options = {
  width: 16,
  height: 16,
  deflateLevel: 0,
  deflateChunkSize: 256,
};

test("sync IDAT chunks preserve pixels and respect exact and partial boundaries", (t) => {
  const png = new PNG({ ...options });
  png.data.fill(42);
  const original = PNG.sync.write(png, { ...options });
  const lengths = idatLengths(original);
  t.equal(lengths.length, 1, "one IDAT by default");
  const size = lengths[0];
  for (const limit of [-1, size, size - 1]) {
    const output = PNG.sync.write(png, {
      ...options,
      maximumDataChunkSize: limit,
    });
    if (limit === size - 1) {
      t.deepEqual(idatLengths(output), [size - 1, 1]);
    } else {
      t.ok(output.equals(original), "no extra chunk when no split is needed");
    }
    t.ok(PNG.sync.read(output).data.equals(png.data));
  }
  t.end();
});

test("async IDAT chunks split each deflate buffer and preserve pixels", async (t) => {
  const original = await pack(new PNG({ ...options }));
  const lengths = idatLengths(original);
  t.ok(lengths.length > 1, "multiple deflate buffers by default");
  const png = new PNG({ ...options, maximumDataChunkSize: 100 });
  const output = await pack(png);
  const expected = [];
  for (const length of lengths) {
    for (let remaining = length; remaining > 0; remaining -= 100) {
      expected.push(Math.min(remaining, 100));
    }
  }
  t.deepEqual(idatLengths(output), expected);
  t.ok(PNG.sync.read(output).data.equals(png.data));
});

test("both encoders reject invalid IDAT sizes", (t) => {
  const png = new PNG({ ...options });
  for (const maximumDataChunkSize of [0, -2, Infinity, NaN, 1.5, "32", null]) {
    t.throws(() => new PNG({ maximumDataChunkSize }), /maximumDataChunkSize/);
    t.throws(
      () => PNG.sync.write(png, { maximumDataChunkSize }),
      /maximumDataChunkSize/
    );
  }
  t.end();
});

test("sync encoding supports more chunks than the function argument limit", (t) => {
  const png = new PNG({ width: 200, height: 200 });
  const output = PNG.sync.write(png, {
    deflateLevel: 0,
    maximumDataChunkSize: 1,
  });
  const lengths = idatLengths(output);
  t.ok(lengths.length > 160000);
  t.ok(lengths.every((length) => length === 1));
  t.end();
});
