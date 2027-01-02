"use strict";

const test = require("tape");
const { PNG } = require("../lib/png");

function image(width, height, value) {
  const png = new PNG({ width, height });
  png.data.fill(value);
  return png;
}

test("bitblt rejects negative source coordinates", (t) => {
  const src = image(2, 2, 7);
  const dst = image(2, 2, 0);
  t.throws(
    () => PNG.bitblt(src, dst, -1, 0, 2, 1, 0, 0),
    /bitblt reading outside image/,
    "negative srcX"
  );
  t.throws(
    () => PNG.bitblt(src, dst, 0, -1, 1, 2, 0, 0),
    /bitblt reading outside image/,
    "negative srcY"
  );
  t.throws(
    () => PNG.bitblt(src, dst, 0, 0, -1, 1, 0, 0),
    /bitblt reading outside image/,
    "negative width"
  );
  t.throws(
    () => PNG.bitblt(src, dst, 0, 0, 1, -1, 0, 0),
    /bitblt reading outside image/,
    "negative height"
  );
  t.end();
});

test("bitblt rejects negative destination coordinates", (t) => {
  const src = image(2, 2, 7);
  const dst = image(2, 2, 0);
  t.throws(
    () => PNG.bitblt(src, dst, 0, 0, 1, 1, -1, 0),
    /bitblt writing outside image/,
    "negative deltaX"
  );
  t.throws(
    () => PNG.bitblt(src, dst, 0, 0, 1, 1, 0, -1),
    /bitblt writing outside image/,
    "negative deltaY"
  );
  t.end();
});
