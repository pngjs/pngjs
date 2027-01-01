let fs = require("fs");
let PNG = require("../lib/png").PNG;
let test = require("tape");

let noLargeOption = process.argv.indexOf("nolarge") >= 0;

fs.readdir(__dirname + "/in/", function (err, files) {
  if (err) throw err;

  files = files.filter(function (file) {
    return (
      (!noLargeOption || !file.match(/large/i)) &&
      Boolean(file.match(/.*[in]3.*\.png$/i))
    );
  });

  console.log("Rewriting images");

  files.forEach(function (file) {
    let expectedError = false;
    if (file.match(/^x/)) {
      expectedError = true;
    }

    test("rewrite sync - " + file, function (t) {
      t.timeoutAfter(1000 * 60 * 5);

      let data = fs.readFileSync(__dirname + "/in/" + file);
      let png;
      try {
        png = PNG.sync.read(data, { keepIndexed: true });
      } catch (e) {
        if (!expectedError) {
          t.fail(
            "Unexpected error parsing.." +
              file +
              "\n" +
              e.message +
              "\n" +
              e.stack
          );
        } else {
          t.pass("completed");
        }
        return t.end();
      }

      if (expectedError) {
        t.fail("Sync: Error expected, parsed fine .. - " + file);
        return t.end();
      }

      if (png.colorType !== 3) {
        t.fail(
          "this test can only handle indexed images, this file is not: " + file
        );
        return t.end();
      }
      let outpng = new PNG();
      outpng.gamma = png.gamma;
      outpng.palette = png.palette;
      outpng.data = png.data;
      outpng.width = png.width;
      outpng.height = png.height;

      let outData = PNG.sync.write(outpng, {
        bitDepth: png.depth,
        colorType: png.colorType,
        inputColorType: 3,
        filterType: 0, // to match source files
      });

      // We can't match against the source file because differences in the
      // compressor implementation result in larger files, so instead we reopen
      // the new file and check the pixel data against the original.
      console.log("Reading back rewritten image");
      let png2;
      try {
        png2 = PNG.sync.read(outData, { keepIndexed: true });
      } catch (e) {
        t.fail(
          "Unexpected error parsing newly generated file\n" +
            e.message +
            "\n" +
            e.stack
        );
        return t.end();
      }

      if (png2.colorType !== 3) {
        t.fail("file was not written as indexed when it was supposed to be");
        return t.end();
      }

      if (png2.depth !== png.depth) {
        t.fail(
          "file was written at depth " +
            png2.depth +
            " but it was supposed to be " +
            png.depth
        );
        return t.end();
      }

      // Compare the palette
      for (
        let i = 0;
        i < Math.max(png.palette.length, png2.palette.length);
        i++
      ) {
        for (let c = 0; c < 4; c++) {
          if (png.palette[i][c] != png2.palette[i][c]) {
            let component = ["red", "green", "blue", "alpha"];
            t.fail(
              "Palette entry " +
                i +
                " " +
                component[c] +
                " component was not written correctly (expected " +
                png.palette[i][c] +
                ", got " +
                png2.palette[i][c] +
                ")"
            );
            return t.end();
          }
        }
      }

      for (let i = 0; i < Math.max(png.data.length, png2.data.length); i++) {
        if (png.data[i] !== png2.data[i]) {
          t.fail(
            "Error at pixel index " +
              i +
              ": expected indexed color " +
              png.data[i] +
              ", got " +
              png2.data[i]
          );

          // Save incorrectly rewritten file for debugging.
          //fs.writeFileSync("out.png", outData);

          return t.end();
        }
      }

      t.pass("completed");
      return t.end();
    });
  });
});

test("writes grayscale and RGB transparency values at the correct offsets", function (t) {
  for (const transColor of [[42], [17, 83, 201]]) {
    const colorType = transColor.length === 1 ? 0 : 2;
    const image = {
      width: 1,
      height: 1,
      data: Buffer.from(transColor),
      transColor,
    };
    const encoded = PNG.sync.write(image, {
      colorType,
      inputColorType: colorType,
    });
    const decoded = PNG.sync.read(encoded);
    t.deepEqual(decoded.transColor, transColor);
    t.equal(decoded.data[3], 0);
  }
  t.end();
});

test("keepIndexed leaves non-indexed images unchanged", function (t) {
  const data = Buffer.from([1, 2, 3, 255]);
  const encoded = PNG.sync.write({ width: 1, height: 1, data });
  t.deepEqual(PNG.sync.read(encoded, { keepIndexed: true }).data, data);
  t.end();
});

test("async keepIndexed preserves a palette with transparency and padded rows", function (t) {
  const palette = [
    [10, 20, 30, 0],
    [40, 50, 60, 255],
  ];
  const data = Buffer.from([1, 0, 1, 0, 1, 0]);
  const image = new PNG({
    width: 3,
    height: 2,
    colorType: 3,
    inputColorType: 3,
    bitDepth: 1,
  });
  image.palette = palette;
  image.data = data;
  image.on("error", t.fail.bind(t));
  const decoded = new PNG({ keepIndexed: true });
  decoded.on("error", t.fail.bind(t));
  decoded.on("parsed", function (pixels) {
    t.deepEqual(pixels, data);
    t.deepEqual(decoded.palette, palette);
    t.end();
  });
  image.pack().pipe(decoded);
});
