# Dead Air

A radio you tune by hand. The wheel sweeps a glowing needle across a pixel frequency scale. Between
stations there is static; near one, a signal meter climbs, the static thins and a broadcast comes
through: 1920s jazz, Bach, a sea-area forecast, a numbers station, a radio play from 1938. Every
sound ships inside the app, so it works offline.

Status: idea, nothing built. From the weak-category ideation of 2026-12-07 (Smart Home, Social and
Music had the fewest catalog apps: 13, 15 and 15, against 47 games).

Category: `music` (the category lists radio).

ID: `io.github.shandrodan.dead-air` (29 characters).

## Concept

- The whole app is one gesture: turn the wheel and find something. No menu, no list of stations.
- Stations keep broadcasting while you're away. Each one plays on the wall clock, so tuning back to
  the jazz station 10 minutes later lands 10 minutes further into the record, like real radio.
- Static is part of the instrument, not an error state. Detuning a little lets the station bleed
  through the hiss.

## The first 5 seconds (what a judge sees)

1. The scale fades in amber over 2 seconds, like valves warming up, and static starts.
2. The needle sits a few steps off the jazz station. The first turn of the wheel locks it, and a
   1920s record comes through.
3. The back screen shows the station's log card.

No setup, no network, nothing to read first.

## Why the desk beats the phone

A radio is a physical object with a knob. The wheel is a better tuning knob than any touchscreen,
and the bar is already on the desk, so it becomes the office radio without tying up anyone's phone.

## Catalog gap (evidence)

