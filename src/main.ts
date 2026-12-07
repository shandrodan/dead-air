import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import {
  STATIONS,
  SCALE_STEPS,
  chunkAt,
  chunkFile,
  nearestStation,
  signalAt,
  soundFor,
  stationAt,
  turn,
  zoneAt,
} from "./dial";

const APP = manifest.id;

/** The Amp. Bakelite Lounge: every light is a ramp, never one hex (DESIGN.md rule 1). */
const LO = "#1E1400FF"; // barely lit, the far end of the ramp
const DEEP = "#3A2800FF"; // ticks at rest
const MID = "#7A5200FF"; // a station you can hear, dimmed
const BLOOM = "#5A3C00FF"; // the needle's halo
const AMBER = "#FFB000FF"; // a station mark being heard
const HOT = "#FFC23AFF"; // the station you are on
const PALE = "#FFE2A0FF"; // the cream letters, and the needle's core
const SPARK = "#FFF6D6FF"; // the needle's tip
const WHITE = "#FFFFFFFF";
const GREY = "#888888FF";
const CLEAR = "#00000000";

/** Inset the shadows on the name and the panel: the darker edge, the lit edge (brief, bevels). */
const SHADE = "#2A1C00FF";

const CENTRE = (SCALE_STEPS - 1) / 2;

type Element = Parameters<typeof device.DisplayDraw>[0]["elements"] extends (infer E)[] | undefined ? E : never;

const rect = (id: string, x: number, y: number, w: number, h: number, color: string): Element =>
  ({ type: "rectangle", id, x, y, width: w, height: h, fill: "solid", fill_colors: [color], border_width: 0 }) as Element;

const text = (id: string, str: string, font: string, color: string, x: number, y: number, align = "top_left"): Element =>
  ({ type: "text", id, text: str, font, color, x, y, align }) as Element;

/** How lit a thing is on the way in from the centre: 0 dark, 1 out of the warm-up. */
function lit(level: number, cols: number[], reveal: number): number {
  if (reveal >= 1) return level;
  const reach = Math.abs(Math.min(...cols) - CENTRE) / 36;
  if (reach > reveal) return 0;
  // Behind the warm front it is already at full; the first columns it reaches are still dim.
  return reveal - reach < 0.12 ? Math.max(0, level - 1) : level;
}

/** The ramp at one of four levels, so a dim light keeps its hue (DESIGN.md rule 1). */
function ramp(level: number, on: string, near = MID, far = DEEP): string {
  return level >= 3 ? on : level === 2 ? near : level === 1 ? far : CLEAR;
}

/** Exact widths of the six station names, in device pixels, so the fit is decided before the draw. */
const WIDTH: Record<string, { large: number; bold: number; small: number }> = {
  "HOT JAZZ": { large: 59, bold: 53, small: 33 },
  BACH: { large: 30, bold: 28, small: 20 },
  "SEA AREAS": { large: 65, bold: 59, small: 42 },
  NUMBERS: { large: 54, bold: 52, small: 36 },
  "LOST DOG": { large: 60, bold: 53, small: 35 },
  "DEAD AIR": { large: 56, bold: 51, small: 34 },
};

/** The biggest face the name fits in before the meter (x 58): the name is the primary value. */
function nameFont(str: string): string {
  const w = WIDTH[str];
  if (!w) return "small";
  return w.large <= 56 ? "large" : w.bold <= 56 ? "bold" : "small";
}

function stationMark(st: (typeof STATIONS)[number], step: number, reveal: number): Element[] {
  const d = Math.abs(st.step - step);
  const level = lit(d === 0 ? 3 : d <= 2 ? 2 : 1, [st.step], reveal);
  const out: Element[] = [
    // A taller mark than any tick, two rows of hood so it reads as a lamp and not a tick.
    rect(`s${st.step}`, st.step, 3, 1, 3, ramp(level, AMBER, MID, DEEP)),
    rect(`sh${st.step}`, st.step, 3, 1, 1, ramp(level, d === 0 ? HOT : MID, MID, DEEP)),
    rect(`dot${st.step}`, st.step, 1, 1, 1, d <= 4 && reveal >= 1 ? (d === 0 ? PALE : HOT) : CLEAR),
  ];
  return out;
}

