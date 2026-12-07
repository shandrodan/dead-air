// Renders the three design directions for Dead Air's front and back, at preview scale, into
// prototype/directions/*.png, and writes prototype/directions.html from the same frames.
// Uses the mockbar rasterizer, so the text metrics are the ones the device fonts give.
//
//   node prototype/render-directions.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderDisplayToPng } from "../../../tools/mockbar/rasterizer.mjs";
import { decodePng } from "../../../tools/mockbar/png.mjs";
import { STATIONS, SCALE_STEPS, frequencyAt } from "../src/dial.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "directions");
fs.mkdirSync(OUT, { recursive: true });

// DESIGN.md Amber theme: dim light moves toward the dark end so it keeps its hue.
const P = {
  lo: "#100800FF",
  deep: "#3A2800FF",
  mid: "#7A5200FF",
  bloom: "#5A3C00FF",
  amber: "#FFB000FF",
  hot: "#FFC23AFF",
  pale: "#FFE2A0FF",
  spark: "#FFF6D6FF",
  white: "#FFFFFFFF",
  grey: "#888888FF",
};

const STATION = STATIONS[1]; // BACH, needle locked here for every direction
const AT = STATION.step;

const rect = (id, x, y, w, h, color) => ({
  id, type: "rectangle", x, y, width: w, height: h, fill: "solid", fill_colors: [color], border_width: 0,
});
const text = (id, str, font, color, x, y, extra = {}) => ({
  id, type: "text", text: str, font, color, x, y, ...extra,
});

/** Brightness of a station's mark for a needle `d` positions away: on it, near, or dark. */
function nearColor(d, on, close, far) {
  if (d === 0) return on;
  if (d <= 2) return close;
  if (d <= 6) return far;
  return null;
}

const distance = (step) => Math.abs(step - AT);

/* ---------- A: Bakelite Lounge ---------- */
// A 1930s domestic set: a printed scale band with tall station marks, the needle a lit brass slot.
function bakeliteFront() {
  const els = [];
  for (let x = 1; x < SCALE_STEPS - 1; x += 2) {
    if (distance(x) === 0 || STATIONS.some((s) => s.step === x)) continue;
    els.push(rect(`t${x}`, x, 5, 1, 1, P.deep));
  }
  for (const st of STATIONS) {
    const d = distance(st.step);
    els.push(rect(`sm${st.step}`, st.step, 3, 1, 3, d === 0 ? P.amber : d <= 2 ? P.mid : P.deep));
    els.push(rect(`st${st.step}`, st.step, 3, 1, 1, d === 0 ? P.hot : P.mid));
    const c = nearColor(d, P.pale, P.hot, P.mid);
    if (c) els.push(rect(`d${st.step}`, st.step, 2, 1, 1, c));
  }
  // The needle: a dark flank, a bloom, then the pale core, so it reads as a slot behind glass.
  els.push(rect("nb2", AT - 2, 2, 1, 2, P.deep));
  els.push(rect("nb3", AT + 2, 2, 1, 2, P.deep));
  els.push(rect("nb", AT - 1, 1, 1, 4, P.bloom));
  els.push(rect("nb1", AT + 1, 1, 1, 4, P.bloom));
  els.push(rect("needle", AT, 0, 1, 6, P.spark));
  els.push(text("name", STATION.name, "bold", P.pale, 2, 6));
  // The signal: five bars rising out of the row, filled as the needle nears a station.
  const sig = Math.max(0, 5 - distance(STATION.step));
  for (let i = 0; i < 5; i++) {
    const h = i + 2;
    els.push(rect(`sb${i}`, 62 + i * 2, 15 - h, 1, h, i < sig ? (i >= 3 ? P.pale : P.hot) : P.deep));
  }
  return els;
}

function bakeliteBack() {
  return [
    text("h", "DEAD AIR", "small", "#888888FF", 8, 6),
    text("s", "ON AIR", "small", "#666666FF", 148, 6, { align: "top_right" }),
    rect("d", 8, 16, 140, 1, "#222222FF"),
    rect("panel", 6, 22, 138, 32, "#111111FF"),
    rect("shadow", 6, 53, 138, 1, "#222222FF"),
    text("fsh", `${STATION.freq}`, "large", "#222222FF", 13, 28),
    text("f", `${STATION.freq}`, "large", "#FFFFFFFF", 12, 27),
    text("nsh", STATION.name, "large", "#222222FF", 49, 25),
    text("n", STATION.name, "large", "#FFFFFFFF", 48, 24),
    text("cue", STATION.cue, "small", "#888888FF", 12, 42),
    ...backSignal(120, 42),
    text("foot", "TURN: TUNE   START: MUTE", "small", "#666666FF", 8, 64),
  ];
}

