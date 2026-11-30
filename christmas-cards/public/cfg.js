// Every number and timing for the card, one block per owning component (DESIGN-v3 §3).
// One block per owner: edit only your block, re-read first, targeted replace only.
// A train anywhere in here is {m, N:[…], dirs:[deg…], drive:"<name>"}.

// --- A (gear) ---
// tooth: tooth thickness at the pitch line as a share of circular pitch (rest is backlash).
// Skeleton web: rim and hub widths and spoke width are fractions of the pitch radius, with px minimums;
// spokesBy picks the spoke count from the tooth count ([max N, spokes]); holes narrower than holeMin are skipped.
export const gear = { tooth: .46, pressureDeg: 20, rimFrac: .12, rimMin: 2.5, hubFrac: .26, hubMin: 4,
                      spokeFrac: .07, spokeMin: 1.6, spokesBy: [[20, 3], [40, 4], [80, 5], [1e9, 6]], holeMin: 4,
// finish (S): walls: clones under each gear, offset per step (px, down-right on screen); engraveMin: tip radius (px, scale 1)
// for engraving; sun: [train, gear] refs that get fixed sunlight, per width (cap maxMasks masks on screen; 2 used).
// Corrections (2026-11-26): instead of flat gears -> extruded rim + fixed sunlight + engraved, no patina (owner 17:37).
                      finish: { walls: { n: 4, dx: .7, dy: 1 }, engraveMin: 14, sun: { wide: [[3, 0]], narrow: [[4, 1]] }, maxMasks: 3 } };
// --- B (core) ---
// ease: time constant τ (s) of the eased scroll every part reads; settle: the last gap (px) under which it lands exactly;
// dtMax: longest frame step (s), so a stalled tab doesn't leap; debugR: ?debug point radius (px).
// play: one page's print timer (D7, B4r §2). T: s for p 0 → cycle.phases.turn[0] (the timer's end, read from C, not repeated here);
// tapSlop: px a tap may move;
// lift: p turn[0] → 1 follows the scroll: 0 with the page centre at from·vh, 1 at to·vh; tau: catch-up ease (s);
// snap: |shown − target| under which the catch-up ends and the lift follows the scroll exactly; .007, not B4r's .002, so a full
// gap (0 → 1) ends within 5τ (e^−5 ≈ .0067, while .002 takes 6.2τ): the last step is under 1° of the turn.
// restore: s after the first loop frame in which a scroll with no user input before it resets the eased scroll (a late scroll restore).
// exit: s after T in which the machines rise and fade on the job's own time (mph.drop 0 → 1); the page lifts only after.
//   PT1 (design/PT.md §2, owner 00:34): instead of a play of T with the machines' exit on the scroll lift -> T + exit on
//   the job's time. exit: deferred: tunable.
// Correction (TL5, design/TIMELINE.md §4): instead of `at` (the scroll threshold) and `lead` (the previous page's centre)
//   -> the Director's triggers start a page (`trigger` below); a page is a Machine whose
//   progress p runs the whole job, 0 → 1 over T + exit s.
// topBand: px along the window's top that L's stage tags sit under (G4's engine unit sits under the gantry runway instead).
//   instead of core.tray (retired with the tray, B4r) -> topBand alone; the tray's other numbers are gone (owner 17:39: no tray).
export const core = { ease: .12, settle: .5, dtMax: .1, debugR: 3,
                      play: { T: 6.6, exit: 1, tapSlop: 8, restore: .5, lift: { from: .85, to: .6, tau: .35, snap: .007 } },
                      topBand: 24 };
