#!/usr/bin/env node
// Placeholder audio only: no downloads, no real recordings. PROJECT.md says the real stations come later; this builds
// two so the app can be tried: a synthesised tune, and one macOS `say` voice. Everything is raw 16-bit mono 44.1 kHz
// (spike 3: no other rate plays correctly) and cut into chunks of 172 half-buffers, 7.9877 s (spike 1).
//
//   node tools/build-placeholder-audio.mjs

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/sounds");
const TMP = path.join(ROOT, "tools/.cache-audio");
const RATE = 44100;
const CHUNK = 172 * 2048;

const clamp = (v) => (v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v));

function bytes(pcm) {
  const b = Buffer.alloc(pcm.length * 2);
  for (let i = 0; i < pcm.length; i++) b.writeInt16LE(pcm[i], i * 2);
  return b;
}

/** A slow two-part invention-ish loop: a bass line and a tune above it, in equal temperament. */
function tune(seconds) {
  const n = Math.round(seconds * RATE);
  const out = new Int16Array(n);
  const note = (hz) => hz;
  const bass = [110, 110, 146.83, 146.83, 164.81, 164.81, 110, 110];
  const top = [440, 493.88, 523.25, 493.88, 440, 392, 440, 523.25];
  const barLen = 2.0;
  const bars = Math.ceil(seconds / barLen);
  for (let bar = 0; bar < bars; bar++) {
    const b0 = Math.round(bar * barLen * RATE);
    const bLen = Math.round(barLen * RATE);
    for (let i = 0; i < bLen && b0 + i < n; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 1.6);
      // The bass: two notes a bar, a soft triangle.
      const bf = note(bass[bar % bass.length]);
      const bt = t % 1.0;
      const benv = Math.min(1, bt / 0.01) * Math.exp(-bt * 1.2);
      const bassv = (Math.abs(((bf * bt) % 1) * 4 - 2) - 1) * 7000 * benv;
      // The tune: the bar's note, with a fifth above, a plucked envelope.
      const tf = note(top[bar % top.length]);
      const tunev =
        (Math.sin(2 * Math.PI * tf * t) * 0.6 + Math.sin(2 * Math.PI * tf * 2 * t) * 0.15) * 6000 * env;
      out[b0 + i] = clamp(out[b0 + i] + bassv + tunev);
    }
  }
  return out;
}

/** Band-limited noise: the between-stations hiss. */
function hiss(seconds, seed) {
  const n = Math.round(seconds * RATE);
  const out = new Int16Array(n);
  let s = seed >>> 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const white = (s / 4294967296) * 2 - 1;
    lp = lp * 0.55 + white * 0.45;
    const breathe = 0.75 + 0.2 * Math.sin((2 * Math.PI * i) / (RATE * 3.1));
    out[i] = clamp(lp * 15000 * breathe);
  }
  return out;
}

/** Room tone with a tick each second. */
function room(seconds) {
  const n = Math.round(seconds * RATE);
  const out = new Int16Array(n);
  let s = 7;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const white = (s / 4294967296) * 2 - 1;
    lp = lp * 0.995 + white * 0.005;
    out[i] = clamp(lp * 12000);
  }
  const tickLen = Math.round(0.05 * RATE);
  for (let sec = 0; sec * RATE + tickLen < n; sec++) {
    for (let i = 0; i < tickLen; i++) {
      const d = Math.exp((-i / tickLen) * 9);
      const at = sec * RATE + i;
      out[at] = clamp(out[at] + Math.sin((2 * Math.PI * 1800 * i) / RATE) * 5000 * d);
    }
  }
  return out;
}

/** One spoken placeholder: macOS `say`, so no real recording is used or needed. */
function voice(text, seconds, voiceName = "Daniel") {
  fs.mkdirSync(TMP, { recursive: true });
  const aiff = path.join(TMP, "say.aiff");
  const raw = path.join(TMP, "say.s16");
  execFileSync("say", ["-v", voiceName, "-r", "140", "-o", aiff, text]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", aiff, "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-acodec", "pcm_s16le", raw]);
  const buf = fs.readFileSync(raw);
  const said = new Int16Array(buf.length / 2);
  for (let i = 0; i < said.length; i++) said[i] = buf.readInt16LE(i * 2);
  const n = Math.round(seconds * RATE);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = said.length > 0 ? said[i % said.length] : 0;
  return out;
}

/** Cut a programme into CHUNK-long files; the loop from last chunk back to first is crossfaded. */
function writeChunks(name, pcm, chunks) {
  const total = chunks * CHUNK;
  const loop = new Int16Array(total);
  for (let i = 0; i < total; i++) loop[i] = pcm[i % pcm.length];
  const fade = Math.round(0.05 * RATE);
  for (let i = 0; i < fade; i++) {
    const a = total - fade + i;
    const w = i / fade;
    loop[a] = clamp(loop[a] * (1 - w) + pcm[i] * w);
  }
  for (let k = 0; k < chunks; k++) {
    const slice = loop.subarray(k * CHUNK, (k + 1) * CHUNK);
    fs.writeFileSync(path.join(OUT, `${name}-${k}.snd`), bytes(slice));
    // The two edges: the same audio, further into static, so near-tuning sounds like near-tuning.
    if (k === 0) {
      const noise = hiss(CHUNK / RATE, 4242 + name.length);
      for (const [suffix, gain] of [
        ["edge1", 0.22],
        ["edge2", 0.5],
      ]) {
        const mix = new Int16Array(CHUNK);
        for (let i = 0; i < CHUNK; i++) mix[i] = clamp(slice[i] * gain + noise[i] * (1 - gain) * 1.4);
        fs.writeFileSync(path.join(OUT, `${name}-${suffix}.snd`), bytes(mix));
      }
    }
  }
}

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".snd")) fs.rmSync(path.join(OUT, f));

fs.writeFileSync(path.join(OUT, "static-0.snd"), bytes(hiss(CHUNK / RATE, 99)));
writeChunks("bach", tune(CHUNK / RATE * 2), 2);
writeChunks("lost-dog", voice("This is the Regional Service. Mrs Pell has lost a small terrier called Nell. If you see her, telephone the station.", CHUNK / RATE * 2), 2);
fs.writeFileSync(path.join(OUT, "dead-air-0.snd"), bytes(room(CHUNK / RATE)));

const files = fs.readdirSync(OUT).filter((f) => f.endsWith(".snd"));
const size = files.reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`${files.length} placeholder files, ${(size / 1e6).toFixed(1)} MB`);
console.log(`${(CHUNK / RATE).toFixed(4)} s chunks, ${CHUNK * 2} bytes each`);
