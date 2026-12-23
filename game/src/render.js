// render.js — all drawing: the sunset lagoon, sand island, kerbed asphalt,
// scenery (palms, umbrellas, huts, lighthouse, grandstand), item boxes, boost
// pads, slicks, boomerangs, particles and the karts themselves, top-down with
// long golden-hour shadows. Everything is canvas paths; no image files.

import { CENTRELINE, HALF_WIDTH, START_INDEX, sampleAt } from './track.js';
import { ITEM_DEFS } from './items.js';

export function makeCamera() {
  return { x: 0, y: 0, zoom: 1, shake: 0 };
}

// Trace the whole centreline as one closed path (for the layered track strokes).
function centrelinePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTRELINE[0].x, CENTRELINE[0].y);
  for (let i = 1; i < CENTRELINE.length; i++) ctx.lineTo(CENTRELINE[i].x, CENTRELINE[i].y);
  ctx.closePath();
}

function strokeLoop(ctx, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset; }
  centrelinePath(ctx);
  ctx.stroke();
  ctx.restore();
}

export function drawWater(ctx, view, now) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x, view.y + view.h);
  grad.addColorStop(0, '#1b7f9e');
  grad.addColorStop(0.55, '#14667f');
  grad.addColorStop(1, '#0d4a63');
  ctx.fillStyle = grad;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Sunset glitter: short warm dashes on a drifting lattice.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.35)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const step = 150;
  const startX = Math.floor(view.x / step) * step;
  const startY = Math.floor(view.y / step) * step;
  ctx.beginPath();
  for (let x = startX; x < view.x + view.w + step; x += step) {
    for (let y = startY; y < view.y + view.h + step; y += step) {
      const wob = Math.sin((x * 0.7 + y * 1.3) * 0.01 + now * 1.4) * 16;
      ctx.moveTo(x + wob, y);
      ctx.lineTo(x + wob + 42, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawIslandAndTrack(ctx, now) {
  // Layered strokes of the loop: wet sand, dry sand, grass apron, kerbs, asphalt.
  strokeLoop(ctx, HALF_WIDTH * 2 + 330, '#e8c98f');
  strokeLoop(ctx, HALF_WIDTH * 2 + 250, '#f4dcab');
  strokeLoop(ctx, HALF_WIDTH * 2 + 128, '#69a85c');
  strokeLoop(ctx, HALF_WIDTH * 2 + 92, '#5c9a50');
  // Kerbs: alternating red and white dashes just outside the asphalt edge.
  strokeLoop(ctx, HALF_WIDTH * 2 + 30, '#f6f2e8');
  strokeLoop(ctx, HALF_WIDTH * 2 + 30, '#d64541', [46, 46]);
  // Asphalt with a subtle two-tone: base, then a lighter worn racing surface.
  strokeLoop(ctx, HALF_WIDTH * 2, '#3c414d');
  strokeLoop(ctx, HALF_WIDTH * 2 - 26, '#454b59');
  // Edge lines and centre dashes.
  strokeLoop(ctx, HALF_WIDTH * 2 - 8, 'rgba(255,255,255,0.0)');
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.5)';
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 44]);
  centrelinePath(ctx);
  ctx.stroke();
  ctx.restore();
  drawStartLine(ctx);
  drawTyreStacks(ctx);
}

