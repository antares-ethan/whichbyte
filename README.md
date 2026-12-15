# WhichByte

**Which bytes store a PNG’s width?** Two squares give two answers. Test a rectangle to see which one holds up.

[Live demo](https://antares-ethan.github.io/whichbyte/) · [Use your files](https://antares-ethan.github.io/whichbyte/#files) · [Mystery file](https://antares-ethan.github.io/whichbyte/#puzzle=428) · [Offline ZIP](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/whichbyte-0.1.zip) · [简体中文](README.zh-CN.md)

WhichByte finds numeric fields in your data files by example. Give it two or more files with known values, check the matching readers on a fresh file, then copy a small Python or JavaScript function. Everything runs locally. No install, API keys, model, analytics or uploads.

[![A comparison of two square PNGs, followed by a rectangle that rejects the second offset](assets/whichbyte.gif)](https://antares-ethan.github.io/whichbyte/)

## Try it in a terminal

From this directory with Node.js 22.15+ or 24, run

```sh
node whichbyte.cjs --type u32be docs/samples/coast.png 96 docs/samples/alpine.png 192 --test docs/samples/desert.png 513
```

| Offset | 96 × 96 | 192 × 192 | 513 × 173 test | Verdict |
| --- | ---: | ---: | --- | --- |
| `0x10` (16) | 96 | 192 | `00 00 02 01` → 513 | Matches width |
| `0x14` (20) | 96 | 192 | `00 00 00 AD` → 173 | Reads height |

The [PNG specification](https://www.w3.org/TR/png-3/#11IHDR) defines the two fields in the IHDR chunk. The demo assumes only their unsigned 32-bit big-endian representation. It searches for offsets. **Remove `--type u32be`** to see other explanations. Even the misaligned little-endian read at byte 19 fits both squares, then predicts 1 for the rectangle.

Omit the last `513` to predict before checking. The CLI writes JSON with the common range, clipping flags, total matches and individual readings. `range` counts bytes from zero. `total` always counts training matches. `test.status` on each listed candidate can be `prediction`, `match`, `rejected`, `short` or `nonfinite`. Completed searches exit 0 even with no hits or rejected predictions. Invalid input exits 2 with JSON on stderr. Run `node whichbyte.cjs --help` for type codes. CLI arguments and output can appear in your shell history or logs.

## Try your own files

1. Double-click `docs/index.html`, or extract the [offline ZIP](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/whichbyte-0.1.zip) and open `index.html`. Check its [SHA-256](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/SHA256SUMS.txt) if desired. The static site also works under a project subpath. `node scripts/preview.cjs` prints a loopback URL for just the demo.
2. Choose **Use my files**. Drop 2–12 data files with a common layout. Enter a known number per file, including at least two distinct values. For PNGs, **Fill values from PNG widths** checks the signature, IHDR length, type, checksum and width. This optional label shortcut does no full image validation. You can download [coast](docs/samples/coast.png), [alpine](docs/samples/alpine.png) and [desert](docs/samples/desert.png) to practice.
3. Set aside a different file as the test. Choose **Find readers**, inspect the alternatives, enter the real value and check them. The test file never enters the fit. Vary related fields independently. For example, try a value above 65535 to challenge two-byte results.
4. **Export reader** copies or downloads a function for the selected offset and type. Call `read_field(data)` on Python bytes or `readField(bytes)` on a JavaScript Uint8Array, starting at byte zero of the original file. The functions check bounds and finite values. Rejected and unreadable selections cannot be exported. **Clear all** removes the working set from the app.

**Try a SQLite blind test.** Extract the [independent examples](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/WhichByte-blind-tests.zip). The three empty databases were generated for this experiment. No personal data is needed. Leave **All types** selected and **Start byte** at `0`. Label `red.sqlite` with `-17` and `blue.sqlite` with `1000003`. Choose `green.sqlite` as the test file and click **Find readers** before entering its value.

<details>
<summary>Reveal the prediction and check it with SQLite</summary>

The `i32be` reader at byte 60 (`0x3C`) predicts `20261216`. This is SQLite’s [user version number](https://www.sqlite.org/fileformat2.html#user_version_number). To verify it from the extracted folder, run `sqlite3 -readonly green.sqlite 'PRAGMA user_version;'`.

</details>

For another experiment, [puzzle 428](https://antares-ethan.github.io/whichbyte/#puzzle=428) plants altitude and a decoy at two positions in synthetic logs. The generator uses unsigned 16-bit little-endian values. **New puzzle** changes the seed. The shared fragment contains only an integer from 0 through 999999999. It reproduces the same logs and starts unsolved.

## What counts as evidence

[One engine](docs/engine.js) tries each offset, including unaligned starts, in the common portion of the examples. It compares every label and keeps ties in offset order. A single survivor can still be a coincidence.

- Types include signed and unsigned 8/16/32-bit integers and IEEE 754 binary32/64, with both byte orders for multi-byte fields. Labels use decimal syntax, optional sign and exponent, up to 64 characters. They parse as finite binary64. Unsafe integers, blank inputs and nonzero underflow to zero are rejected. Integer readers require whole numbers in range. Float32 compares exactly with `Math.fround(label)`. Both zero signs compare equal. Each reader needs two distinct values after rounding.
- Each file contributes up to 65,536 bytes, starting at zero in the CLI. The browser lets you move the start up to 4294967295. Unequal lengths work up to the shortest window. All hits in that window are counted. Only the first 128 are listed and tested. Narrow the type or move the window if a result is missing.
- This tests fixed offsets in data you own. It cannot recover moving records, compressed fields, bit packs, scaled numbers, text encodings or a general file grammar. Inputs are read as bytes. The browser stores no files or labels persistently. It uses no external runtime resources. Opening GitHub is optional.
- [SaveDelta](https://github.com/KanadeK/savedelta) compares application snapshots and can locate an expected value change. [ImHex](https://imhex.werwolv.net/) provides a full hex editor for deeper inspection. WhichByte focuses on fitting many labeled examples, testing unseen data and exporting a tiny reader.

## Contribute

Use synthetic fixtures and include a wrong prediction alongside a successful one. Describe the layout, expected offsets and a way to reproduce the result in an [issue](https://github.com/antares-ethan/whichbyte/issues) or pull request. Keep the engine format-independent and the runtime dependency-free.

```sh
node --test test/*.test.cjs
node scripts/samples.cjs
python3 scripts/package.py
```

Tests execute the generated readers in both Node and Python 3. The sample generator draws original pixel art and rebuilds the PNGs plus their offline copies. Compression bytes may vary between zlib versions. The packaging script writes a deterministic archive from the current source files.

[MIT](LICENSE) · © 2026 Ethan Pu
