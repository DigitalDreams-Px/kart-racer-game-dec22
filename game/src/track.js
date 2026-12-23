// track.js — the Sunset Shallows circuit: a closed spline through hand-placed
// control points, sampled once into a centreline every other system shares
// (physics, AI racing lines, lap progress, minimap, scenery placement).

export const TRACK_WIDTH = 176;          // asphalt width in world units
export const HALF_WIDTH = TRACK_WIDTH / 2;

// Control points, clockwise from the start/finish straight along the south shore.
// The loop mixes a long beach straight, a lighthouse hairpin, an S-bend through
// the palms and a fast northern sweeper, so racing lines are worth learning.
const CONTROL = [
  [-820, 640], [-260, 700], [380, 700], [900, 600],      // beach straight (start)
  [1170, 300], [1010, -60], [1180, -430], [880, -720],   // east cliffs + hairpin in
  [380, -640], [-40, -830], [-560, -760], [-980, -560],  // northern sweeper
  [-1180, -180], [-860, 120], [-1120, 430],              // palm S-bend, west shore
];

const SAMPLES_PER_SEGMENT = 90;
export const SAMPLE_COUNT = CONTROL.length * SAMPLES_PER_SEGMENT;

// Catmull-Rom through the control loop, sampled evenly per segment.
function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const t = j / SAMPLES_PER_SEGMENT;
      const t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  // Tangents, normals, curvature and cumulative length for each sample.
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / m; pts[i].ty = dy / m;          // tangent (direction of travel)
    pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx;   // left normal
    const seg = Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y);
    length += seg;
    pts[i].dist = length;
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 14 + pts.length) % pts.length];
    const b = pts[(i + 14) % pts.length];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    pts[i].curve = Math.atan2(cross, dot);           // signed bend ahead, radians
  }
  return { pts, length };
}

const built = buildCentreline();
export const CENTRELINE = built.pts;
export const TRACK_LENGTH = built.length;

// The start/finish line sits on the beach straight, sample 180 (x ~ -260..380 run).
export const START_INDEX = 180;

export function sampleAt(index) {
  const n = CENTRELINE.length;
  return CENTRELINE[((Math.round(index) % n) + n) % n];
}

// A point offset sideways from the centreline: lateral -1..1 across the asphalt.
export function pointAt(index, lateral) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateral * HALF_WIDTH, y: s.y + s.ny * lateral * HALF_WIDTH, angle: Math.atan2(s.ty, s.tx) };
}

// Nearest centreline sample to (x, y), searching a window around a hint index so
// per-kart lookups stay cheap; falls back to a full scan if the window misses.
export function nearestSample(x, y, hint) {
  const n = CENTRELINE.length;
  let best = -1, bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = ((k % n) + n) % n;
      const dx = CENTRELINE[i].x - x, dy = CENTRELINE[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  if (hint === undefined || hint < 0) scan(0, n - 1);
  else {
    scan(hint - 70, hint + 70);
    if (bestD > 420 * 420) { best = -1; bestD = Infinity; scan(0, n - 1); }
  }
  const s = CENTRELINE[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny; // signed, world units
  return { index: best, lateral, distance: Math.sqrt(bestD) };
}

// Signed shortest step between two sample indices, for unwrapping lap progress.
export function indexDelta(from, to) {
  const n = CENTRELINE.length;
  let d = (to - from) % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

// Deterministic pseudo-random generator so scenery and item rolls are stable.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Scenery placed once, seeded: palms, umbrellas, rocks and beach huts clear of
// the asphalt, on both the infield and the shore side of the circuit.
export function buildScenery() {
  const rand = seededRandom(20261223);
  const items = [];
  for (let i = 0; i < CENTRELINE.length; i += 7) {
    const s = CENTRELINE[i];
    for (const side of [-1, 1]) {
      if (rand() < 0.42) continue;
      const offset = HALF_WIDTH + 70 + rand() * 240;
      const x = s.x + s.nx * side * offset + (rand() - 0.5) * 60;
      const y = s.y + s.ny * side * offset + (rand() - 0.5) * 60;
      // Keep clear of every other part of the loop (the S-bend folds near itself).
      if (nearestSample(x, y).distance < HALF_WIDTH + 46) continue;
      const roll = rand();
      const kind = roll < 0.52 ? 'palm' : roll < 0.72 ? 'umbrella' : roll < 0.88 ? 'rock' : 'hut';
      items.push({ kind, x, y, scale: 0.8 + rand() * 0.55, hue: rand(), lean: (rand() - 0.5) * 0.5 });
    }
  }
  return items;
}

// Item-box rows and boost pads, as centreline indices with lateral slots.
export const ITEM_ROWS = [250, 560, 860, 1150];
export const BOOST_PADS = [
  { index: 470, lateral: -0.45 }, { index: 800, lateral: 0.4 },
  { index: 1090, lateral: -0.35 }, { index: 70, lateral: 0.45 },
];