/** Five signal dots for the back screen: lit grey steps, no colour there. */
function backSignal(x, y) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    out.push(rect(`bs${i}`, x + i * 5, y, 3, 3, i === 4 ? "#FFFFFFFF" : "#AAAAAAFF"));
  }
  return out;
}

/* ---------- B: Ship's Radio Room ---------- */
// A marine receiver in a steel rack: the scale sits in a shadowed slot, the needle is a lit blade,
// the meter is a ladder of rising bars on the right, the name is stamped under a hard shadow.
function shipsFront() {
  const els = [];
  // The slot is cut into the plate: dark inside edges top and bottom, no filled band (Rule 1).
  for (let x = 0; x < SCALE_STEPS; x += 1) {
    if (x % 2 === 0) els.push(rect(`top${x}`, x, 0, 1, 1, P.lo));
    if (x % 2 === 0) els.push(rect(`bot${x}`, x, 7, 1, 1, P.lo));
  }
  els.push(rect("postL", 0, 0, 1, 8, P.mid));
  els.push(rect("postR", 71, 0, 1, 8, P.mid));
  for (let x = 2; x < SCALE_STEPS - 2; x += 2) {
    if (distance(x) === 0 || STATIONS.some((s) => s.step === x)) continue;
    els.push(rect(`t${x}`, x, 5, 1, 1, P.deep));
  }
  for (const st of STATIONS) {
    const d = distance(st.step);
    // A tall stamped mark, bright when the needle can hear it.
    els.push(rect(`sm${st.step}`, st.step, 2, 1, 4, d === 0 ? P.hot : d <= 2 ? P.amber : P.mid));
    if (d <= 4) els.push(rect(`sd${st.step}`, st.step, 1, 1, 1, d <= 2 ? P.pale : P.hot));
  }
  // The blade: two dim flanks, a pale core, and a white-hot tip.
  els.push(rect("bl", AT - 2, 2, 1, 4, P.deep));
  els.push(rect("br", AT + 2, 2, 1, 4, P.deep));
  els.push(rect("f1", AT - 1, 1, 1, 6, P.bloom));
  els.push(rect("f2", AT + 1, 1, 1, 6, P.bloom));
  els.push(rect("blade", AT, 0, 1, 8, P.spark));
  els.push(rect("tipTop", AT, 0, 1, 1, P.white));
  // The ladder meter: bars rising out of the scale line on the right.
  for (let i = 0; i < 5; i++) {
    const h = i + 1;
    els.push(rect(`lb${i}`, 66 + i, 16 - h, 1, h, i >= 3 ? P.pale : P.amber));
  }
  els.push(text("sh", STATION.name, "bold", P.deep, 3, 8));
  els.push(text("name", STATION.name, "bold", P.pale, 2, 7));
  return els;
}

function shipsBack() {
  return [
    text("h", "RECD", "small", "#888888FF", 8, 6),
    text("s", "TUNED", "small", "#666666FF", 148, 6, { align: "top_right" }),
    rect("d", 8, 16, 140, 1, "#222222FF"),
    rect("p", 8, 22, 136, 34, "#111111FF"),
    rect("ph", 8, 22, 136, 1, "#333333FF"),
    text("f", `${STATION.freq}`, "bold", "#FFFFFFFF", 12, 26),
    text("u", "MHz", "small", "#888888FF", 44, 30),
    text("n", STATION.name, "large", "#FFFFFFFF", 66, 24),
    text("cue", STATION.cue, "small", "#777777FF", 12, 44),
    ...backSignal(112, 44),
    text("foot", "TURN: TUNE   OK: VOLUME", "small", "#666666FF", 8, 64),
  ];
}