// TimelineDirector triggers (TL4/TL5, design/TIMELINE.md §4.1a, §4.5). DEFAULTS, unconfirmed by the owner (TL3 dropped; tune on the real
// card with ?snap): enterFrac = enter band as a share of the usable half-height; breakAway = Release px (floor; the core raises it to the
// band); flipPx = px of scroll against the heading that flips REVERSING <-> PLAYING; restMs = rest by clock (ms); release = FINISHING speed
// (a multiple of 1x, floor 5, owner: "5x or more"); tol = px of slack in the containment test.
export const trigger = { enterFrac: .4, breakAway: 160, flipPx: 8, restMs: 150, release: 5 };
// --- C (cycle) ---
// Corrections (2026-11-26, C5): instead of a pinned, vh-tall sticky stage scrubbed by the scroll -> a stage that is the
//   sheet's own flow box (plus rigUp), with p handed in by B's timer and lift (D7); instead of the stack into the output
//   tray -> no stack, the page ends upright at REST. run, hold, stack, bed and originY are gone.
// perspective: px on .persp, origin at the page centre. flat: the flat page's tilt (deg) about its own bottom edge.
// rigUp: px the rig reaches above the stage (over the light-string slot above it); must be ≤ orn.lights.h (the slot).
// phases: each part's window of p. B's timer runs p 0 → turn[0]; the scroll's lift runs turn[0] → 1.
// fold [0, .55] (DESIGN-v4 §12.1, r4): every origami arm job ends before the timer stops.
// fadeIn: share of ph.feed to full opacity. reach: feed start, in stage widths (lateral) or half stage heights
// (vertical), at least H + feedClear px; a top feed is clamped so the sheet's start stays topPad px below the rig top.
// feeds: unit direction the sheet comes from. clear: kept for E's folderAvoid until the E4 amendment.
// bedRim: px of bed around the flat page. narrow: viewport px at or under which tokens.css/base.css go narrow
// (@media max-width: 420px); markInset: the stamp mark's centre from the page's bottom-right corner (base.css .mark), wide/narrow.
export const cycle = {
  perspective: 1100, flat: 68, rigUp: 56,
  phases: { feed: [0, .3], print: [.3, .62], stamp: [.62, .72], turn: [.72, 1], fold: [0, .55], drop: [.72, .9] },
  fadeIn: .25, reach: 1.05, feedClear: 8, topPad: 2,
  feeds: { bottom: [0, 1], top: [0, -1], left: [-1, 0], right: [1, 0], diag: [-.7071, .7071], "diag-r": [.7071, .7071] },
  clear: 64, bedRim: 10, narrow: 420, markInset: [12, 10],
  feedTrain: { m: 2.2, N: [20, 13], dirs: [-35], drive: "feed" }
};
// --- D (heads) ---
// machines: data-machine name -> default feed (`feeds` restricts it). contact: share of ph.print at which a strike
// head (crank, clamshell, emboss) meets the paper. gap: px a leaving head keeps above the page; slack: px a head may
// reach beyond the text box's projected x-span; narrow: hardware scale on narrow stages; die: die block depth (px).
// crank: crank radius R and rod length L (px); crankTrain turns the crank wheel (gear 0 = crank angle).
// clamshell: platen opening (deg), lever and flywheel sizes. emboss: toggle link length, knee swing (deg), handwheel.
// cylinder: flutes on the roller; cylTrain's gear 0 sits on the roller shaft (pitch radius = roller radius).
// musicbox: hammers, their lift (page px), drum pins per turn (one pitch per row), drum radius.
// geneva: slots n, centre distance d, pin radius, type wheel radius (px), strike lift (page px).
// drop: the extra rise (share of G.exitH, C5 §6) while ph.drop runs, the share of ph.drop to fade out, and edge: px above
// the rig top (Y 0) over which a leaving head fades to nothing (C5 §6, short flow stages).
// drop.rise (PT2): share of ph.drop over which the head rises from its withdraw height to Rclear (clear of the page at any
// turn), before it fades (rise < fade). deferred: tunable.
// withdraw: share of ph.stamp over which the head lifts clear, not the whole stamp (overall review r2 #1), so it is out of
// the mark's corner before F's arm leaves its park (orn.arm.wait ≥ this; checks/ornament.check.mjs 9). .25, not the review's
// ≈ .2: faster breaks checks/heads.check.mjs 6 (smooth exit, < 10 px per .0005 of p) for the tall cylinder.
export const heads = {
  machines: { crank: { feed: "left" }, cylinder: { feed: "bottom", feeds: ["bottom", "top"] }, clamshell: { feed: "right" },
              musicbox: { feed: "diag" }, emboss: { feed: "left" }, typewheel: { feed: "bottom" } },
  contact: .5, gap: 16, slack: 24, narrow: .75, die: 8,
  crank: { R: 14, L: 44 }, crankTrain: { m: 1.6, N: [32, 14], dirs: [200], drive: "print" },
  clamshell: { open: 38, arm: 34, wheel: 13 }, emboss: { link: 30, swing: 70, wheel: 9 },
  cylinder: { flutes: 6 }, cylTrain: { m: 2, N: [18, 12], dirs: [-110], drive: "feed" },
  musicbox: { hammers: 5, lift: 22, pitches: 8, drum: 9 },
  geneva: { n: 6, d: 20, pin: 2.4, wheel: 22, lift: 10 },
  drop: { dist: .2, fade: .6, edge: 12, rise: .3 }, withdraw: .25
};
// --- E (fold) ---
// box: folder side (px): full, narrow (phones) and the smallest worth drawing; gap: px kept from the flat page, heads
// and rollers; edge: px from the stage's left and bottom edges; rollers: px beside the bed kept for the feed rollers on a
// feed from the left. hopper: share of each item's fold time spent dropping the sheet in; fade: share of ph.drop to fade
// out. E4 (design/E4.md r4): eject: share of each item's window at which folding ends and the eject begins; keys: eject
// shares where the settle ends and the push ends (the chute is the rest); lip: eject shares of item 0 over which the gate
// lip lowers (it then stays lowered); chute: slope (tan) of the lowered lip; item: item px when the lane is null (O not
// landed). train: the crank train, turned `turns` times per item (θ = turns·2π·n·ph.fold, drive "fold").
// keys [.25, .67], not E4's [.3, .55]: shares sized to the travel, so the 1280 folder (132 px; 50–62 px push) stays
// under O7's 3 px per .001 of ph.fold with 3 items (it peaked at 3.7).
// Train dirs [-90], not design r1's [30]: the idler stands above the crank, left of the table (impl/E-report.md).
// Fade .2, not .6 (overall review r1 #3): the folder is gone before a phone's rising head passes the tucked folder.
// (O landing) instead of size/sizeNarrow for span.fold -> gone with span.fold.
export const fold = {
  box: 132, boxNarrow: 84, boxMin: 64, gap: 12, edge: 12, rollers: 48,
  hopper: .12, fade: .2,
  eject: .7, keys: [.25, .67], lip: [.15, .45], chute: .5, item: 24,
  train: { m: 1.6, N: [16, 10], dirs: [-90], drive: "fold", turns: 2 }
};
// --- F (orn) ---
// mark: the stamped glyph's side (px), wide/narrow; base.css .mark draws it the same size (checks/ornament.check.mjs).
// arm: reach = each link as a share of shoulder-to-contact; lift: hover height above the contact (page px, ×k);
// contact: share of ph.stamp at which the stamp face meets the mark; bracket: shoulder bracket side (px; a narrow
// strip gets what fits); span: shoulder-to-contact distance (px) in a wide margin; rise, fade: exit like D's heads
// (rise as a share of stage height over ph.drop; opacity gone by fade·ph.drop).
// wait: share of ph.stamp the arm holds its park, at least D's heads.withdraw, so it moves only once the head is clear.
// Contact .8, not .5, and the wait (overall review r2 #1): the arm comes in after D's head has withdrawn (heads.withdraw).
// lights: bulb pitch (px), wide/narrow; sag as a share of the string height h (= base.css --card-lights-h);
// twinkle: period range (s); dim: the twinkle's lowest glow opacity.
export const orn = {
  mark: { size: 18, sizeNarrow: 16 },
  arm: { reach: .6, lift: 28, contact: .8, wait: .25, bracket: 24, span: 90, rise: .12, fade: .6 },
  lights: { pitch: 56, pitchNarrow: 44, sag: .35, h: 56, twinkle: [3.2, 6.1], dim: .55 }
};
// --- G (works) ---
// tile: parallax tile height (× vh at build; G rebuilds past grow·vh); layers: scroll rate and opacity of each.
// Placement (design/G4.md §3): each item has x, y (wide: x = share of the side margin from the edge to the box centre,
//   negative = right side, null = not on wide screens; y = share of the tile) and narrow: {x, y} (x = share across
//   [lane.x1 + lanePad, vw − lane.x1 − lanePad]) or null (hidden on narrow screens). lanePad: px kept clear of O's lane.
// narrow (vw < tokens --col + wide): parts at narrowScale; pad: px kept inside the tile.
// trains: drive "ys" turns gear 0 by k·Frame.y (rad/px). Riders on a shaft, on = [train, gear]: chain sprocket 1
// (sprocket 2 at about `span` px in direction dir, deg) and the cam (disc R, eccentricity e, follower rod length).
// flywheel: radius, k (rad per px of smoothed scroll); velTau: velocity smoothing τ (s), snapped to 0 under velSnap
// px/s (a coasting flywheel stops); opacity: layers while a page is read / in the gaps, ×narrow on phones
// (read .3, not .18: DESIGN §12.6, flow spacing leaves smaller gaps); accTau: smoothing τ (s) of the acceleration
// P's sight glasses read; governor: arm L, ball angle clamp (deg), w0 (rad/s, balls lift);
// gauge: smoothed px/s at full scale (`lb`), major tick and numeral spacing (lb); the red line starts at puff.v;
// puff: px/s rising edge, cooldown (s); engine: unit size (px) wide/narrow, inset under the gantry runway (top-right).
// plant: P's parts (design/P.md): make = mill | beam | pump | vessel | pipe | boiler (a unit), layer and placement;
//   idle: the part ticks over at plant.idle[make] while the page is still.
// gantry (design/G4.md §4): band px at scale 1 (×small on narrow screens or vh < vhFull): y, beam (runway),
//   track and peg (magazine, rear), icon S, pitch q, drum r_d, yc (cable top), hook, lift; pinion {N, m} (not a train);
//   serve: the share of p a delivery takes; start: the latest p at which a play still gets one; phases: u ends of
//   shuttle, pick, lift, carry; sit: share of S below the page top; ret, ghost, refill (s); o: opacity while read / in
//   gaps; stage: the next page's machine is fetched ahead to wait·vh over T s; vmax: the carry's speed cap (px/s).
// sets (design/S.md §3.3): set pieces drawn exactly once (never mirrored or tile-wrapped), in their layer's opacity group:
//   anchor hero (scroll 0) or end (the last scroll stop); target: the share of vh their centre sits at there;
//   wide: side and share of the margin; narrow: above page 1 / below the last page with a gap (px); min: hidden under it.
// Engine top-right, not design's bottom-left (overall review r1 #2): the bed hid it on phones and E's folder overlapped it.
// Correction (2026-11-26): instead of clockwork clocks (wall-clock escapement, Roman-numeral dial) -> real steampunk machinery; the dial is a pressure gauge. "Clockwork" was an analogy.
// Corrections (2026-11-26, G4): instead of a gantry run by the scroll gap between pinned pages -> a gantry that serves
//   each page's play on the page's own clock; instead of parts tucked at the screen edge on phones -> only short parts,
//   placed across the width, never in O's lane; instead of the engine under the tray strip -> under the gantry runway;
//   instead of a full-height hook drop (≈ 1,000 px/s) -> the next machine waits at mid-height (stage), carry ≤ vmax.
export const works = {
  tile: 1.3, grow: 1.25, wide: 192, narrowScale: .7, pad: 6, lanePad: 4, accTau: .15,
  layers: { far: { rate: .25, o: .5 }, mid: { rate: .5, o: .75 }, near: { rate: .8, o: 1 } },
  trains: [
    { layer: "far", x: .5, y: .15, m: 5, N: [40, 18, 30], dirs: [75, 110], drive: "ys", k: .0035, tones: ["fe", "cu", "fe"], narrow: null },
    { layer: "far", x: -.5, y: .15, m: 4.5, N: [36, 22], dirs: [100], drive: "ys", k: -.003, tones: ["cu", "fe"], narrow: null },
    { layer: "mid", x: -.45, y: .2, m: 3, N: [30, 16], dirs: [200], drive: "ys", k: .007, tones: ["", "st"], narrow: null },
    { layer: "near", x: .5, y: .1, m: 2.6, N: [26, 14, 20], dirs: [-70, 20], drive: "ys", k: .009, tones: ["", "cu", "st"], narrow: null },
    { layer: "near", x: -.5, y: .38, m: 1.6, N: [10, 36], dirs: [135], drive: "ys", k: .011, tones: ["st", ""], narrow: { x: .25, y: .1 } }
  ],
  chain: { on: [2, 0], teeth: [18, 12], m: 2.4, dir: 90, span: 150 },
  cam: { on: [2, 1], R: 12, e: 5, rod: 64 },
  pipes: [{ layer: "far", x: .12 }, { layer: "far", x: -.1 }],
  flywheel: { layer: "mid", x: .45, y: .2, r: 60, k: .012, narrow: null },
  velTau: .25, velSnap: 4, opacity: { read: .3, gap: .65, narrow: .7 },
  governor: { L: 22, phi: [12, 62], w0: 10 },
  gauge: { max: 3000, lb: 300, major: 50, label: 100 },
  puff: { v: 2400, cooldown: 1.5 },
  engine: { size: 96, sizeNarrow: 56, inset: 8 },
  plant: [
    { make: "beam", layer: "far", x: .5, y: .9, narrow: null, idle: true }, // y .9: at .42 it met train 1's third gear (1024–1440)
    { make: "boiler", layer: "mid", x: -.5, y: .45, narrow: null, idle: true },
    { make: "pump", layer: "near", x: -.5, y: .1, narrow: null, idle: true },
    { make: "vessel", layer: "near", x: .5, y: .38, narrow: null },
    { make: "pipe", layer: "mid", x: null, y: null, narrow: { x: .35, y: .3 }, pts: [[0, 0], [70, 0], [90, 12], [190, 12]] },
    { make: "mill", layer: "near", x: null, y: null, narrow: { x: .6, y: .35 }, idle: true }
  ],
  gantry: { y: 4, beam: 8, track: 40, peg: 46, icon: 52, pitch: 60, drum: 5, yc: 24, hook: 6, lift: 8,
            pinion: { N: 10, m: 1.2 }, small: .75, vhFull: 800,
            serve: .3, start: .1, phases: { shuttle: .2, pick: .3, lift: .38, carry: .88 }, sit: .15,
            ret: 1.5, ghost: .25, refill: .3, o: { read: .5, gap: .9 },
            stage: { T: 4, wait: .55 }, vmax: 450 },
  sets: [
    { make: "crown", layer: "mid", anchor: "hero", target: .5, wide: { side: "right", x: .5 }, narrow: { above: "page1", gap: 12, min: .45 } },
    { make: "deck", layer: "near", anchor: "end", target: .55, wide: { side: "left", x: .5 }, narrow: { below: "last", gap: 16 } }
  ]
};
// --- H (perf) ---
// ?perf only: window = summary period (ms); long = long-frame threshold (ms, gap > long); keep = rows retained in __cardPerf.
export const perf = { window: 1000, long: 50, keep: 120 };
// --- K (continue) ---
// fast: px/s of every Next page tween; easeIn/easeOut: s of the smootherstep speed ramps at the ends (no easeIn on a skip);
// maxS: longest tween (s, before the ramps);
// slack: px of scroll drift between frames that means the reader scrolled (scrollbar drag);
// sayMax: longest paragraph excerpt the status reads (characters).
export const cont = { fast: 900, easeIn: .3, easeOut: .45, maxS: 3, slack: 3, sayMax: 120 };
// --- L (labels) ---
// show: the Labels switch is drawn for every viewer (true while the owner tests; set false before sending the card to
// family: that one line is the whole "off for family" control. ?labels still shows it, but ?labels may not survive the
// claude.ai artifact frame, so show is the reliable route). key: localStorage key ("1"/"0"), read only while the switch
// is shown; font/fontNarrow: tag text px, wide/narrow (viewport ≤ cycle.narrow); digits: phase decimals.
// band: px at the stage foot kept clear of SVG tag baselines: the bottom controls (12 offset + 44 switch + 4).
export const labels = { show: true, key: "xmas-card:labels", font: 10, fontNarrow: 9, digits: 2, band: 60 };
// --- P (plant) ---
// Machinery parts for G4 to place (design/P.md). Local px at scale 1; G scales them. Angles in deg unless named.
// drive: {src, k, ph0}: src "ys" (k rad/px of eased Frame.y), "fly" (k = ratio to the flywheel's unwrapped angle run),
// "job" (k × s.job[job], a value G4's gantry supplies); ph0: phase (deg). Still: fly and job sit at ph0.
// mill: crank r, rod L, cylinder side u (−1 = left of the crank), bore, piston rod (rod, crosshead to piston), cylinder
// length (cyl), flywheel radius; valve: eccentric e, rod Le, lead (deg ahead of the crank), valve line h (px, negative =
// above); chuff: puff duration T (s, = plant.css .short), minimum gap (s), minimum crank speed w (rad/s).
// beam / pump: one walking-beam factory. b crank arm, a far arm, r crank, l connecting rod (crank centre at (−b, l)),
// pivotH: A-frame height below the pivot; end "slide" (link m to a crosshead on guides) or "watt" (coupler c, second
// lever a2 on its own pivot at (a + a2, c)); rod, bore: piston rod and cylinder or pump barrel; side: circle branch.
// vessel: w × h tank, gauge radius; glass: x, top y0, bottom y1, width, water level (share from the top);
// pressure: smoothed px/s at full scale and lag tau (s); slosh: ω (rad/s), ζ, k (deg per 1000 px/s²), max (deg);
// valve: set (pressure share where it lifts), lift (px), arm (spindle from pivot), weight (px from pivot), tau (s),
// cooldown (s), T (puff, s, = plant.css).
// pipe: width, elbow radius, flange half-width; glass: length, dash and gap (px), k (px of pulse travel per rad of run).
// throttle (optional, first to drop): a1, a2 bell-crank arms, lr rod, bl butterfly lever, V spindle, open (deg at rest).
// ram: bore, stroke, rod (px). snap: rest thresholds (deg, deg/s, pressure share, px/s² of acc that counts as none,
// rad/s of idle rate under which it lands). idleTau: s the idle rate takes to ease in (≈ 3·idleTau to full).
// idle: tick-over rate (rad/s of the part's crank on Frame time) that G4 may turn on per part (MAKE.mill(id, {idle: true}));
// off unless G4 asks, and still under Motion off.
// Corrections (2026-11-26): instead of clockwork clocks -> pistons, valves, vessels, pipes, linkages ("clockwork" was an
// analogy); instead of the engines on ys (θ = k·y) -> on the flywheel shaft (run), so they read the smoothed velocity;
// instead of slosh resting on acc === 0 -> |acc| < snap.acc (G4's smoothed acc never reaches 0 exactly);
// instead of mill.rod 22 -> 50: the crosshead must stay outside the cylinder's front cover (rod ≥ r + 10 + cyl/2);
// instead of beam.rod 30 -> 40 and pump.rod 26 -> 62: cylinders sit below what swings above them (impl review r1);
// instead of throttle.open 90 (plate across the pipe, governor opening it) -> 0 (along the flow; speed turns it toward shut);
// instead of snap.p .001 -> .003 (.8° of dial): the receiver needle settles about 1 s sooner;
// instead of nothing turning on time alone -> idle rates (owner 11-25: some machinery keeps moving like clockwork);
// instead of idle on the absolute clock (idle · s.t) -> an accumulated, dt-clamped phase that eases in (S.md §5).
export const plant = {
  mill: { r: 14, L: 50, u: -1, bore: 20, rod: 50, cyl: 52, wheel: 34,
          drive: { src: "fly", k: 1, ph0: 0 },
          valve: { e: 4, Le: 42, lead: 90, h: -17 },
          chuff: { T: .5, gap: .35, w: 3 } },
  beam: { b: 52, a: 52, r: 12, l: 64, pivotH: 70, side: -1, end: "slide", m: 16, rod: 40, bore: 22,
          drive: { src: "fly", k: .5, ph0: 30 } },
  pump: { b: 44, a: 44, r: 10, l: 56, pivotH: 60, side: -1, end: "watt", c: 34, a2: 44, rod: 62, bore: 10,
          drive: { src: "fly", k: .75, ph0: 120 } },
  vessel: { w: 40, h: 92, gauge: 9, glass: { x: 26, y0: 30, y1: 74, w: 5, level: .45 },
            pressure: { max: 3000, tau: .8 }, slosh: { w: 7, zeta: .3, k: 1.2, max: 12 },
            valve: { set: .8, lift: 4, arm: 8, weight: 22, tau: .15, cooldown: 1.5, T: .9 } },
  pipe: { w: 8, bend: 12, flange: 3, glass: { len: 36, dash: 5, gap: 9, k: 4 } },
  throttle: { a1: 12, a2: 14, lr: 44, bl: 12, V: [44, 20], open: 0 },
  ram: { bore: 14, stroke: 40, rod: 48 },
  idle: { mill: 1.2, beam: .4, pump: .6, crown: .35, deck: 1.0 }, idleTau: .6,
  snap: { ang: .05, vel: .5, p: .003, acc: 1, w: .001 },
  // S (design/S.md §3): the two tilted set pieces. Floor plane drawn scale(1 S); heights × V. Gears r3 (owner 19:47): almost
  // side on, a low eye: S .16 (squash; .12–.2 reads as side on), V ≈ cos(asin S); the disc wall and tooth stack read as a band. crown: N face teeth on pitch
  // radius rp (wedges r1..r2), turned disc, tooth stack n × step px; pinion N, m upright at floor angle alpha (deg), walls;
  // front: the interleave clip's radii and half-angle (deg). deck: big and small gear (dir deg), crank pin rc, con-rod L,
  // piston rod, gear lift (px). Both are driven by the flywheel (fly) and tick over at plant.idle.crown/deck.
  crown: { S: .16, V: .99, N: 24, rp: 48, r1: 43, r2: 53, disc: 54, teeth: { n: 6, step: 1.2 }, alpha: 60,
           pinion: { N: 12, m: 4, walls: 4 }, front: { r: [48, 55], half: 30 }, shaft: 58, drive: { src: "fly", k: .5, ph0: 0 } },
  deck: { S: .16, big: { N: 20, m: 3 }, small: { N: 10, m: 3, dir: -110 }, rc: 18, L: 56, rod: 50, lift: 3,
          drive: { src: "fly", k: 1, ph0: 0 } }
};
// --- O (origami placement) ---
// Corrections (2026-11-26): instead of a rail/bucket elevator -> a swing-arm pick-and-place beside each paragraph,
//   behind its own switch (D8); instead of span.fold in the corner -> 2–3 items on brackets beside the paragraph.
//   (O impl r1) instead of jaws opening item/2 + 1 on both sides -> folder side + 1, lane side + 3, so the grip reads
//   (critique design-O-r2 nit); instead of "disjoint" at the pick -> a clearance of at least arm.clear px (design-O-r2).
// placer: which mechanism carries items from E's chute to their brackets (placer.js PLACERS); key: localStorage key
//   for the switch ("0" off; anything else, or no storage, on).
// col, gutter, lane, item, pad, inset: laneOf (R.md §2, §3.1): lane and item px [narrow, wide]; pad: px of column the
//   narrow lane takes (--rail-pad); inset: px between the wide lane and the column. Wide from col + 2·(gutter + lane[1] + inset) = 796.
// space: least px between two items, and between an item and E's chute box; edge: px an item keeps inside the page box;
//   over: px an item may overhang the page box when a short paragraph has no room. rail: bracket rail and lead screw
//   width (px) [narrow, wide]; clamp: px the carriage clamp reaches past the screw's inner edge [narrow, wide].
//   (impl r1) instead of clamp[0] 2 -> 0: at narrow (lane 30, item 24 at lane.cx) a 2 px clamp sat over the item's left
//   edge, so the carriage crossed an item on its way down after setting it above the ready height (P6); the narrow
//   carriage is a collar the screw's width.
// below: px the lead screw may reach below the stage, into the light-string slot (≤ orn.lights.h / 2, so it stays clear of
//   the next page's screw head). (impl r1) instead of P8's stage foot -> stageH + below: at 1280 the carriage hangs
//   ~37 px below its spot, and short pages (H ≤ 138) could not hold 2–3 items of 36 px inside the stage.
// arm: job: seconds for each step of one item's job (hand-off at the end of set; travel also times a return);
//   back: a return's swing back (s); park: the swing to parkDeg after the last item (s); pre: the first approach (s);
//   vmax: carriage speed cap (px/s); ramp: share of a travel's time at each end spent speeding up or slowing down
//   (constant speed between, so the peak is 1/(1 − ramp) × the average);
//   (impl r1) instead of vmax 450 -> 500: E4 r2 puts the folder above the page at 796–1279 too, so the exit sits ~26 px
//   below the page top, and at 450 (reach 148.5 px) a 3-item page of H 108–138 there could not hold its spots (step 6).
//   reach: link length per px of column-to-exit distance (pick angle acos(1/reach));
//   parkDeg: parked link angle above horizontal (impl r1: the nearest clear pose, placer.js parkAt); hover, set: px;
//   lift: px (less where the swing would cross topPad, impl r1); fade: share of ph.drop to fade out (as E's fold.fade);
//   carriage, stem: px [narrow, wide]; jaw: jaw thickness px [narrow, wide]; link: link bar width px [narrow, wide];
//   open: jaw inner half-gap past item/2 when open [folder side, lane side]; grip, free: the same when gripping and
//   released (both sides); shut: the parked half-gap as a share of the item; clear: least px between the open claw and
//   the folder's art or the next sheet at the pick (checks/placer.check.mjs P6b);
//   pitch: screw thread pitch px [narrow, wide]; head: the screw-head gear (teeth, module [narrow, wide]); it turns 90°
//   per pitch of carriage travel.
// (r2/r2.1, design/O.md r2.1) instead of jaws -> a suction cup: cup (diameter px [narrow, wide]; wide item/2 − 2),
//   bellows (height px), stem; hang = stem + bellows + item/2. job.reach: the level swing from φ_wait to φ_pick; side: a
//   return's side-step (s); rise: px. Instead of hover 10 -> 6; instead of grip .16 / release .07 / rise .12 / back .1 ->
//   .08 / .05 / .08 / .08 (J 1.05 + side .08 + travel .44 + back .08 = 1.65 ≤ Δ 1.68). Removed (with the jaws): jaw,
//   open, grip, free, shut (impl r1's shut .15 -> .1 retired). clear: least px between the cup and the folder's art or face
//   or the next sheet at the pick (P6b), and the waiting cup off the chute.
// (r2.2/r2.3) tight: reach and grip (s) on ladder pages (§4.3 step 6), whose home pose is φ_side (J 1.06; return .08 +
//   .44, no back). Instead of the wide cup 16 -> 12 (r2.3: the 6c home clears the stepped item and the page by 2 px).
//   (impl r2.3) instead of tight reach .15 -> .19: from φ_side the eased level reach peaks at 612 px/s at .15 (P3, every
//   ladder page; the design's estimate was 480), 483 at .19. J tight 1.10; 1.10 + .08 + .44 = 1.62 ≤ Δ 1.68.
export const origami = {
  placer: "arm", key: "xmas-card:origami",
  col: 620, gutter: 16, lane: [30, 64], item: [24, 36], pad: 14, inset: 8,
  space: 4, edge: 2, over: 8, rail: [3, 6], clamp: [0, 4], below: 28,
  arm: { job: { reach: .12, grip: .08, lift: .06, swing: .16, travel: .44, set: .06, release: .05, rise: .08 },
         tight: { reach: .19, grip: .06 }, side: .08, back: .08, park: .1, pre: .4, vmax: 500, ramp: .25,
         reach: 1.12, parkDeg: 75, hover: 6, lift: 6, set: 3, rise: 4, fade: .2,
         carriage: [8, 12], stem: [4, 5], bellows: [4, 5], cup: [12, 12], link: [2.5, 4], clear: 2,
         pitch: [5, 7], head: { teeth: 8, mod: [1, 1.6] } }
};
// --- M (map) ---
// T s; aspect h/w; pad [W, H] shares; crop deg; squash cos 45°; Pd pinhole (map units, frame 1000 wide).
// views: usa fill share of W; nl/fr Z floor + min px width; atlantic centre + Z. cam: [m, view]. z: [m, z] keys toward
// the camera, a name copies that plate's; a later plate rises to earlier neighbours' z (near, map units). enter: span,
// stagger, frame widths. bob: amp, hz, in/out, ease (m). rest: blend, dot r, emblem px. marks: px, pops, overshoot, nudge
// px, sail turns. route: dots, r, lift share of chord, windows. callout: font/line/pad px, em per char, at [dx, dy,
// edge] from the true point (below the route's approach), corner [x·W, y·H, side], o plate opacity. walls: S's rim.
export const map = { T: 12, aspect: .6, pad: [.02, .09], crop: { lon: [-128, 34], lat: [14, 72] }, squash: .7071,
  Pd: 900, zoomMax: 7, near: 6, walls: [3, 1.2],
  views: { usa: { fill: .8 }, atlantic: { lon: -45, lat: 44, Z: 1.35 }, nl: { Z: 5, px: 44 }, fr: { Z: 3, px: 110 } },
  cam: [[0, "full"], [.2, "full"], [.32, "usa"], [.40, "usa"], [.50, "atlantic"], [.58, "nl"], [.64, "nl"], [.72, "atlantic"],
        [.80, "fr"], [.88, "fr"], [.98, "full"]],
  z: { usa: [[.2, 0], [.31, 160], [.43, 160], [.54, -45], [.86, -45], [.96, 0]],
       canada: [[.2, 0], [.29, -40], [.42, -40], [.5, -55], [.86, -55], [.95, 0]], mexico: "canada", cuba: "canada", greenland: "canada",
       europe: [[.2, 0], [.3, -40], [.46, -40], [.57, 140], [.86, 140], [.96, 0]],
       scandinavia: [[.2, 0], [.3, -40], [.46, -40], [.57, 120], [.86, 120], [.96, 0]],
       nl: [[.2, 0], [.3, -40], [.46, -40], [.57, 140], [.60, 200], [.66, 200], [.72, 160], [.86, 160], [.97, 0]],
       fr: [[.2, 0], [.3, -40], [.46, -40], [.57, 140], [.74, 140], [.80, 200], [.86, 200], [.97, 0]],
       iberia: [[.2, 0], [.3, -40], [.46, -40], [.57, 40], [.86, 40], [.96, 0]], gb: "iberia", ireland: "iberia", iceland: "iberia",
       africa: [[.2, 0], [.3, -40], [.86, -40], [.96, 0]] },
  enter: { span: .1, stagger: .05, dist: 1.1 }, bob: { amp: [6, 14], hz: [.22, .4], in: [.15, .2], out: [.84, .9], ease: .03 },
  rest: { from: .88, to: .98, dot: 3, emblem: 14 }, shadow: { base: 4, per: .1 },
  marks: { px: 18, pop: { amsterdam: [.55, .6], leiden: [.565, .615], paris: [.76, .8], eiffel: [.77, .81] }, over: 1.12,
           nudge: { amsterdam: [7, -9], leiden: [6, 18], paris: [0, 0], eiffel: [13, 2] }, sails: 3 },
  route: { dots: 30, r: 1.6, lift: .22, win: [[.42, .50], [.66, .73]] },
  callout: { font: 11, line: 13, pad: 5, em: .66, at: { amsterdam: [16, 0, "start"], paris: [-12, 22, "end"] },
             corner: { amsterdam: [.98, .04, "top"], paris: [.98, .96, "bottom"] }, o: .85 } };