No catalog app matches radio, tuner or static (searched 2026-12-07 across 307 profiles and the PRs
up to #420). Nearest: `rnadyrshin.dialclock` (#214) draws a tuning scale as a clock face, with no
sound. Music apps are trainers, metronomes, a drum sequencer, a music box, karaoke and now-playing
screens.

## Stations (MVP)

The scale has 72 needle positions, one per front pixel, so every wheel step moves the needle 1 px.
Six stations, about 12 px apart.

| Freq | Station | Content | Source and licence |
| --- | --- | --- | --- |
| 88.2 | Hot Jazz | 1920s dance band and jazz 78s | Recordings published before 1926: public domain in the US and in the EU. Internet Archive, Great 78 Project; check each item |
| 92.6 | Bach | Goldberg Variations, a few movements | Kimiko Ishizaka's Open Goldberg Variations, CC0 |
| 97.0 | Sea Areas | A slow, calm shipping forecast for invented sea areas | Written and recorded for the app. Not the BBC's text or areas |
| 101.4 | Numbers | Tone, then a voice reading groups of numbers | Made for the app. The numbers decode to a hidden message (Easter egg, see below) |
| 104.8 | Lost Dog | A two-minute radio play: an appeal for a lost terrier, 1938 | Written and recorded for the app |
| 107.9 | Dead Air | Room tone and a ticking clock. Nothing else | Made for the app. The station the app is named after |

Easter egg: the numbers decode with a simple key printed on the Lost Dog station's log card. The
first person who does it finds a short message. Cheap to make, and it gives people a reason to come back.

## Screens

- **Front, scale:** rows 0-8 hold the scale: tick marks every 2 px, longer ones at each station,
  frequency labels in the `tiny` font. The needle is a 1 px vertical line in warm orange, full height.
  Stations glow as small dots that brighten as the needle gets close.
- **Front, bottom rows:** on a station, its name in the `small` font. Between stations, flickering
  noise pixels at low brightness, drawn as a pre-made `.anim`, not per frame from JS.
- **Front, signal:** a 5-segment meter at the far right fills as the needle nears a station.
- **Back, locked:** the station's log card: frequency large, name, one line on what's playing
  (`1925 · THE CALIFORNIA RAMBLERS`), a 5-dot signal meter, and the volume.
- **Back, between stations:** `SEARCHING` and the frequency, with the nearest station named faintly:
  `NEAREST: 92.6 BACH`.
- **First run:** the needle starts 2 steps below Hot Jazz, so the first turn finds music.

## Controls

| Control | Action |
| --- | --- |
| Wheel | Tune. One step = one needle position. |
| OK (short) | Toggle volume mode: the wheel changes volume until OK is pressed again or 5 s pass. The back shows a volume bar. |
| OK (long) | Jump to the next station (for people who just want music). |
| Start | Mute or unmute. The scale dims while muted. |
| Back | Quit. Stops audio first. |

## Settings

- `start_station`: enum of the six stations, default Hot Jazz.
- `remember_dial`: boolean, default on. Reopen where the needle was left.
- `easter_egg`: boolean, default on.

## Audio plan

- Format: `.snd`, raw 16-bit mono at 44.1 kHz, so 8 seconds = 705,600 bytes. The 100 MB archive
  limit holds about 19 minutes of audio in total. Budget:

  | Part | Length | Size |
  | --- | --- | --- |
  | Hot Jazz | 4 min | 21 MB |
  | Bach | 4 min | 21 MB |
  | Sea Areas | 2 min | 11 MB |
  | Numbers | 1 min loop | 5 MB |
  | Lost Dog | 2.5 min | 13 MB |
  | Dead Air | 30 s loop | 3 MB |
  | Static and the edge of each station | 1.5 min | 8 MB |
  | **Total** | | **about 82 MB** |

- Each station is cut into chunks (target 2 s, so tuning in feels immediate). Which chunk plays is
  `(now − epoch) mod station length`, so stations run on the wall clock.
- Mixing is done in advance, not on the bar. For each station there are three "edge" loops: mostly
  static with faint station, half and half, mostly station. A needle 2, 1 or 0 steps away plays
  edge loop 1, edge loop 2 or the clean station.
- The edge loops don't need to match what the station is playing at that moment. Real radio reception
  is messy, and nobody notices.
- A build script (`tools/`) converts the source WAVs to `.snd`, cuts the chunks, makes the edge mixes
  and writes a JSON index of chunk names and lengths.

## MVP scope

- Six stations, the scale, the signal meter, volume mode, the wall-clock broadcast, the remembered dial.
- The valve warm-up on launch.
- A README section listing every recording, its source and licence.

## Out of scope

- Live internet radio (the bar can't stream).
- Stations people add themselves.
- A day/night schedule per station (later: Bach only at night, the forecast on the hour).

## Spikes before building (in order)

1. **Gapless chunks.** Does a second `audio/play` cut in cleanly when the first ends, or is there a
   gap or a click? Read how `app.kungfu.endless` (#184) chains 60+ chunks, then test 2 s and 8 s chunks
   on the emulator and listen for the seam. If there is a gap, make chunks longer and accept that
   tuning reacts at the next seam.
2. **Interrupting.** How fast does a new `audio/play` replace the current one when the wheel turns?
   Tuning must feel immediate (under 150 ms).
3. **Other sample rates.** If `.snd` also accepts 22.05 kHz, the budget doubles. Check the firmware
   file-formats page. The jazz 78s won't sound any worse.
4. **Speaker.** Does static sound like static, or like a broken speaker? Listen on a real device
   before recording anything.
5. **Install size.** Does an 80 MB app install over Wi-Fi in reasonable time? If not, cut to 4 stations.

## Spike results (2026-12-08)

Measured on BUSY Bar Emulator 0.1.0-beta.8 (firmware 1.5.1) with a throwaway app, and checked against the
public firmware source (`busy-app/busybar-firmware`: `applications/services/audio/audio.c`, `audio_i.h`,
`targets/f21/furi_hal/furi_hal_sai.c`, `scripts/audio.py`). Nobody has listened to any of it yet, and
nothing was run on a device.

### Spike 1: gapless chunks

- The audio service has no queue, no loop, no seek and no "ended" event for apps. A new `audio/play` cuts
  the sound that is playing. So the app chains chunks with its own timer.
- Emulator, a wall-clock chain: eight 2 s files started 2000 ms apart within -2.1 to +1.9 ms; four 8 s
  files within -1.4 to +5.1 ms. The JS timer fired 0-1 ms late.
- Karate (#184) chains the same way: a timer in the app, one request in flight.
- From the firmware source: the speaker is fed in half-buffers of 2048 samples (46.44 ms). A file that is
  an exact number of half-buffers long ends on a boundary, and a new play sent in the last ~93 ms of it
  starts on that boundary with nothing lost. A play sent earlier cuts the tail (46 ms per half-buffer); a
  play sent later leaves a gap as long as the lateness. The seam costs one file open, a few ms of silence.

Decision: chunks are **172 half-buffers = 352,256 samples = 7.988 s** (704,512 bytes), and the next play
is sent about 46 ms before the end. This replaces the 2 s target: tuning does not wait for a seam (spike
2), so short chunks only add seams. Tuning into a station starts at the chunk boundary nearest the wall
clock, so the broadcast position is right to within 4 s.

### Spike 2: interrupting

- Emulator: a wheel press reaches the audio service in 1-5 ms (the emulator applies a request's effect at
  once), the app gets the answer after 28-29 ms (its model of device speed), and a sound from a cold
  amplifier starts after 108 ms. Twelve clicks 25 ms apart gave twelve starts.
- Firmware source: replacing a playing sound takes effect at the second half-buffer boundary, 46-93 ms
  after the request. A cold amplifier adds 100 ms; it stays warm for 3 s after the last sound.
- Estimate on a device: about 75-125 ms from wheel to new sound while something is playing. Under the
  150 ms target. **Unverified on a device.**

Decision: keep one sound playing at all times (static between stations), so the amplifier never cools
down; one audio request in flight, latest wins; no new request while the needle stays in the same zone.

### Spike 3: other sample rates

No. A `.snd` file is headerless raw 16-bit mono, and the speaker clock is fixed at 44,100 Hz in the
firmware. A 22.05 kHz file would play at double speed. The size budget does not double. (The public
file-formats page covers images and animations only.)

### Spike re-check (2026-12-08, build pass)

Re-measured on the same emulator (0.1.0-beta.8, firmware 1.5.1 / API 27.16.0) with a probe app before writing the
audio pipeline, so the numbers above are not just a claim from the earlier pass:

- **1. Gapless chunks.** Sixteen 2 s chunks chained from a JS `setInterval(2000)`: the audio requests landed at
  2000.0, 2000.0, -1.2, +0.5, … ms after the previous one (spread -1.2 to +1.1 ms), and the emulator opened each file
  at the expected moment. A wrong-length chunk shows up immediately: a 2 s file playing as 20 s logs `20.0 s`, which is
  how the 22.05 kHz case was caught. Confirms the chain-a-timer design; chunk length is set for the device seam, not
  the emulator's.
- **2. Interrupting.** Five presses in a row: wheel/press to `audio/play` sent in 0-1 ms, the emulator's `Audio:` line
  at +2-3 ms. Emulator-only (the device's 46-93 ms half-buffer swap is firmware source, not measurable here).
  Confirmed the app rule: one request in flight, latest wins, nothing sent while the needle stays in the same zone.
- **3. Other sample rates.** Re-confirmed, and worse than "no": a 2 s file written as 22.05 kHz (half the bytes) played
  as `1.0 s` at double speed, because `.snd` is headerless and the speaker clock is fixed. 44.1 kHz only, so the size
  budget stays as it was.

### Spikes 4 and 5

Speaker character and Wi-Fi install time need a real device. Both are open. The build keeps the six
stations and holds the audio well under the 100 MB unpacked limit.

## Technical notes

- No network at all. Nothing to fail on a judge's desk.
- Stop audio with `DELETE /api/audio/play` before quitting, and when a BUSY session takes the screen.
- Wheel events can come faster than audio requests. Coalesce: only the latest needle position is
  sent, one audio request in flight, the same pattern as redraws.
- The scale redraws only the needle and the station glows. The static is an `.anim`.
- The fonts are ASCII only: the decimal point in frequencies is fine; draw any icons as pixels.

## Build status

- **Built:** the 72-position dial (`src/dial.ts`, pure), the front scale with station marks, needle, name and a 5-bar signal ladder, and a back log card (tuned and `SEARCHING`). The valve warm-up (the frame arrives from the centre over 2 s) and the lock's 300 ms swell. The wheel tunes one position per step, Start mutes, a long OK jumps to the next station, Back stops audio and quits. Stations chain wall-clock chunks, edge loops near a station, static between. Both app icons (`src/appmeta/`, drawn by `tools/make-icons.mjs`).
- **Audio is placeholder only.** Two generated stations: `bach` (a synthesised tune) and `lost-dog` (one Kokoro voice, Apache-2.0, from `tools/voice/lost-dog.mp3`), plus static and a room tone, as `src/sounds/*.snd` (7.0 MB, 7.9877 s chunks). Built by `tools/build-placeholder-audio.mjs`; no real recordings, none downloaded. Hot Jazz, Sea Areas, Numbers and Dead Air tune to static.
- **Verified:** `npm run build` and `node --test` (8 tests, `test/dial.test.mjs`), and four mockbar front screenshots in `screenshots/` (`rest`, `tuned-bach`, `edge`, `between`). Not checked at scale on a device.
- **Not built:** volume mode, `start_station` / `remember_dial` / `easter_egg` settings, the `.anim` flicker for static, the numbers easter egg in the app, and the back screen's volume bar.
- **Needs the emulator or a device:** whether static reads as static or as a broken speaker (spike 4), the real wheel-to-sound latency while a chunk is playing (spike 2's 75-125 ms estimate), the seam between chained chunks by ear, and the Wi-Fi install time of a real ~44 MB build.

## Open questions

1. Who records Sea Areas, Numbers and Lost Dog? A friend's voice beats TTS. TTS is fine for Numbers.
2. 72 positions or a longer scale that scrolls under a fixed needle? 72 is simpler and reads better.
3. Name: "Dead Air", "Night Dial" or "Valve".
