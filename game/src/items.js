// items.js — pickups and the four original items of Sunset Shallows:
// Turbo Chilli (boost), Bubble Shield (blocks one hit), Sunscreen Slick
// (dropped behind you) and the Boomerang (thrown ahead, homes gently).
// Item boxes sit in rows across the track and respawn after a few seconds;
// trailing racers roll better items, so comebacks are always on.

import { ITEM_ROWS, pointAt } from './track.js';

export const ITEM_DEFS = {
  chilli: { name: 'Turbo Chilli', colour: '#e63b2e', hint: 'E — boost!' },
  bubble: { name: 'Bubble Shield', colour: '#3fa7d6', hint: 'E — shield up' },
  slick: { name: 'Sunscreen Slick', colour: '#f2c14e', hint: 'E — drop behind' },
  boomerang: { name: 'Boomerang', colour: '#b5651d', hint: 'E — throw ahead' },
};

export function buildItemBoxes() {
  const boxes = [];
  for (const index of ITEM_ROWS) {
    for (const lateral of [-0.55, 0, 0.55]) {
      const p = pointAt(index, lateral);
      boxes.push({ x: p.x, y: p.y, index, lateral, active: true, respawnAt: 0, bob: Math.random() * 6.28 });
    }
  }
  return boxes;
}

// Weighted roll: position 1 mostly gets defence, the back of the pack gets speed.
export function rollItem(position, fieldSize, rand) {
  const backness = fieldSize <= 1 ? 0.5 : (position - 1) / (fieldSize - 1); // 0 leader .. 1 last
  const weights = {
    chilli: 0.18 + backness * 0.42,
    bubble: 0.34 - backness * 0.16,
    slick: 0.30 - backness * 0.14,
    boomerang: 0.18 + backness * 0.12,
  };
  let roll = rand();
  for (const [name, weight] of Object.entries(weights)) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return 'chilli';
}

export function updateItemBoxes(boxes, now) {
  for (const box of boxes) {
    if (!box.active && now >= box.respawnAt) box.active = true;
  }
}

// Slicks and boomerangs live in the race state; these helpers move and age them.
export function updateSlicks(slicks, dt, now) {
  for (let i = slicks.length - 1; i >= 0; i--) {
    if (now - slicks[i].bornAt > 22) slicks.splice(i, 1);
  }
}

export function updateBoomerangs(boomerangs, karts, dt) {
  for (let i = boomerangs.length - 1; i >= 0; i--) {
    const b = boomerangs[i];
    b.age += dt;
    b.spin += dt * 18;
    // Gentle homing toward the nearest kart ahead of the thrower.
    let target = null, bestScore = Infinity;
    for (const kart of karts) {
      if (kart === b.owner || kart.finished) continue;
      const dx = kart.x - b.x, dy = kart.y - b.y;
      const dist = Math.hypot(dx, dy);
      const ahead = dx * Math.cos(b.angle) + dy * Math.sin(b.angle);
      if (dist < 620 && ahead > 0 && dist < bestScore) { bestScore = dist; target = kart; }
    }
    if (target) {
      const want = Math.atan2(target.y - b.y, target.x - b.x);
      let diff = want - b.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
    }
    b.x += Math.cos(b.angle) * b.speed * dt;
    b.y += Math.sin(b.angle) * b.speed * dt;
    if (b.age > 2.6) boomerangs.splice(i, 1);
  }
}