/* ---------- C: Nixie Lab Receiver ---------- */
// A bench instrument: the frequency is a Nixie-style seven-segment readout in amber behind a glass
// hatch, the needle is a lit cursor under a graticule line, the meter is a pair of glowing rails.
/* ---------- C: Nixie Lab Receiver ---------- */
// A bench instrument: a graticule hairline with the cursor running it, the name set large on a floor of
// light, the frequency a dim tube readout at the right. The quietest of the three at rest.
function nixieFront() {
  const els = [];
  // Top strip: the graticule across the face, station strokes standing on a hairline, the cursor running it.
  for (let x = 1; x < 60; x += 3) {
    if (STATIONS.some((s) => s.step === x)) continue;
    els.push(rect(`g${x}`, x, 1, 1, 1, P.deep));
  }
  els.push(rect("line", 0, 4, 60, 1, P.deep));
  for (const st of STATIONS) {
    if (st.step >= 60) continue;
    const d = distance(st.step);
    els.push(rect(`sm${st.step}`, st.step, 0, 1, 4, d === 0 ? P.amber : d <= 2 ? P.mid : P.deep));
  }
  els.push(rect("cursorGlow", AT, 0, 1, 5, P.bloom));
  els.push(rect("cursor", AT, 0, 1, 5, P.spark));
  // The meter, at the right end of the strip: five bars rising out of the same hairline.
  for (let i = 0; i < 5; i++) {
    const h = i + 1;
    els.push(rect(`mb${i}`, 63 + i, 5 - h, 1, h, i >= 3 ? P.pale : P.hot));
  }
  // Below: the name, the biggest thing on the screen, on a floor of light.
  els.push(text("name", STATION.name, "large", P.pale, 2, 4));
  els.push(text("f", `${STATION.freq}`, "small", P.mid, 69, 6, { align: "top_right" }));
  return els;
}

function nixieBack() {
  return [
    text("h", "LAB RECEIVER", "small", "#888888FF", 8, 6),
    text("s", "LOCK", "small", "#666666FF", 148, 6, { align: "top_right" }),
    rect("d", 8, 16, 140, 1, "#222222FF"),
    rect("win", 8, 20, 74, 22, "#111111FF"),
    text("f", `${STATION.freq}`, "large", "#FFFFFFFF", 12, 24),
    text("n", STATION.name, "large", "#FFFFFFFF", 46, 24),
    rect("sep", 88, 22, 1, 28, "#222222FF"),
    text("cs", "SIGNAL", "small", "#666666FF", 96, 22),
    ...backSignal(96, 32),
    text("cue", STATION.cue, "small", "#888888FF", 8, 48),
    text("foot", "TURN: TUNE   START: MUTE", "small", "#666666FF", 8, 64),
  ];
}

/* ---------- Render ---------- */
const DIRECTIONS = [
  {
    key: "bakelite",
    name: "Bakelite Lounge",
    idea: "A 1930s domestic set: a printed scale band, station marks lit like pilot lamps, the needle a brass slot behind glass.",
    front: bakeliteFront,
    back: bakeliteBack,
  },
  {
    key: "ships",
    name: "Ship's Radio Room",
    idea: "A steel marine receiver: the scale is a slot cut into the plate, the needle a lit blade, a rising bar ladder for the meter.",
    front: shipsFront,
    back: shipsBack,
  },
  {
    key: "nixie",
    name: "Nixie Lab Receiver",
    idea: "A bench instrument: the frequency is a seven-segment tube readout, the needle a cursor running under a graticule hairline.",
    front: nixieFront,
    back: nixieBack,
  },
];

const litCount = (png) => {
  const { width, height, data } = decodePng(new Uint8Array(png));
  let lit = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 0) lit++;
  return { lit, total: width * height };
};

for (const dir of DIRECTIONS) {
  fs.writeFileSync(path.join(OUT, `${dir.key}-front.png`), renderDisplayToPng("front", dir.front(), { scale: 10 }));
  fs.writeFileSync(path.join(OUT, `${dir.key}-back.png`), renderDisplayToPng("back", dir.back(), { scale: 4 }));
  const { lit, total } = litCount(renderDisplayToPng("front", dir.front(), { scale: 1 }));
  console.log(`${dir.key}: front lit ${lit}/${total} (${((100 * lit) / total).toFixed(1)}%)`);
}
