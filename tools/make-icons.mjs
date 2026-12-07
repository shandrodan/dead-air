// Draws the two app icons: the front 8x8 colour icon and the back 11x11 grey one. A small radio: a cream
// dial with a lit scale and an orange needle over a bakelite case. Writes them with zlib, no dependencies.
//
//   node tools/make-icons.mjs           write src/appmeta/icon_front_8x8.png and icon_back_11x11.png
//   node tools/make-icons.mjs --check   only read the two files back and report size and colours
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const META = path.join(APP_DIR, "src", "appmeta");

// The front: lit from the top-right, three tones per material (BUSY_BAR_JS_APP_GUIDE.md 13.8).
const H = "#E0A75EFF"; // case, lit edge
const B = "#A9713AFF"; // case, bakelite
const D = "#6B4420FF"; // case, shadow
const C = "#FFEDC4FF"; // dial face, cream
const A = "#FFB000FF"; // scale ticks and glow, amber
const N = "#FF4A1CFF"; // needle, red against the cream
const _ = "#00000000"; // transparent

// 8x8, row by row. The dial window on top, the bakelite case below, one knob.
const FRONT = [
  [_, H, H, H, H, H, H, _],
  [D, C, C, C, N, C, C, H],
  [D, A, A, A, N, A, A, H],
  [D, C, C, C, N, C, C, H],
  [D, B, B, B, B, B, B, H],
  [D, B, B, B, B, B, B, H],
  [D, B, B, B, B, B, B, H],
  [_, D, D, D, D, D, D, _],
];

// 11x11, one grey: the same radio. A solid case with the dial window cut out, one needle hanging in it.
const G = "#888888FF";
const BACK = [
  [_, _, _, _, _, _, _, _, _, _, _],
  [_, G, G, G, G, G, G, G, G, G, _],
  [_, G, G, G, G, G, G, G, G, G, _],
  [_, G, _, _, _, G, _, _, _, G, _],
  [_, G, _, _, _, G, _, _, _, G, _],
  [_, G, _, _, _, G, _, _, _, G, _],
  [_, G, _, _, _, _, _, _, _, G, _],
  [_, G, G, G, G, G, G, G, G, G, _],
  [_, G, G, G, G, G, G, G, G, G, _],
  [_, G, G, G, G, G, G, G, G, G, _],
  [_, _, _, _, _, _, _, _, _, _, _],
];

function rgba(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), parseInt(hex.slice(7, 9), 16)];
}

/** Rows of #RRGGBBAA to a PNG: RGBA, 8 bits a channel, every px stored as it is (no filtering). */
function png(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  let at = 0;
  for (const row of rows) {
    raw[at++] = 0; // filter: none, so the bytes are the pixels
    for (const px of row) {
      const [r, g, b, a] = rgba(px);
      raw[at++] = r;
      raw[at++] = g;
      raw[at++] = b;
      raw[at++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0, 0);
    return Buffer.concat([len, body, crc]);
  };
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function write(name, rows) {
  const file = path.join(META, name);
  fs.writeFileSync(file, png(rows));
  console.log(`${name}: ${rows[0].length}x${rows.length}`);
}

function check(name, w, h) {
  const b = fs.readFileSync(path.join(META, name));
  let at = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  const idat = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at);
    const kind = b.toString("ascii", at + 4, at + 8);
    const data = b.subarray(at + 8, at + 8 + len);
    if (kind === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8];
      type = data[9];
    }
    if (kind === "IDAT") idat.push(data);
    at += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const colours = new Set();
  let bad = "";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * (width * 4 + 1) + 1 + x * 4;
      const a = raw[p + 3];
      if (a !== 0 && a !== 255) bad = bad || `pixel ${x},${y} is ${a}/255 opaque`;
      if (a === 0) colours.add("transparent");
      else colours.add("#" + [raw[p], raw[p + 1], raw[p + 2]].map((v) => v.toString(16).padStart(2, "0")).join(""));
    }
  }
  const ok = width === w && height === h && depth === 8 && type === 6 && !bad;
  console.log(`${name}: ${width}x${height}, ${depth} bits, rgba, ${colours.size} colours (${[...colours].join(" ")})${bad ? ", BAD: " + bad : ""}`);
  if (!ok) process.exitCode = 1;
}

if (process.argv.includes("--check")) {
  check("icon_front_8x8.png", 8, 8);
  check("icon_back_11x11.png", 11, 11);
} else {
  write("icon_front_8x8.png", FRONT);
  write("icon_back_11x11.png", BACK);
}
