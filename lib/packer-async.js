"use strict";

let util = require("util");
let Stream = require("stream");
let constants = require("./constants");
let Packer = require("./packer");

let PackerAsync = (module.exports = function (opt) {
  Stream.call(this);

  let options = opt || {};

  this._packer = new Packer(options);

  this.readable = true;
});
util.inherits(PackerAsync, Stream);

PackerAsync.prototype.pack = function (
  data,
  width,
  height,
  gamma,
  palette,
  transColor
) {
  // Create a fresh deflate stream per pack() call so a PNG can be packed more than once.
  let deflate;
  try {
    deflate = this._packer.createDeflate();
  } catch (err) {
    this.emit("error", err);
    return;
  }

  // Signature
  this.emit("data", Buffer.from(constants.PNG_SIGNATURE));
  this.emit("data", this._packer.packIHDR(width, height));

  if (gamma) {
    this.emit("data", this._packer.packGAMA(gamma));
  }

  if (palette) {
    this.emit("data", this._packer.packPLTE(palette));
  }

  if (palette || transColor) {
    let chunkTRNS = this._packer.packTRNS(palette, transColor);
    if (chunkTRNS) {
      this.emit("data", chunkTRNS);
    }
  }

  let filteredData = this._packer.filterData(data, width, height);

  // compress it
  deflate.on("error", this.emit.bind(this, "error"));

  deflate.on(
    "data",
    function (compressedData) {
      for (const chunk of this._packer.packIDATs(compressedData)) {
        this.emit("data", chunk);
      }
    }.bind(this)
  );

  deflate.on(
    "end",
    function () {
      this.emit("data", this._packer.packIEND());
      this.emit("end");
    }.bind(this)
  );

  deflate.end(filteredData);
};