// --- A (aggregate) ---
export const CFG = { gear, core, trigger, cycle, heads, fold, orn, works, perf, cont, plant, origami };
// --- T3 (three) ---
// three-gears.js: three.js twins of the gear samples (r4).
// Owner 20:41: Motion gets 3 states, 3D / 2D / Off; 3D uses three.js; size is not a concern; nothing optimised for limits
// that aren't measured. Corrections (2026-11-26): instead of a 2-state Motion switch -> 3D / 2D / Off; the device's reduced
// motion sets only the starting state.
// version: three.js release, exact, loaded as an ES module from cdn.jsdelivr.net/npm/three@<version>/build/three.module.js
//   (0.187.0: published to npm 2026-10-30). states: the Motion switch's order.
// sun: the fixed directional light (x right, y up, z toward the viewer: up-left, as S's 2D sunlight), intensity k; it is in
//   the scene, so it never follows the gears or the camera. sky, ground: hemisphere fill intensities. metal: the brass's
//   MeshStandardMaterial look. tau: s for the drive to ease in from rest (Off -> 2D/3D).
// env: the metal's reflections (scene.environment, intensity k; 0 = none): a dark room with a warm key panel on the sun's
//   direction and a fill panel on dir (near the flat face's mirror direction, so the face shows a lit band as the 2D sun
//   gradient does). c colour, k brightness, size (room half-size 40).
//   instead of no environment (r4 review: 3D p90 luma 114 vs 2D 181) -> env on; single-factor tests in the notes.
// deferred: tunable (D3 §11, for the PT3 panel): env.k, env.fill (dir, k, size, c), env.key.k, sun.k, sky, ground, metal.
//   instead of X1 gate ±15 -> X1 reports; brightness tunable (coordinator ruling, owner 00:40). The fill stays as shipped.
// flat: S's flat combined gear: N, m (the sample's 18, 5), depth: the extruded rim (px), hub: boss height over the face (px),
//   view: camera direction (up-left of the face, so the rim shows down-right like the 2D walls), fov (deg), fill: share of
//   the frame the gear takes. engrave: svg.js engraving()'s widths in 3D: groove, hi (highlight ring), ridge [w, h], bolt
//   and cap heights (px). crown: sizes come from plant.crown (and its S, the eye height); disc: disc thickness (px),
//   face: the pinion's face width (px), boss [r, h], vshaft: upright shaft radius, bolt { r: ring radius, size },
//   rshaft [r, length]: the pinion's radial shaft, fov, fill as above. note: the one-line notes when 3D falls back to 2D.
// D3 (design/D3.md §7, added with C1; read from C3 on): depth: the works' extruded rim (px; the oblique camera's k =
//   (walls.n·walls.dx, walls.n·walls.dy) / depth); stack: px a rider (hub boss, rod, pin) may stand proud of its part's front
//   face; glint: 0..1 × env.key.k on the crown (1 = the r5-approved look; owner question Q2); dpr: null = devicePixelRatio,
//   a number caps it (no cap: nothing measured needs one, Q3); msaa: render-target samples where WebGL2 offers them;
//   engineO: the engine pass's opacity (= backdrop.css .wk-engine).
// setO (C8 review, critique impl-D3-C5-C8 N2; deferred: tunable): the opacity of a set piece drawn on its own over the
//   layers (the crown, works3d.js own sets), not × its layer's o and the works' dim, so its glint shows as on the samples
//   page; 1 = the samples page. Its 2D twin keeps the layer's opacity.
// deck (C8, three-gears.js buildDeck; only sizes the 2D deck lacks; deferred: tunable, owner 00:40): plate: the deck plate's
//   thickness (px; the 2D bed side is 6); gear: the gears' thickness (the 2D walls show 3); bore: the cylinder's radius (half
//   the 2D cylinder's 16; its length is plant.js's geo.bore); cover: the end covers' radius; xhead [length, height, width] of
//   the crosshead block; guide [height, width] of the two guide bars beside it; stand: the cylinder's clearance over the plate
//   (the rods' height is max(gear top + rod radius + .3, bore + stand)); fov, fill as crown.
// wk (C5, works3d-trains.js; deferred: tunable, owner 00:40): bevel: the rim's bevel (px), at most bevelM × the module so
//   small teeth keep their shape (inset by bevelOffset, so the silhouette stays the 2D outline); hub: hub boss height over
//   the face (stack − flat.engrave.cap, so the engraving's cap tops out at stack); rider: thickness of a shaft rider
//   (chain sprocket, cam disc); eps: the z step between coplanar faces (critique design-D3-r4-PT note 2: .05 px / |k|);
//   band, link: the chain's iron band and steel link thickness (px).
// pl (C6/C7, plant3d-*.js; deferred: tunable, owner 00:40): round: half-depth of a round body (cylinder, tank, pipe), so
//   a lathe or tube is squashed in z to fit −depth..its front (three.depth); bevel: a plate's bevel (px, at most ¼ of its
//   side); glass: the gauge and pipe glass opacity; steam: the
//   pipe pulses' opacity (= plant.css .pl-steamline); face: the gauge face's canvas size (px).
export const three = { version: "0.187.0", states: ["3d", "2d", "off"],
  sun: { dir: [-.42, .45, .8], k: 3 }, sky: 1.2, ground: .35, metal: { metalness: .7, roughness: .35 }, tau: .6,
  env: { k: 1, key: { c: "#fff4dc", k: 1, size: 30 }, fill: { c: "#fff4dc", k: 2, size: 30, dir: [-.08, .1, 1] } },
  flat: { N: 18, m: 5, depth: 7, hub: 3, view: [-.28, .32, 1], fov: 30, fill: .8,
          engrave: { groove: 1, hi: .5, ridge: [.7, .35], bolt: 1.4, cap: 1.8 } },
  crown: { disc: 6, face: 10, boss: [13, 3], vshaft: 3.5, bolt: { r: 8, size: 2.4 }, rshaft: [2.5, 34], fov: 30, fill: .9 },
  deck: { plate: 6, gear: 3, bore: 8, cover: 10, xhead: [12, 7, 8], guide: [2, 1.5], stand: 1.5, fov: 30, fill: .9 },
  note: { gl: "3D needs WebGL, which is off or missing in this browser, so 2D is showing.",
          load: "three.js could not be loaded, so 2D is showing." },
  depth: 7, stack: 4, glint: 1, dpr: null, msaa: 4, engineO: .85, setO: 1,
  // rig (D3 §6.7, §7; C10): front-face depths in px of the rig parts (heads and folder; placer arm; stamp arm); feed: the feed
  // bed goes GL only when true (deferred: tunable, off: not on the owner's list). C10 only hosts; C11–C16 read these.
  rig: { depth: 4, armDepth: 1.5, feed: false, stampDepth: 3 },
  wk: { bevel: .6, bevelM: .12, hub: 2.2, rider: 2, eps: .07, band: .7, link: 1 },
  pl: { round: 3.5, bevel: .3, glass: .3, steam: .8, face: 160 } };
