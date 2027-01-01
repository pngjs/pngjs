"use strict";

const test = require("tape");
const inflateSync = require("../lib/sync-inflate");

test("sync inflate rejects missing and invalid compressed data", function (t) {
  for (const input of [Buffer.alloc(0), Buffer.from("invalid")]) {
    t.throws(() => inflateSync(input, { chunkSize: 64, maxLength: 64 }));
  }
  t.end();
});