function drawStartLine(ctx) {
  const s = sampleAt(START_INDEX);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cols = 8, rows = 3, cellW = 16, cellH = (HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#16181d' : '#f8f6ef';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -HALF_WIDTH + c * cellH, cellW, cellH);
    }
  }
  // Gantry posts and banner over the line.
  ctx.fillStyle = '#264653';
  ctx.fillRect(-7, -HALF_WIDTH - 66, 14, 40);
  ctx.fillRect(-7, HALF_WIDTH + 26, 14, 40);
  ctx.fillStyle = '#e63b2e';
  ctx.fillRect(-16, -HALF_WIDTH - 58, 32, (HALF_WIDTH + 58) * 2);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('SUNSET SHALLOWS', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawTyreStacks(ctx) {
  // Painted tyre stacks guarding the outside of the sharpest bends.
  for (let i = 0; i < CENTRELINE.length; i += 18) {
    const s = CENTRELINE[i];
    if (Math.abs(s.curve) < 0.34) continue;
    const side = s.curve > 0 ? -1 : 1;
    const x = s.x + s.nx * side * (HALF_WIDTH + 44);
    const y = s.y + s.ny * side * (HALF_WIDTH + 44);
    for (let t = 0; t < 3; t++) {
      ctx.beginPath();
      ctx.fillStyle = t % 2 ? '#f2c14e' : '#2b2f38';
      ctx.arc(x + t * 3, y - t * 4, 15 - t * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = '#15171c';
      ctx.arc(x + t * 3, y - t * 4, 6.5 - t, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPalm(ctx, item, now) {
  const sway = Math.sin(now * 1.1 + item.x * 0.01) * 0.05 + item.lean;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.25)';
  ctx.beginPath(); ctx.ellipse(16, 10, 34, 13, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6642';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sway * 40, -16, sway * 70, -30); ctx.stroke();
  ctx.translate(sway * 70, -30);
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2 + item.hue * 2;
    ctx.strokeStyle = f % 2 ? '#2f7d46' : '#3b9957';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * 26, Math.sin(a) * 26 - 8, Math.cos(a) * 46, Math.sin(a) * 46 + 7);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawUmbrella(ctx, item) {
  const colours = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
  const colour = colours[Math.floor(item.hue * colours.length) % colours.length];
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.22)';
  ctx.beginPath(); ctx.ellipse(14, 9, 30, 12, 0.5, 0, Math.PI * 2); ctx.fill();
  for (let seg = 0; seg < 8; seg++) {
    ctx.fillStyle = seg % 2 ? '#fff7e6' : colour;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 32, (seg / 8) * Math.PI * 2, ((seg + 1) / 8) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#264653';
  ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRock(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  ctx.rotate(item.hue * 3);
  ctx.fillStyle = 'rgba(40, 40, 50, 0.25)';
  ctx.beginPath(); ctx.ellipse(10, 8, 30, 14, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d8590';
  ctx.beginPath();
  ctx.moveTo(-28, 12); ctx.lineTo(-16, -16); ctx.lineTo(8, -24); ctx.lineTo(28, -4); ctx.lineTo(20, 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#98a2ad';
  ctx.beginPath();
  ctx.moveTo(-16, -16); ctx.lineTo(8, -24); ctx.lineTo(10, 2); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawHut(ctx, item) {
  const roofs = ['#c1666b', '#4281a4', '#e4b363', '#6a994e'];
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  ctx.rotate(item.lean);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.28)';
  ctx.fillRect(-24, -14, 58, 46);
  ctx.fillStyle = '#f4ead5';
  ctx.fillRect(-28, -22, 56, 44);
  ctx.fillStyle = roofs[Math.floor(item.hue * roofs.length) % roofs.length];
  ctx.beginPath();
  ctx.moveTo(-34, -22); ctx.lineTo(0, -42); ctx.lineTo(34, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.fillRect(-7, 2, 14, 20);
  ctx.fillRect(-22, -8, 11, 11);
  ctx.fillRect(11, -8, 11, 11);
  ctx.restore();
}

export function drawScenery(ctx, scenery, view, now) {
  for (const item of scenery) {
    if (item.x < view.x - 90 || item.x > view.x + view.w + 90 ||
        item.y < view.y - 90 || item.y > view.y + view.h + 90) continue;
    if (item.kind === 'palm') drawPalm(ctx, item, now);
    else if (item.kind === 'umbrella') drawUmbrella(ctx, item);
    else if (item.kind === 'rock') drawRock(ctx, item);
    else drawHut(ctx, item);
  }
  drawLighthouse(ctx, now);
  drawGrandstand(ctx, now);
}

function drawLighthouse(ctx, now) {
  // Infield landmark inside the northern sweeper.
  const x = 60, y = -430;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.3)';
  ctx.beginPath(); ctx.ellipse(26, 16, 52, 20, 0.5, 0, Math.PI * 2); ctx.fill();
  for (let band = 0; band < 4; band++) {
    ctx.fillStyle = band % 2 ? '#f8f6ef' : '#d64541';
    const r = 34 - band * 4;
    ctx.beginPath(); ctx.arc(0, -band * 9, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#264653';
  ctx.beginPath(); ctx.arc(0, -38, 15, 0, Math.PI * 2); ctx.fill();
  const beam = 0.35 + 0.2 * Math.sin(now * 0.9);
  ctx.fillStyle = `rgba(255, 230, 150, ${beam})`;
  ctx.beginPath(); ctx.arc(0, -38, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGrandstand(ctx, now) {
  // Crowd stand outside the start straight, south shore.
  const s = sampleAt(START_INDEX + 6);
  const x = s.x + s.nx * (HALF_WIDTH + 150);
  const y = s.y + s.ny * (HALF_WIDTH + 150);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = 'rgba(60, 40, 20, 0.3)';
  ctx.fillRect(-158, -40, 330, 96);
  ctx.fillStyle = '#33566b';
  ctx.fillRect(-170, -52, 340, 104);
  ctx.fillStyle = '#e63b2e';
  ctx.fillRect(-170, -52, 340, 16);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET SHALLOWS GRAND PRIX', 0, -40);
  const crowd = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f4f1de', '#f78c6b'];
  for (let row = 0; row < 4; row++) {
    for (let seat = 0; seat < 34; seat++) {
      const bob = Math.sin(now * 3 + seat * 1.3 + row) * 1.6;
      ctx.fillStyle = crowd[(seat * 7 + row * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-158 + seat * 9.6, -18 + row * 17 + bob, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawBoostPads(ctx, pads, now) {
  for (const pad of pads) {
    const s = sampleAt(pad.index);
    const x = s.x + s.nx * pad.lateral * HALF_WIDTH;
    const y = s.y + s.ny * pad.lateral * HALF_WIDTH;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    const pulse = 0.75 + 0.25 * Math.sin(now * 6 + pad.index);
    ctx.fillStyle = `rgba(255, 140, 40, ${0.85 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(-34, -30); ctx.lineTo(6, -30); ctx.lineTo(38, 0); ctx.lineTo(6, 30); ctx.lineTo(-34, 30); ctx.lineTo(-8, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255, 220, 130, ${pulse})`;
    ctx.beginPath();
    ctx.moveTo(-16, -19); ctx.lineTo(4, -19); ctx.lineTo(26, 0); ctx.lineTo(4, 19); ctx.lineTo(-16, 19); ctx.lineTo(-2, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawItemBoxes(ctx, boxes, now) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(now * 2.6 + box.bob) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(30, 30, 40, 0.3)';
    ctx.beginPath(); ctx.ellipse(4, 22 - bob, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(now * 1.8 + box.bob) * 0.14);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#7fe7dc');
    grad.addColorStop(0.5, '#3fa7d6');
    grad.addColorStop(1, '#7b5ea7');
    ctx.fillStyle = grad;
    roundRect(ctx, -24, -24, 48, 48, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    roundRect(ctx, -24, -24, 48, 48, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function drawSlicks(ctx, slicks, now) {
  for (const slick of slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.rotate(slick.angle);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    grad.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
    grad.addColorStop(0.7, 'rgba(242, 193, 78, 0.85)');
    grad.addColorStop(1, 'rgba(242, 193, 78, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-9, -6, 13, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawBoomerangs(ctx, boomerangs) {
  for (const b of boomerangs) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.spin);
    ctx.strokeStyle = '#b5651d';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 17, -0.4, Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#e0a458';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, -0.4, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One kart, top-down: shadow, tyres, bodywork, seat, driver, spoiler, number.
export function drawKart(ctx, kart, now) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Long sunset shadow, offset to the south-east.
  ctx.fillStyle = 'rgba(40, 26, 18, 0.35)';
  ctx.beginPath(); ctx.ellipse(13, 12, 34, 21, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);

  const boosting = now < kart.boostUntil;
  if (boosting) {
    const flame = 26 + Math.sin(now * 40 + kart.gridSlot) * 9;
    const grad = ctx.createLinearGradient(-30, 0, -30 - flame, 0);
    grad.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 140, 40, 0.9)');
    grad.addColorStop(1, 'rgba(230, 59, 46, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-28, -9); ctx.lineTo(-30 - flame, 0); ctx.lineTo(-28, 9);
    ctx.closePath(); ctx.fill();
  }

  // Tyres (front pair steers visually).
  ctx.fillStyle = '#191c22';
  const tyre = (tx, ty, steer) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(steer);
    roundRect(ctx, -11, -6.5, 22, 13, 5);
    ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    roundRect(ctx, -5, -3, 10, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#191c22';
    ctx.restore();
  };
  tyre(21, -21, kart.steerVis * 0.42);
  tyre(21, 21, kart.steerVis * 0.42);
  tyre(-21, -22, 0);
  tyre(-21, 22, 0);

  // Body: nose cone, side pods, cockpit, rear wing.
  ctx.fillStyle = kart.racer.colour;
  ctx.beginPath();
  ctx.moveTo(38, 0);
  ctx.quadraticCurveTo(34, -13, 16, -15);
  ctx.lineTo(-8, -19);
  ctx.quadraticCurveTo(-26, -19, -28, -8);
  ctx.lineTo(-28, 8);
  ctx.quadraticCurveTo(-26, 19, -8, 19);
  ctx.lineTo(16, 15);
  ctx.quadraticCurveTo(34, 13, 38, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(36, -2);
  ctx.quadraticCurveTo(30, -11, 14, -13);
  ctx.lineTo(-6, -16);
  ctx.lineTo(-6, -7);
  ctx.lineTo(16, -5);
  ctx.quadraticCurveTo(30, -4, 36, -2);
  ctx.closePath();
  ctx.fill();
  // Racing stripe down the nose.
  ctx.fillStyle = '#fff7e0';
  ctx.fillRect(6, -4.5, 29, 9);
  ctx.fillStyle = kart.racer.colour;
  ctx.fillRect(6, -1.6, 29, 3.2);
  // Cockpit and seat.
  ctx.fillStyle = '#23262f';
  roundRect(ctx, -20, -13, 30, 26, 9);
  ctx.fill();
  // Driver: suit shoulders, arms to the wheel, helmet with stripe and visor.
  ctx.fillStyle = kart.racer.helmet;
  ctx.beginPath(); ctx.ellipse(-6, 0, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.racer.helmet;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(9, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 10); ctx.lineTo(9, 7); ctx.stroke();
  ctx.strokeStyle = '#15171c';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(11, 0, 8, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = kart.racer.helmet;
  ctx.beginPath(); ctx.arc(-8, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.racer.colour;
  ctx.fillRect(-18.5, -3, 21, 6);
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.ellipse(-1, 0, 4.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  // Rear wing on struts, with the kart number.
  ctx.fillStyle = '#23262f';
  ctx.fillRect(-34, -17, 6, 5);
  ctx.fillRect(-34, 12, 6, 5);
  ctx.fillStyle = kart.racer.colour;
  roundRect(ctx, -40, -24, 11, 48, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(-34.5, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(String(kart.gridSlot + 1), 0, 0);
  ctx.restore();

  // Shield bubble.
  if (now < kart.shieldUntil) {
    const pulse = 46 + Math.sin(now * 5 + kart.gridSlot) * 3;
    ctx.fillStyle = 'rgba(120, 210, 255, 0.20)';
    ctx.strokeStyle = 'rgba(170, 230, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-16, -20, 13, 6, -0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Name label for rivals, player gets a bouncing marker arrow instead.
  if (!kart.isPlayer) {
    ctx.save();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 26, 34, 0.55)';
    const w = ctx.measureText(kart.racer.name).width + 14;
    roundRect(ctx, kart.x - w / 2, kart.y - 58, w, 21, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(kart.racer.name, kart.x, kart.y - 47);
    ctx.restore();
  } else {
    const bob = Math.sin(now * 4.5) * 4;
    ctx.save();
    ctx.translate(kart.x, kart.y - 62 + bob);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#8a5a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(-11, -4); ctx.lineTo(-4, -4); ctx.lineTo(-4, -14);
    ctx.lineTo(4, -14); ctx.lineTo(4, -4); ctx.lineTo(11, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

// Item icon drawn inside HUD slots and above karts that hold one.
export function drawItemIcon(ctx, item, x, y, size) {
  const def = ITEM_DEFS[item];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  if (item === 'chilli') {
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(18, -6, 12, 14);
    ctx.quadraticCurveTo(8, 24, -4, 22);
    ctx.quadraticCurveTo(-16, 18, -13, 2);
    ctx.quadraticCurveTo(-11, -10, -6, -16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.ellipse(-4, 2, 4, 11, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2f7d46';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-2, -24, 6, -25); ctx.stroke();
  } else if (item === 'bubble') {
    ctx.fillStyle = 'rgba(120, 210, 255, 0.35)';
    ctx.strokeStyle = def.colour;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-7, -9, 7, 4, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(6, 7, 3, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'slick') {
    ctx.fillStyle = def.colour;
    ctx.beginPath(); ctx.ellipse(0, 6, 21, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-7, 1, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(9, -8, 6, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'boomerang') {
    ctx.rotate(-0.6);
    ctx.strokeStyle = def.colour;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 2, 17, -0.5, Math.PI * 0.9); ctx.stroke();
    ctx.strokeStyle = '#e0a458';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(2, 2, 17, -0.5, Math.PI * 0.9); ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = 1 - p.age / p.ttl;
    ctx.save();
    ctx.globalAlpha = Math.max(0, life) * (p.alpha ?? 0.7);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.grow ? 1 + p.age * 1.6 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
