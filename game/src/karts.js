// karts.js — the eight racers, arcade kart physics (grip, drift, boost, spins,
// off-track drag, barrier bounce) and the AI drivers who follow a racing line,
// brake for bends, dodge slicks and use their items.

import { HALF_WIDTH, START_INDEX, indexDelta, nearestSample, pointAt, sampleAt } from './track.js';

// Original racers of the Shallows: name, kart colour, helmet colour, skill 0..1.
export const RACERS = [
  { name: 'You', colour: '#e63b2e', helmet: '#ffd23f', skill: 1 },
  { name: 'Wally', colour: '#2e86ab', helmet: '#f4f1de', skill: 0.93 },
  { name: 'Carla', colour: '#7fb069', helmet: '#ece4b7', skill: 0.9 },
  { name: 'Pippa', colour: '#f2c14e', helmet: '#264653', skill: 0.88 },
  { name: 'Bruno', colour: '#6d597a', helmet: '#ffb4a2', skill: 0.86 },
  { name: 'Suki', colour: '#ef476f', helmet: '#ffffff', skill: 0.84 },
  { name: 'Old Tom', colour: '#118ab2', helmet: '#ffd166', skill: 0.81 },
  { name: 'Midge', colour: '#06d6a0', helmet: '#073b4c', skill: 0.78 },
];

export const TOP_SPEED = 560;        // world units per second on asphalt
const REVERSE_SPEED = 170;
const ACCEL = 430;
const BRAKE = 720;