// --- PT3 (tune) ---
// The Testing & tuning panel's control list (design/PT.md §3; tune.js). Shown with L's switch (labels.show is still the one
// "off for family" flag). key: localStorage key of the viewer's tuned values (JSON, changed keys only).
// groups: [machine, keys]: a key names a cfg property; a number is one control, an array of numbers one per element (key[i]),
//   an object one per number, boolean or colour inside it; "<key>@peak" is one control for the keyframes' peak value
//   (map.z: the plate's highest z; the keys at that value move together). picks: page indexes (0-based) whose index.html
//   picks (data-machine, data-feed, data-fold, data-glyph) get a select each: Ellie's and Parker's pages (kids split 11-27).
// range: [lo, hi] × the default; share: keys clamped to [0, 1]; int: whole-number keys (step 1); over: [min, max] for a
//   key (prefix) whose 0.5×–2× makes no sense (direction components, zeros). kind: how a change applies (tune.js): live
//   (redraw: read each frame), gl (rebuild plus the 3D view remounted: three-gears.js builds the crown and deck from
//   plant.crown/.deck), reload (read once at load: stored, then applied by a reload: map.js reads map.T, .at and .walls at
//   createMap, map.bob.amp at its import; map.z each paint, but it paints only while the map's play advances, so a still map would
//   keep the old pose; while storage is blocked it can't apply); every other key rebuilds (card measure() with every page key
//   and the works key cleared). views: keys drawn in 3D only (TT2 checks them there), and in 2D only (plant.deck.lift:
//   a remount with it changed draws the same 3D deck, 0 px; open for three-gears.js's deck).
// Corrections (PT3): instead of three.rig.feed in the panel -> not listed (no GL feed builder is registered, so it changes
//   nothing; back3d.js). The ranges, groups and kinds are deferred: tunable.
export const tune = { key: "xmas-card:tune", range: [.5, 2], picks: [4, 5],
  groups: [
    ["Jobs (all pages)", "core.play.T core.play.exit core.play.lift.from core.play.lift.to core.play.lift.tau"],
    ["Print heads", "heads.contact heads.withdraw heads.drop.dist heads.drop.fade heads.drop.rise heads.crank.R heads.crank.L " +
      "heads.clamshell.open heads.emboss.swing heads.cylinder.flutes heads.musicbox.lift heads.geneva.lift"],
    ["Stamp arm", "orn.arm.contact orn.arm.wait orn.arm.lift orn.arm.fade"],
    ["Folder", "fold.keys fold.fade fold.hopper fold.train.turns"],
    ["Placer arm", "origami.arm.vmax origami.arm.ramp origami.arm.tight.reach origami.arm.job.travel origami.arm.hover origami.arm.fade"],
    ["Crane", "works.gantry.vmax works.gantry.stage.wait works.gantry.serve works.gantry.o"],
    ["Map pieces", "map.T map.bob.amp map.z.usa@peak map.z.europe@peak map.walls"],
    ["Crown / deck", "plant.crown.S plant.idle.crown plant.idle.deck plant.deck.lift"],
    ["Plant / background", "plant.idle.mill plant.idle.beam plant.idle.pump works.velTau works.flywheel.k works.opacity.read works.opacity.gap"],
    ["3D look", "three.glint three.env.k three.env.key.k three.env.fill three.sun.k three.sun.dir three.sky three.ground three.metal " +
      "three.depth three.setO three.engineO"],
    ["3D parts", "three.rig.depth three.rig.armDepth three.rig.stampDepth three.wk three.pl three.deck"]
  ],
  share: "core.play.lift.from core.play.lift.to heads.contact heads.withdraw heads.drop orn.arm.contact " +
    "orn.arm.wait orn.arm.fade fold.keys fold.fade fold.hopper origami.arm.ramp origami.arm.fade works.gantry.stage.wait " +
    "works.gantry.serve works.gantry.o works.opacity three.glint three.setO three.engineO three.pl.glass three.pl.steam",
  int: "heads.cylinder.flutes fold.train.turns three.pl.face",
  over: { "three.sun.dir": [-1, 1], "three.env.fill.dir": [-1, 1] },
  kind: { live: "core.play", gl: "three plant.crown plant.deck", reload: "map.T map.bob.amp map.walls map.z" },
  views: { "3d": "three", "2d": "plant.deck.lift" } };
