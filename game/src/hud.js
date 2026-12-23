// hud.js — everything drawn over the world: lap counter, position tower, race
// timer, item slot, speedometer, minimap, countdown and centre messages, plus
// the title menu, pause panel and results standings with mouse buttons.

import { CENTRELINE } from './track.js';
import { ITEM_DEFS } from './items.js';
import { drawItemIcon, roundRect } from './render.js';
import { mouse, pointInRect } from './input.js';

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save();
  ctx.fillStyle = `rgba(16, 28, 38, ${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

export function drawButton(ctx, rect, label, primary = false) {
  const hover = pointInRect(mouse.x, mouse.y, rect);
  ctx.save();
  ctx.fillStyle = primary ? (hover ? '#f0523f' : '#e63b2e') : (hover ? 'rgba(60, 90, 110, 0.95)' : 'rgba(28, 48, 62, 0.92)');
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = hover ? '#ffd23f' : 'rgba(255,240,200,0.5)';
  ctx.lineWidth = hover ? 3 : 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
  return hover;
}

export function titleButtons(w, h) {
  return {
    start: { x: w / 2 - 170, y: h * 0.58, w: 340, h: 64 },
    laps: { x: w / 2 - 170, y: h * 0.58 + 80, w: 164, h: 52 },
    difficulty: { x: w / 2 + 6, y: h * 0.58 + 80, w: 164, h: 52 },
  };
}

export function drawTitle(ctx, w, h, race, now) {
  // Warm vignette so the menu reads over the living track behind it.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(20, 30, 60, 0.42)');
  grad.addColorStop(0.5, 'rgba(20, 30, 60, 0.08)');
  grad.addColorStop(1, 'rgba(30, 20, 40, 0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(90, 30, 10, 0.55)';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('SUNSET SHALLOWS', w / 2 + 4, h * 0.2 + 5);
  const titleGrad = ctx.createLinearGradient(0, h * 0.2 - 70, 0, h * 0.2 + 30);
  titleGrad.addColorStop(0, '#ffe9a8');
  titleGrad.addColorStop(0.55, '#ffb347');
  titleGrad.addColorStop(1, '#f0523f');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SUNSET SHALLOWS', w / 2, h * 0.2);
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('G R A N D   P R I X', w / 2, h * 0.2 + 62);
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText('Eight karts. One golden-hour beach circuit. Items, drifts and a finish worth crossing first.', w / 2, h * 0.2 + 102);
  ctx.restore();

  const buttons = titleButtons(w, h);
  drawButton(ctx, buttons.start, 'START RACE', true);
  drawButton(ctx, buttons.laps, `${race.totalLaps} LAPS`);
  drawButton(ctx, buttons.difficulty, race.difficultyName.toUpperCase());

  panel(ctx, w / 2 - 430, h - 118, 860, 92, 0.55);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Drive: ↑ ↓ ← → or WASD    Drift: SPACE (release for boost)    Item: E', w / 2, h - 84);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Pause: P    Mute: M    Grab ? boxes for a Turbo Chilli, Bubble Shield, Sunscreen Slick or Boomerang', w / 2, h - 52);
  ctx.restore();
}

export function drawCountdown(ctx, w, h, value) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = value > 0 ? String(value) : 'GO!';
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20, 20, 30, 0.45)';
  ctx.fillText(label, w / 2 + 5, h * 0.38 + 6);
  ctx.fillStyle = value > 0 ? '#ffd23f' : '#06d6a0';
  ctx.fillText(label, w / 2, h * 0.38);
  ctx.font = '700 26px system-ui, sans-serif';
  const sub = value > 0 ? 'On the grid — hold ↑ to rev…' : 'Cross the finish first!';
  const subW = ctx.measureText(sub).width + 44;
  ctx.fillStyle = 'rgba(16, 28, 38, 0.72)';
  roundRect(ctx, w / 2 - subW / 2, h * 0.38 + 84, subW, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sub, w / 2, h * 0.38 + 108);
  ctx.restore();
}

export function drawCentreMessage(ctx, w, h, message, now) {
  if (!message || now > message.until) return;
  const remain = message.until - now;
  const alpha = Math.min(1, remain / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20, 20, 30, 0.5)';
  ctx.fillText(message.text, w / 2 + 3, h * 0.24 + 4);
  ctx.fillStyle = message.colour || '#ffffff';
  ctx.fillText(message.text, w / 2, h * 0.24);
  if (message.sub) {
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(message.sub, w / 2, h * 0.24 + 52);
  }
  ctx.restore();
}

function drawMinimap(ctx, race, x, y, size) {
  panel(ctx, x, y, size, size * 0.78, 0.55);
  // World bounds of the circuit, padded.
  const minX = -1350, maxX = 1350, minY = -980, maxY = 880;
  const sx = (wx) => x + 14 + ((wx - minX) / (maxX - minX)) * (size - 28);
  const sy = (wy) => y + 12 + ((wy - minY) / (maxY - minY)) * (size * 0.78 - 24);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#3c414d';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.racer.colour;
    ctx.strokeStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, w, h, race, now) {
  const player = race.player;
  // Top-left: lap counter and position, big enough to read at a glance.
  panel(ctx, 18, 16, 252, 104);
  ctx.save();
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${Math.min(player.lap, race.totalLaps)}/${race.totalLaps}`, 36, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  const ordinal = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][player.position - 1];
  ctx.fillText(`${ordinal} of ${race.karts.length}`, 36, 96);
  ctx.restore();

  // Position tower under it.
  panel(ctx, 18, 132, 196, 26 + race.karts.length * 27, 0.5);
  ctx.save();
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const ordered = [...race.karts].sort((a, b) => a.position - b.position);
  ordered.forEach((kart, i) => {
    const y = 152 + i * 27;
    ctx.fillStyle = kart.racer.colour;
    ctx.beginPath(); ctx.arc(40, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${kart.position}. ${kart.racer.name}${kart.finished ? ' ✓' : ''}`, 56, y);
  });
  ctx.restore();

  // Top-centre: race clock and best lap.
  panel(ctx, w / 2 - 130, 16, 260, 66, 0.5);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceTime), w / 2, 46);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(player.bestLap ? `best lap ${formatTime(player.bestLap)}` : 'best lap --:--.-', w / 2, 70);
  ctx.restore();

  drawMinimap(ctx, race, w - 248, 16, 230);

  // Bottom-left: held item slot.
  panel(ctx, 18, h - 132, 216, 114, 0.6);
  ctx.save();
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM', 126, h - 112);
  if (player.item) {
    const ready = now >= player.itemRolledAt;
    ctx.globalAlpha = ready ? 1 : 0.45;
    drawItemIcon(ctx, player.item, 80, h - 66, 62);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ITEM_DEFS[player.item].name, 118, h - 76);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(ready ? ITEM_DEFS[player.item].hint : 'rolling…', 118, h - 50);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('drive through a ? box', 126, h - 64);
  }
  ctx.restore();

  // Bottom-right: speedometer arc and drift charge.
  const cx = w - 118, cy = h - 104, radius = 78;
  panel(ctx, w - 226, h - 196, 208, 178, 0.5);
  ctx.save();
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, radius, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  const speed01 = Math.min(1, player.speed / 800);
  ctx.strokeStyle = now < player.boostUntil ? '#ff8c28' : '#06d6a0';
  ctx.beginPath(); ctx.arc(cx, cy, radius, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * speed01)); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(player.speed * 0.22)), cx, cy + 8);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText('km/h', cx, cy + 34);
  if (player.driftCharge > 0.08 || player.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, cx - 64, cy + 52, 128, 12, 6); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.55 ? '#ff8c28' : '#3fa7d6';
    roundRect(ctx, cx - 64, cy + 52, 128 * Math.min(1, player.driftCharge / 1.1), 12, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(player.driftCharge > 0.55 ? 'RELEASE FOR BOOST!' : 'DRIFTING…', cx, cy + 80);
  }
  ctx.restore();

  if (race.muted) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('muted (M)', w - 22, h - 206);
    ctx.restore();
  }
}

export function pauseButtons(w, h) {
  return {
    resume: { x: w / 2 - 150, y: h / 2 - 30, w: 300, h: 58 },
    restart: { x: w / 2 - 150, y: h / 2 + 44, w: 300, h: 58 },
    quit: { x: w / 2 - 150, y: h / 2 + 118, w: 300, h: 58 },
  };
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(10, 20, 30, 0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 230, h / 2 - 170, 460, 380, 0.85);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', w / 2, h / 2 - 104);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText('↑↓←→ / WASD drive · SPACE drift · E item', w / 2, h / 2 - 64);
  ctx.restore();
  const buttons = pauseButtons(w, h);
  drawButton(ctx, buttons.resume, 'RESUME', true);
  drawButton(ctx, buttons.restart, 'RESTART RACE');
  drawButton(ctx, buttons.quit, 'QUIT TO MENU');
}

export function resultsButtons(w, h) {
  return {
    again: { x: w / 2 - 320, y: h - 108, w: 300, h: 60 },
    menu: { x: w / 2 + 20, y: h - 108, w: 300, h: 60 },
  };
}

export function drawResults(ctx, w, h, race, now) {
  ctx.fillStyle = 'rgba(12, 22, 36, 0.45)';
  ctx.fillRect(0, 0, w, h);
  const player = race.player;
  const won = player.position === 1;
  panel(ctx, w / 2 - 330, 64, 660, h - 210, 0.88);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = won ? '#ffd23f' : '#ffffff';
  ctx.fillText(won ? '🏆 YOU WIN!' : `FINISHED ${['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][player.position - 1]}`, w / 2, 138);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText(won ? 'First across the line at Sunset Shallows — champion of the golden hour!' :
    'The chequered flag is out. One more race?', w / 2, 172);
  ctx.restore();

  const ordered = [...race.karts].sort((a, b) => a.position - b.position);
  ctx.save();
  ctx.textBaseline = 'middle';
  ordered.forEach((kart, i) => {
    const y = 222 + i * 46;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255, 210, 63, 0.22)';
      roundRect(ctx, w / 2 - 296, y - 21, 592, 42, 10);
      ctx.fill();
    }
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(`${i + 1}`, w / 2 - 238, y);
    ctx.fillStyle = kart.racer.colour;
    ctx.beginPath(); ctx.arc(w / 2 - 208, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.racer.helmet;
    ctx.beginPath(); ctx.arc(w / 2 - 208, y, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(kart.racer.name, w / 2 - 182, y);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime !== null ? formatTime(kart.finishTime) : 'racing…', w / 2 + 282, y);
  });
  ctx.restore();

  const buttons = resultsButtons(w, h);
  drawButton(ctx, buttons.again, 'RACE AGAIN', true);
  drawButton(ctx, buttons.menu, 'MAIN MENU');
}
