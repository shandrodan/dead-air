// Screenshots of the four states that matter: at rest with the needle on a station (first-run), tuned on Bach,
// the hiss at Bach's edge, and between stations. Front PNGs at scale 8, plus the 72x16 originals for the catalog.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createBar } from "../../../tools/mockbar/index.mjs";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(APP_DIR, "screenshots");
fs.mkdirSync(OUT, { recursive: true });

// Built with --bundle (npm run build): mockbar runs one script in a vm, so the bundle must have no imports.
const bar = createBar({ appDir: APP_DIR, build: false });
await bar.start();
await bar.flush();

const save = (name) => {
  bar.screenshot("front", path.join(OUT, `${name}@8x.png`), { scale: 8 });
  bar.screenshot("front", path.join(OUT, `${name}.png`), { scale: 1 });
  console.log(name, "audio:", bar.audio[bar.audio.length - 1]?.path ?? "none");
};

// Start is at step 6, two below Hot Jazz (step 8).
save("rest");

// Turn onto Bach: 14 steps right lands on 20.
for (let i = 0; i < 14; i++) await bar.up();
await bar.flush();
save("tuned-bach");

// One step off: the edge loop.
await bar.down();
await bar.flush();
save("edge");

// Into the gap between Bach (20) and Sea Areas (32).
for (let i = 0; i < 6; i++) await bar.down();
await bar.flush();
save("between");

await bar.press("back");
await bar.flush();
console.log("alive after Back:", JSON.stringify(bar.alive()));
