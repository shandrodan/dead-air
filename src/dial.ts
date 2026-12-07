/**
 * The dial: the pure core of Dead Air. No device calls, no audio, no timers — everything here is a function of numbers,
 * so it can be tested on its own.
 *
 * The front screen is 72 px wide and the scale has one needle position per pixel, so a wheel step is exactly one
 * position. Six stations sit on the scale about 12 positions apart (PROJECT.md "Stations").
 */

/** Positions on the scale: one per front pixel. */
export const SCALE_STEPS = 72;

/** Seconds of audio in one chunk: 172 half-buffers of 2048 samples at 44.1 kHz (PROJECT.md, spike 1). */
export const CHUNK_SECONDS = (172 * 2048) / 44100;

/** When every station's programme started, so a station is at the same place for everyone. Unix seconds. */
export const EPOCH_S = 1735689600; // 2025-01-01T00:00:00Z

export interface Station {
  /** Scale position of the station's peak, in 0..71. */
  readonly step: number;
  /** The dial frequency, as printed on the scale. */
  readonly freq: string;
  /** The name the front shows when the needle is on it. */
  readonly name: string;
  /** One line for the back's log card: year and artist, or what the station is. */
  readonly cue: string;
  /** The sound files under sounds/, or null while the station has no recording yet (it tunes to static). */
  readonly audio: string | null;
  /** Chunks in the station's programme: the length of its loop. */
  readonly chunks: number;
}

/** Six stations. Only two carry audio yet; the others tune to static until their recordings are in (PROJECT.md, open). */
export const STATIONS: readonly Station[] = [
  { step: 8, freq: "88.2", name: "HOT JAZZ", cue: "1923 - DANCE BAND", audio: null, chunks: 0 },
  { step: 20, freq: "92.6", name: "BACH", cue: "GOLDBERG VARIATIONS", audio: "bach", chunks: 2 },
  { step: 32, freq: "97.0", name: "SEA AREAS", cue: "SHIPPING FORECAST", audio: null, chunks: 0 },
  { step: 44, freq: "101.4", name: "NUMBERS", cue: "NUMBERS STATION", audio: null, chunks: 0 },
  { step: 56, freq: "104.8", name: "LOST DOG", cue: "A RADIO PLAY", audio: "lost-dog", chunks: 2 },
  { step: 68, freq: "107.9", name: "DEAD AIR", cue: "NOTHING ON AIR", audio: null, chunks: 0 },
];

/** The station at a position, if the needle is exactly on one. */
export function stationAt(step: number): Station | null {
  for (const s of STATIONS) if (s.step === step) return s;
  return null;
}

/** A position kept on the scale. */
export function clampStep(step: number): number {
  return Math.max(0, Math.min(SCALE_STEPS - 1, step));
}

/** One wheel step from `step`: the needle moves one position and never leaves the scale. */
export function turn(step: number, delta: number): number {
  return clampStep(step + delta);
}

/** The station the needle is closest to, and how many positions away it is. */
export function nearestStation(step: number): { station: Station; distance: number } {
  let best = STATIONS[0];
  let bestD = Infinity;
  for (const s of STATIONS) {
    const d = Math.abs(s.step - step);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return { station: best, distance: bestD };
}

/** The signal meter's 5 segments: full on a station, empty from 3 positions away. */
export function signalAt(step: number): number {
  const { distance } = nearestStation(step);
  return Math.max(0, 5 - distance);
}

/** What the needle is on: a clean station, the hiss at its edge, or plain static between stations. */
export type Zone = "clean" | "edge" | "static";

export function zoneAt(step: number): Zone {
  const { distance } = nearestStation(step);
  if (distance === 0) return "clean";
  if (distance <= 2) return "edge";
  return "static";
}

/** The sound file for a position, or null when it is static. Two, one and zero positions away differ (PROJECT.md). */
export function soundFor(step: number): string | null {
  const { station, distance } = nearestStation(step);
  if (!station.audio || distance > 2) return null;
  if (distance === 0) return null; // the clean programme, whose chunk follows the clock
  return `sounds/${station.audio}-edge${3 - distance}.snd`;
}

/**
 * Which chunk of a station is playing at `nowMs`, on the wall clock: tuning away and back lands where the broadcast
 * actually is, like real radio. `offsetChunks` lets a station start part-way into its programme.
 */
export function chunkAt(nowMs: number, station: Station, offsetChunks = 0): number {
  if (station.chunks <= 0) return 0;
  const elapsed = Math.floor(nowMs / 1000) - EPOCH_S;
  const index = Math.floor(elapsed / CHUNK_SECONDS) + offsetChunks;
  return ((index % station.chunks) + station.chunks) % station.chunks;
}

/** The chunk's file name, `sounds/bach-1.snd`. */
export function chunkFile(station: Station, index: number): string | null {
  return station.audio ? `sounds/${station.audio}-${index}.snd` : null;
}

/** Milliseconds until the current chunk ends, for the timer that chains the next one. */
export function msUntilChunkEnd(nowMs: number, offsetMs = 0): number {
  const into = (((nowMs + offsetMs) / 1000) % CHUNK_SECONDS + CHUNK_SECONDS) % CHUNK_SECONDS;
  return Math.round((CHUNK_SECONDS - into) * 1000);
}

/** The back screen's between-stations line: `NEAREST: 92.6 BACH`. */
export function nearestLabel(step: number): string {
  const { station } = nearestStation(step);
  return `NEAREST: ${station.freq} ${station.name}`;
}

/** The frequency under the needle, to one decimal place. */
export function frequencyAt(step: number): string {
  const lo = 87.5;
  const hi = 108;
  return (lo + ((hi - lo) * step) / (SCALE_STEPS - 1)).toFixed(1);
}
