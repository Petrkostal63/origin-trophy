# Origin Trophy — glass and metal visual direction

Founder-requested P0.9 slice, 29 September 2026. Product semantics remain in
MASTER_PLAN. The founder explicitly retained current prices and asked to make
founding entry prominent; the supplied Genesis 100 / $19–$99 copy is inspiration,
not a replacement pricing or badge rule.

## Visual system

Obsidian (#0a0a0c), a raised dark surface (#121216), high-contrast off-white text,
quiet blue-grey secondary text, and warm metal (#d2b976). Gold marks primary
calls to action, first place and founding decoration. Silver and bronze identify
second and third place. System sans typography, generous spacing, thin edges and
restrained glass surfaces replace the earlier predominantly serif presentation.

The homepage reads in this order: position/entry hero, existing Founding Ten
offer with its full price/disclosure text, actual sponsored board, world/country
exploration, the real three-step Business flow, a functional mobile board
preview, and the explicitly future Games chapter. Profile and account/form
surfaces use the same materials. The world map is ambience, not live activity;
counts and country links come only from the public board. Unavailable data never
becomes a zero-participant claim. There is no guaranteed slot or position.

## Interaction and performance

- The cinematic arrival is a 6.4-second artistic sequence: a gold seed and
  expanding soft wave, Earth appearing, a held approximate population estimate,
  then an abstract descent to 1 and an invitation. Returning visits can see it
  and replay/skip it. The first-visit world choice follows it, without a duplicate
  countdown. Reduced motion shows the final invitation immediately. With
  JavaScript disabled the overlay is hidden and normal navigation stays usable.
- The opening 8.2 billion is the **2024 UN estimate**, not a live population
  counter or a count of members. Source: https://population.un.org/wpp/
  Intermediate numbers have no population/participation label. No launch date,
  reservation or guaranteed sponsored position is implied.
- The lazy Three.js Earth uses a locally served NASA Blue Marble satellite
  composite with natural land, ocean and cloud colours. No city/activity pins or
  live-weather claim. Rendering is capped
  at 30fps and 1.25 DPR, paused offscreen/while hidden, and manually pausable.
  Reduced motion or WebGL failure keeps a static NASA globe image. Texture
  loading/failure retains that fallback. The secondary trophy
  is an original generated concept render with mouse parallax, not an award
  promise. It remains visible without JavaScript and has no idle animation.
- Local plucked harmonics and quiet staggered reflections replace the old beeps.
  TOP 3 hover cycles four C-major harp notes; primary actions use an arpeggio.
  Audio defaults off and requires a gesture. The intro has its own optional
  sound button; page sound remains its existing local preference.
  Hidden/muted/unmounted players stop scheduled voices immediately, so old
  echoes cannot resume after unmuting. A shared 180ms cooldown bounds bursts.
- Public join links name their purpose (e.g. Czech "Jak se zapojit"), with header
  sign-in/account creation and motion/audio controls translated into 20 locales.
  Auth form copy itself remains the separate existing English flow.
- Real public company cards retain actual rank/support and the commercial
  disclosure. Self-contained SVG stays available; 3840 × 2016 PNG is generated
  locally on demand, with busy/error/retry states. No third-party share SDK or
  automatic social post is introduced.

## Deliberate boundaries

No prices, payments, eligibility, rank/tie-break calculations, account permissions,
provider transport or persisted company data change. The founding seal on the
homepage is campaign decoration, not an awarded participant badge. Actual badge
issuance remains P0.5. No fictitious deadline, activity feed, celebrity, occupied
slot or map pin. There is no speculative constellation rank UI in this slice;
the accessible table preserves a clearly readable paid ordering.

P0.9 remains open: this visual slice does not certify the full launch flow or
complete every public/legal/help surface. Real phone Safari/Android GPU/audio
checks and independent diff review remain necessary before deployment. The
existing account flow copy is still English as documented by that subsystem.

## Artwork provenance

Original trophy concept: built-in imagegen tool, converted to a 133 kB
transparent WebP at 800 × 1200: public/brand/trophy-origin-v2.webp.
Prompt: docs/TROPHY_RENDER_PROMPT.txt. Decorative exploration, not the final
physical Games award. The OT logo is retained; refinements need a separate
visual proposal.

## September 30 refinement

One cinematic focal point; quiet surrounding surfaces. A small Earth/Moon/Mars
illustration below the world map uses translated humour (future worlds are
“in our dreams”), not a feature roadmap, launch date, rank universe or button.
Only Earth is photographic; Moon and Mars are decorative CSS illustrations.
The supplied brief is art direction, not a change to founding prices/eligibility.
Live movement, social proof and activity remain deferred until backed by real data.
NASA imagery provenance and reuse guidance: public/brand/ATTRIBUTION.md.

## The real sky (30 September, founder direction)

The founder asked for a real universe drawn from data: where the Sun and the
Moon actually are right now, Mars visible but farther away because it is, and
detail, because detail sells. That is what the homepage sky now is.

**What is real, for the visitor's current moment** (`lib/sky/ephemeris.ts`):
the Sun lights the Earth from its true direction, so the day side is the day
side and city lights (NASA Black Marble) are on exactly where it is night; the
Moon is in its true direction and its phase appears by itself, because the same
Sun lights it; Mars is in its true direction; the 8,404 naked-eye stars are the
Yale catalogue, coloured by their real temperature; the Milky Way is a real map
placed in Galactic coordinates. Accuracy is about half a degree, verified
against solstices, the April 2024 solar and November 2022 lunar eclipses, real
lunar phases and three oppositions of Mars.

**What is chosen:** the viewpoint, and distances. The camera frames the Moon
beside the Earth and turns towards the terminator - the line between day and
night - because that line is the present tense: where the Sun is rising and
setting now. The page therefore looks different every day, because the sky
does. On a tall screen the view is rolled so the Moon stands above the Earth.
Directions and sizes are true; distances are compressed (the Moon would be
sixty Earth radii away, Mars an invisible point).

**Real details kept deliberately quiet:** Rayleigh-blue atmosphere on the lit
limb, a gold blaze only when looking towards the Sun, oxygen airglow as a thin
green line on the night limb, sun glint on open water, twilight warmth along the
terminator, earthshine on the Moon's dark side.

**Performance:** one scene for the whole page (the arrival and the hero used to
run two). Every texture decodes off the main thread; the Earth appears in 2K
at once and sharpens to 4K. Measured on the founder's integrated AMD GPU at
1905 × 766: median 0.9 ms a frame, 95th percentile 3.5 ms, against a 16.7 ms
budget. The 8K texture was measured too and rejected: it froze the main thread
for over a second.

**Preview only:** `?skytime=<ISO date>` shows the sky of another moment, and
`?skydebug` exposes measurement hooks. Nothing public links to either.

**Removed:** the trophy render in the hero, at the founder's request. Its image
and prompt remain in `public/brand/` and `docs/` as design material.

Sources, licences and hashes: `public/sky/ATTRIBUTION.md`.

## The origin and the phone (30 September, founder review)

**The origin.** Origin Trophy is named for a beginning, so the arrival now
opens at the beginning of everything, in the same 6.4 seconds it already had:
a single gold point (0-0.55 s); a flash, a shock wave and streaks of light;
matter bursting outward and swirling into a spiral galaxy (to 2.3 s); a dive
into the galaxy's heart (2.4-3.4 s), out of which the real sky and the real
Earth appear while the count falls from eight billion to one. **It is an
artistic metaphor and never presented as anything else**: it is not the real
universe, not live data and not a simulation. Everything from the dive onwards
is the real sky of this moment. Guardrails kept: one spectacle, about three
seconds; gold and white only; no post-processing chain (additive sprites and
one full-screen pass of analytic light); particle motion computed entirely on
the GPU; a third of the particles on a phone. Measured on the founder's
integrated AMD GPU at 1920 x 911: median 0.1-0.6 ms a frame through the whole
opening, 95th percentile at most 5.9 ms (the dive). With reduced motion there
is no opening at all. The clock waits (at most 1.5 s) until the sky can draw,
so a slow first load never starts the story halfway through its bang; where
WebGL is missing, the earlier gold seed in CSS is the whole opening.

**The phone.** The header's links no longer scroll sideways with the gold
entry cut off at the edge: the links spread across one row and the entry sits
beside the language. In the arrival the Earth stands in the middle of a tall
screen with the Moon above it - the camera is where it was, only its aim moved,
so every direction and the light are unchanged. The pause control is a small
round icon; behind a phone's full-width hero text the sky holds still.

**Taking hold of the sky.** A drag turns the view round the Earth, coasts, and
after five idle seconds eases back. The camera flies round the planet; the
planet never spins faster than the real one, so the night side a drag brings
round is tonight's, lights and all.

## The mark (30 September)

The OT monogram is replaced by the orbit mark: an O that is an orbit, a T
that is its axis, one point on the orbit - the planet the site opens on, and
the one place at the top. Chosen from four directions shown to the founder
(the design canvas "Origin Trophy – návrhy loga"), who left the choice to the
design, with one condition: nothing kitsch. So it is one quiet champagne gold
with only a gentle shift across it, thin exact lines, no glow and no bevel.
The back of the orbit passes behind the axis and the front before it, which
is the whole of its depth.

On 1 October the founder narrowed the choice to this mark or direction A
(Počátek: a ring with a point of light at its centre). Both are drawn at real
size on the canvas's "Finále" boards: browser tab, the phone's header, the
homepage, the home-screen icon and print. The recommendation was the orbit
mark: it carries both letters, the O as the orbit and the T as its axis, where
a ring round a point is an old, common sign that at 16 px reads as a radio
button. A's point of light is not lost: it is where the opening's Big Bang
starts. The founder then checked the mark and approved it the same day ("Za mě
kontrola loga v pořádku").

- `public/brand/ot-mark.svg`: transparent, for the header.
- `public/brand/ot-icon.svg`: on the night, heavier lines, within 40% of the
  centre for maskable crops; the source of every app icon
  (`npm run icons:generate`).
- `public/brand/ot-favicon.svg`: the browser tab's own drawing. A favicon is
  never masked, so the mark fills its tile, with heavier lines still: inside
  the app icon's safe circle it was a speck at 16 px. `public/favicon.ico`
  carries it at 16, 32 and 48 px for browsers without SVG icons.
- `public/sw.js` cache v4, so returning visitors get the new icons at once.
