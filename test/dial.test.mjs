// The pure core: src/dial.ts. Everything here is arithmetic, so it runs on Node with no device and no audio.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(APP_DIR, "src/dial.ts"), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const exported = {};
new Function("exports", js)(exported);
const dial = exported;

const BACH = dial.STATIONS.find((s) => s.name === "BACH");
const JAZZ = dial.STATIONS.find((s) => s.name === "HOT JAZZ");

test("the scale has one position per pixel and six stations on it, in order and in band", () => {
  assert.equal(dial.SCALE_STEPS, 72);
  assert.equal(dial.STATIONS.length, 6);
  let last = -1;
  for (const s of dial.STATIONS) {
    assert.ok(s.step > last, `${s.name} is after the one before it`);
    assert.ok(s.step >= 0 && s.step < dial.SCALE_STEPS, `${s.name} is on the scale`);
    last = s.step;
  }
  const lo = Number(dial.STATIONS[0].freq);
  const hi = Number(dial.STATIONS[5].freq);
  assert.ok(lo > 87.5 && hi <= 108, `${lo}-${hi} MHz is the FM band`);
});

test("a wheel step moves the needle exactly one position and never off the scale", () => {
  assert.equal(dial.turn(10, 1), 11);
  assert.equal(dial.turn(10, -1), 9);
  assert.equal(dial.turn(0, -1), 0, "the left end stops");
  assert.equal(dial.turn(dial.SCALE_STEPS - 1, 1), dial.SCALE_STEPS - 1, "the right end stops");
});

test("the signal fills on a station and empties three positions away", () => {
  assert.equal(dial.signalAt(BACH.step), 5);
  assert.equal(dial.signalAt(BACH.step + 1), 4);
  assert.equal(dial.signalAt(BACH.step + 2), 3);
  assert.equal(dial.signalAt(BACH.step + 3), 2);
  assert.equal(dial.signalAt(BACH.step + 5), 0);
  for (let s = 0; s < dial.SCALE_STEPS; s++) {
    const v = dial.signalAt(s);
    assert.ok(v >= 0 && v <= 5, `signal at ${s} is in range`);
  }
});

test("the zone is clean on a station, edge within two, static beyond", () => {
  assert.equal(dial.zoneAt(BACH.step), "clean");
  assert.equal(dial.zoneAt(BACH.step + 1), "edge");
  assert.equal(dial.zoneAt(BACH.step - 2), "edge");
  assert.equal(dial.zoneAt(BACH.step + 3), "static");
});

test("the nearest station is the closest, and the label names it", () => {
  const near = dial.nearestStation(BACH.step + 2);
  assert.equal(near.station.name, "BACH");
  assert.equal(near.distance, 2);
  // Between two stations the nearest flips once, where the distances cross, and never back.
  const a = dial.nearestStation(JAZZ.step + 4);
  const b = dial.nearestStation(JAZZ.step + 8);
  assert.equal(a.station.name, "HOT JAZZ");
  assert.equal(b.station.name, "BACH");
  for (let s = JAZZ.step; s <= BACH.step; s++) {
    const near = dial.nearestStation(s);
    assert.ok(near.distance <= (BACH.step - JAZZ.step) / 2, `position ${s} is never far from a station`);
  }
  assert.equal(dial.nearestLabel(BACH.step + 1), "NEAREST: 92.6 BACH");
});

test("a station's chunk follows the wall clock, and loops round its programme", () => {
  const start = dial.EPOCH_S * 1000;
  assert.equal(dial.chunkAt(start, BACH), 0);
  assert.equal(dial.chunkAt(start + dial.CHUNK_SECONDS * 1500, BACH), 1, "half-way into the second chunk");
  assert.equal(dial.chunkAt(start + dial.CHUNK_SECONDS * 2000 + 500, BACH), 0, "two chunks loops back to the first");
  assert.equal(dial.chunkAt(start - dial.CHUNK_SECONDS * 500, BACH), BACH.chunks - 1, "before the epoch wraps too");
  const tenMin = dial.chunkAt(start + 10 * 60 * 1000, BACH);
  assert.equal(tenMin, Math.floor((10 * 60) / dial.CHUNK_SECONDS) % BACH.chunks, "tuning back ten minutes later lands further in");
});

test("the sound for a position is static, an edge loop two and one away, and the clean chunk on the station", () => {
  assert.equal(dial.soundFor(BACH.step), null, "on the station the clock chunk plays, not a fixed file");
  assert.equal(dial.soundFor(BACH.step + 1), "sounds/bach-edge2.snd");
  assert.equal(dial.soundFor(BACH.step + 2), "sounds/bach-edge1.snd");
  assert.equal(dial.soundFor(BACH.step + 3), null, "three away is plain static");
  assert.equal(dial.soundFor(JAZZ.step), null, "a station with no recording yet is static");
  assert.equal(dial.chunkFile(BACH, 1), "sounds/bach-1.snd");
  assert.equal(dial.chunkFile(JAZZ, 0), null);
});

test("every sound file the dial names is in src/sounds, at the chunk size the spike measured", () => {
  const dir = path.join(APP_DIR, "src/sounds");
  const files = new Set(fs.readdirSync(dir));
  assert.ok(files.has("static-0.snd"), "static is always there");
  for (const s of dial.STATIONS) {
    if (!s.audio) continue;
    for (let k = 0; k < s.chunks; k++) {
      const name = `${s.audio}-${k}.snd`;
      assert.ok(files.has(name), `${name} exists`);
      // 172 half-buffers of 2048 samples, 16-bit mono (PROJECT.md, spike 1)
      assert.equal(fs.statSync(path.join(dir, name)).size, 704512, `${name} is one chunk`);
    }
    for (const edge of ["edge1", "edge2"]) assert.ok(files.has(`${s.audio}-${edge}.snd`), `${s.audio}-${edge}.snd exists`);
  }
});