/** The needle: a dark flank, a bloom, the pale core, and a hot tip. `swell` widens the bloom for the lock. */
function needle(step: number, swell: number): Element[] {
  const out: Element[] = [
    rect("nfl", step - 2, 2, 1, 2, BLOOM),
    rect("nfr", step + 2, 2, 1, 2, BLOOM),
    rect("nb1", step - 1, 1, 1, 4, swell > 0 ? MID : BLOOM),
    rect("nb2", step + 1, 1, 1, 4, swell > 0 ? MID : BLOOM),
    rect("needle", step, 0, 1, 6, swell > 0.5 ? WHITE : SPARK),
  ];
  if (swell > 0) out.push(rect("nsw", step - 1, 0, 3, 1, swell > 0.5 ? HOT : MID));
  return out;
}

/** The signal meter: five bars rising out of the bottom, filled as the needle nears a station. */
function meter(signal: number, tuned: boolean): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < 5; i++) {
    const h = i + 2;
    const color = i < signal ? (i >= 3 ? PALE : tuned ? HOT : AMBER) : LO;
    out.push(rect(`m${i}`, 61 + i * 2, 15 - h, 1, h, color));
  }
  return out;
}

/** Between stations: a few dim noise pixels, moved on a slow timer. Ambient, never a flash. */
function noise(seed: number): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < 10; i++) {
    const n = (seed * 37 + i * 61) % 1000;
    // Only in the empty stretch between the frequency and the meter, so it never punches holes in the digits.
    const x = 34 + (n % 26);
    const y = 11 + (Math.floor(n / 7) % 4);
    out.push(rect(`z${i}`, x, y, 1, 1, n % 3 === 0 ? DEEP : LO));
  }
  return out;
}

/** The front: the Bakelite scale, the brass needle, the name or the frequency, the meter. */
function frame(step: number, muted: boolean, reveal: number, swell: number, seed: number, age: number): Element[] {
  const on = stationAt(step);
  const nodes: Element[] = [];

  // The scale: a tick every 4 positions in a dim amber, with the stations standing taller on it.
  // Every 4, not 2: the bar holds 100 elements per app, and front and back share them.
  for (let x = 1; x < SCALE_STEPS - 1; x += 4) {
    if (STATIONS.some((s) => s.step === x)) continue;
    nodes.push(rect(`t${x}`, x, 5, 1, 1, lit(1, [x], reveal) >= 1 ? DEEP : CLEAR));
  }
  for (const st of STATIONS) nodes.push(...stationMark(st, step, reveal));
  if (reveal >= 0.35) nodes.push(...needle(step, swell));

  // The name when the needle is on a station; the frequency in its place when it is between them.
  if (on && reveal >= 0.75) {
    const font = nameFont(on.name);
    // The name eases in through the ramp during the lock: dim, then hot, then cream. It arrives.
    const cream = muted ? MID : age > 180 ? PALE : age > 80 ? HOT : MID;
    nodes.push(text("nsh", on.name, font, SHADE, 3, 6 + (font === "large" ? 1 : 0)));
    nodes.push(text("name", on.name, font, cream, 2, 5 + (font === "large" ? 1 : 0)));
  } else if (!on && reveal >= 0.75) {
    // Between stations the frequency takes the name's place, dimmer, in the same face as the name.
    nodes.push(text("freq", `${nearestStation(step).station.freq}`, "large", muted ? DEEP : MID, 2, 5));
  }
  nodes.push(...meter(signalAt(step), Boolean(on)));
  if (!on && reveal >= 1) nodes.push(...noise(seed));
  return nodes;
}