export function makeKart(racer, gridSlot, isPlayer) {
  // Two-column grid behind the start line, pole position front-left.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const index = START_INDEX - 26 - row * 30;
  const lateral = col === 0 ? -0.42 : 0.42;
  const spot = pointAt(index, lateral);
  return {
    racer, isPlayer, gridSlot,
    x: spot.x, y: spot.y, angle: spot.angle,
    vx: 0, vy: 0, speed: 0,
    sampleIndex: ((index % 1260) + 1260) % 1260,
    progress: -26 - row * 30,        // samples past the start line (negative on grid)
    lap: 1, lapStartAt: 0, bestLap: null, lastLap: null,
    position: gridSlot + 1,
    item: null, itemRolledAt: 0,
    boostUntil: 0, shieldUntil: 0, spinUntil: 0, spinDir: 1,
    drifting: false, driftCharge: 0, driftDir: 0,
    offTrack: false, finished: false, finishTime: null,
    aiOffset: (col === 0 ? -0.3 : 0.3), aiWander: Math.random() * 6.28,
    aiItemAt: 0, wheelSpin: 0, steerVis: 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

// One physics step. input: {throttle -1..1, steer -1..1, drift bool}.
// race: {now, difficulty} — difficulty scales AI top speed only.
export function stepKart(kart, input, dt, race) {
  const now = race.now;
  const spinning = now < kart.spinUntil;
  const boosting = now < kart.boostUntil;
  const forwardX = Math.cos(kart.angle), forwardY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;

  // Steering: sharper while drifting, useless at a standstill, reversed in reverse.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 190);
  kart.drifting = input.drift && forwardSpeed > 210 && !spinning;
  if (kart.drifting && kart.driftDir === 0) kart.driftDir = input.steer !== 0 ? Math.sign(input.steer) : 1;
  if (!kart.drifting) kart.driftDir = 0;
  if (!spinning) {
    const turnRate = kart.drifting ? 2.55 : 1.95;
    const steer = kart.drifting ? kart.driftDir * 0.82 + input.steer * 0.45 : input.steer;
    kart.angle += steer * turnRate * speedFactor * dt * (forwardSpeed < -5 ? -1 : 1);
  } else {
    kart.angle += kart.spinDir * 9.5 * dt;
  }
  kart.steerVis += ((spinning ? 0 : input.steer) - kart.steerVis) * Math.min(1, dt * 10);

  // Drift charge builds while sliding; releasing a charged drift fires a boost.
  if (kart.drifting) kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
  else if (kart.driftCharge > 0) {
    if (kart.driftCharge > 0.55 && !spinning) {
      kart.boostUntil = Math.max(kart.boostUntil, now + 0.45 + kart.driftCharge * 0.55);
      kart.driftBoostedAt = now;
    }
    kart.driftCharge = 0;
  }

  // Where are we relative to the asphalt?
  const near = nearestSample(kart.x, kart.y, kart.sampleIndex);
  kart.progress += indexDelta(kart.sampleIndex, near.index);
  kart.sampleIndex = near.index;
  kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > HALF_WIDTH;

  // Barrier: a soft wall a kart-length past the kerb keeps everyone in the park.
  const barrier = HALF_WIDTH + 64;
  if (Math.abs(near.lateral) > barrier) {
    const s = sampleAt(near.index);
    const side = Math.sign(near.lateral);
    kart.x = s.x + s.nx * side * barrier;
    kart.y = s.y + s.ny * side * barrier;
    const outward = kart.vx * s.nx * side + kart.vy * s.ny * side;
    if (outward > 0) {
      kart.vx -= s.nx * side * outward * 1.35;
      kart.vy -= s.ny * side * outward * 1.35;
      kart.vx *= 0.72; kart.vy *= 0.72;
      kart.bumpedAt = now;
    }
  }

  // Engine, brake and reverse.
  const aiCap = kart.isPlayer ? 1 : race.difficulty;
  let topSpeed = TOP_SPEED * aiCap * (kart.isPlayer ? 1 : 0.9 + kart.racer.skill * 0.13);
  if (boosting) topSpeed *= 1.42;
  if (kart.offTrack && !boosting) topSpeed *= 0.52;
  if (spinning) topSpeed = 60;
  if (!spinning && input.throttle > 0) {
    const push = ACCEL * (boosting ? 1.7 : 1) * (1 - Math.max(0, forwardSpeed) / (topSpeed * 1.25));
    kart.vx += forwardX * push * input.throttle * dt;
    kart.vy += forwardY * push * input.throttle * dt;
  } else if (!spinning && input.throttle < 0) {
    if (forwardSpeed > 24) {
      kart.vx -= forwardX * BRAKE * dt;
      kart.vy -= forwardY * BRAKE * dt;
    } else if (forwardSpeed > -REVERSE_SPEED) {
      kart.vx -= forwardX * ACCEL * 0.55 * dt;
      kart.vy -= forwardY * ACCEL * 0.55 * dt;
    }
  }

  // Grip: velocity is pulled toward the kart's nose; drifting loosens the pull
  // so the kart slides, and off-track sand drags everything down.
  const grip = spinning ? 1.6 : kart.drifting ? 2.1 : 7.5;
  forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  const sideSpeed = -kart.vx * forwardY + kart.vy * forwardX;
  const keptSide = sideSpeed * Math.exp(-grip * dt);
  let drag = kart.offTrack && !boosting ? 1.15 : 0.32;
  if (input.throttle === 0 && !boosting) drag += 0.55;
  const keptForward = forwardSpeed * Math.exp(-drag * dt);
  const cappedForward = Math.max(-REVERSE_SPEED - 40, Math.min(topSpeed * 1.06, keptForward));
  kart.vx = forwardX * cappedForward - forwardY * keptSide;
  kart.vy = forwardY * cappedForward + forwardX * keptSide;

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = kartSpeed(kart);
  kart.wheelSpin += kart.speed * dt * 0.09;
}

// AI driver: aim at a point up the racing line, brake by the bend ahead,
// wander between lines, and keep a little rubber-band so races stay close.
export function aiInput(kart, race) {
  const lookAhead = 20 + kart.speed * 0.045;
  kart.aiWander += race.dt * 0.35;
  const targetLateral = Math.max(-0.62, Math.min(0.62,
    kart.aiOffset + Math.sin(kart.aiWander + kart.gridSlot * 1.7) * 0.34));
  const target = pointAt(kart.sampleIndex + lookAhead, targetLateral);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  const bend = Math.abs(sampleAt(kart.sampleIndex + 26).curve);
  const bendFar = Math.abs(sampleAt(kart.sampleIndex + 50).curve);
  let desired = TOP_SPEED * (1.02 - Math.min(0.52, bend * 0.85 + bendFar * 0.4));
  // Rubber band: far behind the player, a touch quicker; far ahead, a touch slower.
  const gap = race.playerProgress - kart.progress;
  desired *= 1 + Math.max(-0.05, Math.min(0.09, gap / 9000));
  const throttle = kart.speed < desired ? 1 : kart.speed > desired + 130 ? -0.7 : 0.25;
  return { throttle, steer, drift: Math.abs(diff) > 0.62 && kart.speed > 380 };
}

// Kart-to-kart bumps: circle push-apart with a little speed traded.
export function collideKarts(karts, now) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 44;
      if (dist === 0 || dist >= minDist) continue;
      const push = (minDist - dist) / 2;
      const ux = dx / dist, uy = dy / dist;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= ux * impulse; a.vy -= uy * impulse;
        b.vx += ux * impulse; b.vy += uy * impulse;
        a.bumpedAt = now; b.bumpedAt = now;
      }
    }
  }
}
