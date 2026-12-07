# Dead Air: polish notes

## Step 1: three directions (2026-12-08)

Drawn in `prototype/render-directions.mjs` → `prototype/directions.html` and
`prototype/directions/<key>-{front,back}.png`. Front at 10×, back at 4×, both through the mockbar
rasterizer so the font metrics and the lit count are the device's. Needle locked on 92.6 BACH.

| Direction | Idea | Front lit |
| --- | --- | --- |
| Bakelite Lounge | 1930s domestic set: printed scale band, pilot-lamp station marks, the needle a brass slot in a bloom, a rising bar meter | 178 px (15.5%) |
| Ship's Radio Room | Steel marine receiver: the scale a slot cut in a dark plate, the needle a lit blade with a white-hot tip, a ladder meter | 307 px (26.6%) |
| Nixie Lab Receiver | Bench instrument: a graticule hairline, a running spark cursor, the name large on a floor of light, a dim tube frequency readout | 274 px (23.8%) |

The direction pick is the orchestrator's, not mine.

### Fixes made while drawing

| Frame | Before | After | Why |
| --- | --- | --- | --- |
| All fronts | Flat white ticks, needle and label | Amber ramp (`#3A2800` dark, `#FFB000` mark, `#FFC23A` hot, `#FFE2A0` pale) with the needle `#FFF6D6` | DESIGN.md rule 1: light falls off; white on black is not light in a room |
| All fronts | Selected station's mark the same as its neighbours | The tuned station's mark takes `#FFC23A`, its dot `#FFE2A0`, neighbours fade by distance | The station you are on has to read as elected |
| Bakelite front | Name at y 8 clipped by the meter row | Name at y 6 in `bold`, meter moved to the right end of the same band | Nothing clipped (PROTOTYPE.md checklist) |
| Ship's front | A filled `#100800` band across the whole scale (105% lit) | Only the plate's dark inside edges, an unfilled slot | Rule 1: no background fills at rest |
| Ship's front | Frequency label collided with the meter | Frequency dropped from the front, moved to the back log card | Two text elements at most; the name is the primary value |
| Nixie front | Seven-segment digits built from 1 px rectangles: unreadable at 5 rows | The device `large` font for the name, `small` amber for the frequency, seven-segment block dropped | PROTOTYPE.md rule 2: the primary value must be legible at a glance |
| All backs | Flat list of text | Inset `#111111` panel with a dark drop shadow row, 1 px panel top edge, grey status top right | The brief's back screen: log card with an inset panel and drop shadows |

### The pick: Bakelite Lounge front, Ship's Radio Room back

Implemented in `src/main.ts` (2026-12-08). The audio pipeline and `src/dial.ts` are untouched.

| Frame | Before | After | Why |
| --- | --- | --- | --- |
| `front / resting` (on a station) | Flat white ticks, white needle, white name, a lone white block on the right | Amber ramp: `#3A2800` ticks, `#7A5200` near stations, `#FFB000` the station you can hear, `#FFC23A` hot, `#FFE2A0` cream letters; needle a `#FFF6D6` core with a `#5A3C00` bloom and dark flanks | DESIGN.md rule 1: light falls off, and white on black is not light in a room |
| `front / resting` | Station marks the same as every tick | The tuned station's mark is `#FFC23A` with a `#FFE2A0` dot; its neighbours fade through `#7A5200` to `#3A2800` over four positions | The station you are on has to read as elected, not as one of 36 ticks |
| `front / resting` | Signal meter a single white block that did not say what it was | Five bars rising to the right, filled as the needle nears a station, `#FFE2A0` for the top two, empty bars at `#1E1400` | The bars read as a meter; the empty slots are the case, not a grey track |
| `front / resting` | Name in `bold` at 11 rows | Name in `large` (13 rows) when it fits 56 px, else `bold`; exact per-name widths decide | The name is the primary value; it must be the largest element, and nothing clips |
| `front / resting` | Name flat on black | A `#2A1C00` shadow layer one px down and right of the cream letters | Ships' inner bevel: the darker edge gives the letters volume, kept dim so it never fights the text |
| `front / between` | `08 2` — the decimal lost, the leading 8 read as a 0 | `88.2` in `large` (the same face as the name) in `#7A5200`; the real point is part of the string, and its baseline comes with the face | The reviewer's note: the frequency has to read as 88.2 at a glance |
| `front / between` | Nothing in the lower rows | Ten dim noise pixels, `#3A2800` and `#1E1400`, re-seeded every 420 ms | Static as ambient life: few pixels, dim, slow, never a flash (brief, the owner's ambient-motion ask) |
| `front / between` (muted) | Nothing dimmed | The frequency at `#3A2800` and the name at `#7A5200` | Muting is visible without clearing the screen |
| `front / warm-up` (0–2 s) | The frame snapped on | Rows light from the centre out over 2 s, ease-out; the scale, then the stations, then the needle at 35% of the reveal, then the name at 75% | The brief's first moment: valves warming, amber arriving rather than appearing |
| `front / lock` (0–300 ms) | No press response on a turn | The needle's flanks and tip go `#7A5200` then hot, its core goes white, and a 3 px hot bar crowns it at the peak; the name arrives through the ramp, `#7A5200` → `#FFC23A` → `#FFE2A0` at 80 and 180 ms | The lock is the press moment; 300 ms, ease-out, three visible steps for the name, and no animation on every click |
| `back / tuned` | A list of flat text on black | An inset `#111111` panel with a `#333333` lit top edge and a `#222222` shadow under it, the frequency and name each on a one-px `#333333` shadow, five dots | The brief's back: a log card with an inset panel and drop shadows, 16 greys only |
| `back / searching` | Same panel as tuned | `SEARCHING`, the frequency, and `NEAREST 92.6 BACH` | Rule 4: every state designed |

Lit on the resting front: **175 px / 1152 (15.2%)**, under the 345 px limit. The audio pipeline
(chunk chain, one request in flight, edge loops) is unchanged; only the draw scheduling and the
element lifecycle (clearing the ids that disappear, so the name and the frequency can swap) changed.

Screenshots in `screenshots/polish/`:

| File | What it shows |
| --- | --- |
| `00-before-rest@8x.png` | The builder's first-run frame before the polish: flat white |
| `00-before-between@8x.png` | The builder's between-stations frame before: `08 2` |
| `01-rest@8x.png` | First run now, needle between stations: frequency, ticks, meter, static |
| `02-locked@8x.png` | Locked on HOT JAZZ: the cream name, the shadow, the meter full |
| `03-warmup-400ms@8x.png` | 400 ms into the valve warm-up: the frame arriving from the centre |
| `05-lock-80ms@8x.png` | 80 ms into the lock: the needle's bloom swollen, the name in |
| `06-back@4x.png` | Back at rest (between stations) |
| `07-back-locked@4x.png` | Back on HOT JAZZ: the log card |