/** The back: the Ships log card. An inset panel, the frequency in MHz, the name, the cue, five dots. */
function backFrame(step: number, muted: boolean): Element[] {
  const on = stationAt(step);
  const near = nearestStation(step);
  const nodes: Element[] = [
    text("bh", "RECEIVER", "small", GREY, 8, 6),
    text("bs", on ? (muted ? "MUTED" : "TUNED") : "SEARCHING", "small", "#666666FF", 149, 6, "top_right"),
    rect("bd", 8, 16, 140, 1, "#222222FF"),
  ];
  if (on) {
    nodes.push(
      // The panel: an inset plate with a lit top edge and a shadow under it (brief: inset and drop shadows).
      rect("pp", 6, 22, 138, 32, "#111111FF"),
      rect("pe", 6, 22, 138, 1, "#333333FF"),
      rect("ps", 6, 53, 138, 1, "#222222FF"),
    );
    nodes.push(
      text("fsh", `${on.freq}`, "bold", "#333333FF", 14, 28),
      text("fsh2", "MHz", "small", "#333333FF", 47, 33),
      text("f", `${on.freq}`, "bold", WHITE, 13, 27),
      text("u", "MHz", "small", GREY, 46, 32),
      text("nsh", on.name, "bold", "#333333FF", 60, 26),
      text("n", on.name, "bold", WHITE, 59, 25),
      text("cue", on.cue, "small", GREY, 13, 44),
    );
    for (let i = 0; i < 5; i++) nodes.push(rect(`bd${i}`, 116 + i * 5, 44, 3, 3, i === 4 ? WHITE : "#AAAAAAFF"));
    nodes.push(text("bfoot", "TURN: TUNE   OK: VOLUME", "small", "#666666FF", 8, 64));
  } else {
    nodes.push(
      text("bse", "SEARCHING", "bold", WHITE, 8, 22),
      text("bf", `${near.station.freq}`, "bold", WHITE, 8, 38),
      text("bnear", `NEAREST ${near.station.freq} ${near.station.name}`, "small", GREY, 8, 52),
      text("bfoot", "TURN THE WHEEL", "small", "#666666FF", 8, 64),
    );
  }
  return nodes;
}

const LOCK_MS = 300; // the bloom swells and the name eases in: the press moment
const REVEAL_MS = 2000; // the valve warm-up, from the centre out
const NOISE_MS = 420; // the static's own slow tick

/** The lock's swell: 0 at the turn, 1 at its peak, then a settle. Ease out, so it reads as a bloom. */
function swellAt(ms: number): number {
  if (ms <= 0 || ms >= LOCK_MS) return 0;
  const u = ms / LOCK_MS;
  return Math.sin(Math.PI * Math.min(1, u * 1.35));
}

/** The warm-up: an ease-out from the centre, so the scale arrives rather than snapping on. */
function revealAt(ms: number): number {
  if (ms >= REVEAL_MS) return 1;
  const u = ms / REVEAL_MS;
  return 1 - (1 - u) * (1 - u);
}

/** Draws only when the picture would differ: the warm-up, a lock's swell, and the static's slow tick. */
let drawnIds: string[] = [];

async function push(elements: Element[]): Promise<void> {
  const ids = elements.map((e) => String(e.id));
  const gone = drawnIds.filter((id) => !ids.includes(id));
  drawnIds = ids;
  try {
    if (gone.length > 0) {
      // The device keeps an element until it is cleared: the name and the frequency swap places.
      await device.DisplayClear({ application_name: APP, element_ids: gone } as never);
    }
    await device.DisplayDraw({ application_name: APP, priority: 50, elements });
  } catch {
    // The bar holds at most 100 elements per app. If its list and ours drift apart, start the picture over.
    await device.DisplayClear({ application_name: APP } as never).catch(() => undefined);
    await device.DisplayDraw({ application_name: APP, priority: 50, elements });
  }
}

let muted = false;

/** The sound for a position: the station's clock chunk, its edge loop, or static. One request in flight. */
let audioBusy = false;
let audioWanted: string | null = null;
let lastSound = "";

function playNow(step: number): void {
  if (muted) return;
  const on = stationAt(step);
  const path =
    zoneAt(step) === "clean" && on
      ? chunkFile(on, chunkAt(Date.now(), on)) ?? "sounds/static-0.snd"
      : soundFor(step) ?? "sounds/static-0.snd";
  if (path === lastSound) return;
  lastSound = path;
  audioWanted = path;
  if (audioBusy) return;
  void pumpAudio();
}

async function pumpAudio(): Promise<void> {
  audioBusy = true;
  try {
    while (audioWanted) {
      const next = audioWanted;
      audioWanted = null;
      await device.AudioPlay({ application_name: APP, path: next });
    }
  } catch (err) {
    console.error(`${APP}: audio: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    audioBusy = false;
  }
}

function main(): void {
  const report = (err: unknown) => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);
  let step = 6; // two positions below Hot Jazz: the first turn finds a station (PROJECT.md "First run")
  let chain: ReturnType<typeof setInterval> | null = null;
  const start = Date.now();
  let turnAt = -LOCK_MS; // nothing to lock onto yet
  let seed = 1;
  let noiseAt = 0;
  let lastKey = "";

  /** Draws only when the picture would differ: the warm-up, a lock's swell, and the static's slow tick. */
  // One draw request in flight at a time: the bar answers slower than the tick, and stacked requests fill the heap.
  let drawing = false;
  let again = false;
  async function draw(): Promise<void> {
    if (drawing) {
      again = true;
      return;
    }
    drawing = true;
    try {
      do {
        again = false;
        await drawOnce();
      } while (again);
    } finally {
      drawing = false;
    }
  }

  async function drawOnce(): Promise<void> {
    const t = Date.now() - start;
    const reveal = revealAt(t);
    const swell = swellAt(Date.now() - turnAt);
    const on = stationAt(step);
    const key = `${step}|${muted}|${reveal.toFixed(2)}|${swell.toFixed(2)}|${on ? "" : seed}`;
    if (key === lastKey) return;
    lastKey = key;

    try {
      const elements = [
        ...frame(step, muted, reveal, swell, seed, Date.now() - turnAt),
        // Back ids get their own prefix: front and back share one id space, and "nsh" is on both.
        ...backFrame(step, muted).map((e) => ({ ...e, id: `B_${String(e.id)}`, display: "back" as const })),
      ] as Element[];
      await push(elements);
    } catch (err) {
      report(err);
    }
  }

  void draw();
  playNow(step);

  // The warm-up and the lock: 40 ms is smooth enough for a 2 s fade and a 300 ms bloom.
  const tick = setInterval(() => {
    if (Date.now() - start < REVEAL_MS || Date.now() - turnAt < LOCK_MS) {
      void draw();
      return;
    }
    // Between stations a dim noise pixel moves every 420 ms: ambient, never a flash.
    if (!stationAt(step) && Date.now() - noiseAt > NOISE_MS) {
      noiseAt = Date.now();
      seed = (seed * 31 + 7) % 9973;
      void draw();
    }
  }, 100);

  // The station's chunks run on the wall clock; the timer only asks for the next one a little before the end.
  chain = setInterval(() => {
    if (muted) return;
    const on = stationAt(step);
    if (on && on.audio && zoneAt(step) === "clean") {
      const file = chunkFile(on, chunkAt(Date.now(), on));
      if (file) {
        lastSound = file;
        audioWanted = file;
        if (!audioBusy) void pumpAudio();
      }
    }
  }, Math.round(((172 * 2048) / 44100) * 1000));

  const unbind = listen("input", (event) => {
    if (event.key === "encoder") {
      const before = step;
      step = turn(step, event.delta);
      if (step !== before) {
        turnAt = Date.now(); // the lock's bloom starts from the station that just arrived
        void draw();
        playNow(step);
      }
      return;
    }
    if (event.key === "start" && event.action === "short") {
      muted = !muted;
      void draw();
      if (muted) {
        void device.AudioStop().catch(report);
      } else {
        lastSound = "";
        playNow(step);
      }
      return;
    }
    if (event.key === "ok" && event.action === "long") {
      // The next station along: for people who just want music.
      const next = STATIONS.find((s) => s.step > step) ?? STATIONS[0];
      step = next.step;
      turnAt = Date.now();
      void draw();
      playNow(step);
      return;
    }
    if (event.key === "back" && event.action === "short") {
      if (chain) clearInterval(chain);
      clearInterval(tick);
      void device.AudioStop().catch(report);
      setTimeout(unbind, 0);
    }
  });
}

main();

