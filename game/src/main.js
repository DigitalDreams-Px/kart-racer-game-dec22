// main.js — Sunset Shallows Grand Prix: boots the canvas, owns the race state
// machine (menu → countdown → racing → paused → results), steps physics and AI,
// resolves item pickups/hits, counts laps, ranks positions and drives the camera.

import { BOOST_PADS, HALF_WIDTH, SAMPLE_COUNT, buildScenery, pointAt, seededRandom } from './track.js';
import { RACERS, aiInput, collideKarts, makeKart, stepKart } from './karts.js';
import { buildItemBoxes, rollItem, updateBoomerangs, updateItemBoxes, updateSlicks } from './items.js';
import {
  drawBoostPads, drawBoomerangs, drawIslandAndTrack, drawItemBoxes, drawKart,
  drawParticles, drawScenery, drawSlicks, drawWater, makeCamera,
} from './render.js';
import {
  drawCentreMessage, drawCountdown, drawHud, drawPause, drawResults, drawTitle,
  formatTime, pauseButtons, resultsButtons, titleButtons,
} from './hud.js';
import { consumeClick, installInput, keys, mouse, pointInRect } from './input.js';
import { ensureAudio, setEngine, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // staged scenes for screenshots: title|grid|race|items|finish

const DIFFICULTIES = [
  { name: 'Chill', aiSpeed: 0.92 },
  { name: 'Club', aiSpeed: 0.99 },
  { name: 'Pro', aiSpeed: 1.05 },
];

const race = {
  state: 'menu',           // menu | countdown | racing | paused | results
  karts: [], player: null,
  boxes: [], slicks: [], boomerangs: [], particles: [],
  scenery: buildScenery(),
  camera: makeCamera(),
  now: 0, raceTime: 0, dt: 0,
  totalLaps: [1, 3, 5].includes(Number(params.get('laps'))) ? Number(params.get('laps')) : 3,
  difficultyIndex: 1,
  difficulty: DIFFICULTIES[1].aiSpeed,
  difficultyName: DIFFICULTIES[1].name,
  playerProgress: 0,
  countdownEndsAt: 0, lastCountdownShown: 4,
  message: null,
  muted: false,
  rand: seededRandom((Date.now() % 2147483647) || 7),
  confettiAt: 0,
};

function announce(text, sub, colour, seconds = 2.2) {
  race.message = { text, sub, colour, until: race.now + seconds };
  statusEl.textContent = sub ? `${text} ${sub}` : text;
}

function resetRace() {
  race.karts = RACERS.map((racer, i) => makeKart(racer, i, i === 0));
  race.player = race.karts[0];
  race.boxes = buildItemBoxes();
  race.slicks = [];
  race.boomerangs = [];
  race.particles = [];
  race.raceTime = 0;
  race.message = null;
  race.difficulty = DIFFICULTIES[race.difficultyIndex].aiSpeed;
  race.difficultyName = DIFFICULTIES[race.difficultyIndex].name;
  updatePositions();
  snapCameraToPlayer();
}

function startCountdown() {
  ensureAudio();
  resetRace();
  race.state = 'countdown';
  race.countdownEndsAt = race.now + 3.6;
  race.lastCountdownShown = 4;
  statusEl.textContent = 'On the grid. Countdown starting.';
}

function snapCameraToPlayer() {
  race.camera.x = race.player.x;
  race.camera.y = race.player.y;
  race.camera.zoom = cameraZoom();
}

function cameraZoom() {
  // Show roughly 1250 world units across on a 1280-wide canvas.
  return Math.max(0.62, Math.min(1.25, canvas.width / 1280));
}

function updatePositions() {
  const ordered = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ordered.forEach((kart, i) => { kart.position = i + 1; });
  race.playerProgress = race.player.progress;
}

function spawnParticles(x, y, count, colour, speed, ttl, size, grow = false) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    race.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      age: 0, ttl: ttl * (0.6 + Math.random() * 0.7),
      size: size * (0.6 + Math.random() * 0.9), colour, grow, alpha: 0.75,
    });
  }
  if (race.particles.length > 700) race.particles.splice(0, race.particles.length - 700);
}

function spinKart(kart, source) {
  if (race.now < kart.shieldUntil) {
    kart.shieldUntil = 0;
    spawnParticles(kart.x, kart.y, 18, '#aee6ff', 190, 0.6, 6);
    if (kart.isPlayer) { announce('SHIELD SAVED YOU!', 'The bubble popped instead', '#aee6ff', 1.6); sfx.shield(); }
    return;
  }
  if (race.now < kart.spinUntil) return;
  kart.spinUntil = race.now + 1.15;
  kart.spinDir = Math.random() < 0.5 ? -1 : 1;
  kart.vx *= 0.35; kart.vy *= 0.35;
  spawnParticles(kart.x, kart.y, 16, '#ffe9a8', 170, 0.7, 6);
  if (kart.isPlayer) { announce('SPUN OUT!', source || '', '#f0523f', 1.6); sfx.spin(); race.camera.shake = 9; }
  else if (source === 'your boomerang') announce('DIRECT HIT!', `${kart.racer.name} spins!`, '#ffd23f', 1.6);
}

function useItem(kart) {
  if (!kart.item || race.now < kart.itemRolledAt || kart.finished) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'chilli') {
    kart.boostUntil = Math.max(kart.boostUntil, race.now + 1.7);
    spawnParticles(kart.x, kart.y, 20, '#ff8c28', 220, 0.55, 7);
    if (kart.isPlayer) sfx.boost();
  } else if (item === 'bubble') {
    kart.shieldUntil = race.now + 14;
    if (kart.isPlayer) sfx.shield();
  } else if (item === 'slick') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 46,
      y: kart.y - Math.sin(kart.angle) * 46,
      angle: kart.angle, bornAt: race.now, owner: kart, armedAt: race.now + 0.8,
    });
    if (kart.isPlayer) sfx.slick();
  } else if (item === 'boomerang') {
    race.boomerangs.push({
      x: kart.x + Math.cos(kart.angle) * 44,
      y: kart.y + Math.sin(kart.angle) * 44,
      angle: kart.angle, speed: Math.max(640, kart.speed + 330),
      spin: 0, age: 0, owner: kart,
    });
    if (kart.isPlayer) sfx.throwItem();
  }
}

function checkPickupsAndHazards() {
  for (const kart of race.karts) {
    if (kart.finished) continue;
    // Item boxes.
    if (!kart.item) {
      for (const box of race.boxes) {
        if (!box.active) continue;
        if (Math.hypot(kart.x - box.x, kart.y - box.y) < 46) {
          box.active = false;
          box.respawnAt = race.now + 7;
          kart.item = rollItem(kart.position, race.karts.length, race.rand);
          kart.itemRolledAt = race.now + 0.85;   // slot-machine roll before use
          spawnParticles(box.x, box.y, 14, '#7fe7dc', 160, 0.55, 6);
          if (kart.isPlayer) sfx.pickup();
          if (!kart.isPlayer) kart.aiItemAt = race.now + 1.5 + race.rand() * 5;
          break;
        }
      }
    }
    // Boost pads.
    for (const pad of BOOST_PADS) {
      const spot = pointAt(pad.index, pad.lateral);
      if (Math.hypot(kart.x - spot.x, kart.y - spot.y) < 52 && race.now >= kart.boostUntil) {
        kart.boostUntil = race.now + 1.15;
        spawnParticles(kart.x, kart.y, 12, '#ffb347', 200, 0.45, 6);
        if (kart.isPlayer) sfx.boost();
      }
    }
    // Slicks.
    for (let i = race.slicks.length - 1; i >= 0; i--) {
      const slick = race.slicks[i];
      if (race.now < slick.armedAt && slick.owner === kart) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 40) {
        race.slicks.splice(i, 1);
        spinKart(kart, kart.isPlayer ? 'You hit a sunscreen slick' : undefined);
      }
    }
    // Boomerangs.
    for (let i = race.boomerangs.length - 1; i >= 0; i--) {
      const b = race.boomerangs[i];
      if (b.owner === kart) continue;
      if (Math.hypot(kart.x - b.x, kart.y - b.y) < 42) {
        race.boomerangs.splice(i, 1);
        spinKart(kart, b.owner.isPlayer ? 'your boomerang' : kart.isPlayer ? `Hit by ${b.owner.racer.name}'s boomerang` : undefined);
      }
    }
  }
}

function checkLaps(kart) {
  // progress counts samples past the start line; a lap is SAMPLE_COUNT samples.
  const lapNow = Math.floor(kart.progress / SAMPLE_COUNT) + 1;
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = race.raceTime - kart.lapStartAt;
    if (kart.lap >= 1 && lapTime > 8) {
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStartAt = race.raceTime;
    kart.lap = lapNow;
    if (lapNow > race.totalLaps) {
      kart.finished = true;
      kart.finishTime = race.raceTime;
      updatePositions();
      if (kart.isPlayer) finishRace();
      else announce(`${kart.racer.name} FINISHED`, '', '#ffffff', 1.8);
    } else if (kart.isPlayer) {
      if (lapNow === race.totalLaps && race.totalLaps > 1) {
        announce('FINAL LAP!', 'Bring it home', '#ffd23f', 2.4);
        sfx.finalLap();
      } else {
        announce(`LAP ${lapNow}`, kart.lastLap ? `last lap ${formatTime(kart.lastLap)}` : '', '#ffffff', 2);
        sfx.lap();
      }
    }
  }
}

function finishRace() {
  race.state = 'results';
  race.confettiAt = race.now;
  sfx.finish();
  const ordinal = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][race.player.position - 1];
  statusEl.textContent = `Finished ${ordinal} in ${formatTime(race.player.finishTime)}.`;
  // Rivals still out get projected finish times so the standings read complete.
  for (const kart of race.karts) {
    if (!kart.finished) {
      const remaining = race.totalLaps * SAMPLE_COUNT - kart.progress;
      kart.finishTime = race.raceTime + Math.max(1.5, remaining / 21);
      kart.projected = true;
    }
  }
  updatePositions();
}

function playerInput() {
  return {
    throttle: (keys.up ? 1 : 0) + (keys.down ? -1 : 0),
    steer: (keys.right ? 1 : 0) + (keys.left ? -1 : 0),
    drift: keys.drift,
  };
}

function stepRace(dt) {
  race.dt = dt;
  race.raceTime += dt;
  for (const kart of race.karts) {
    if (kart.finished && !kart.projected) {
      // Winners coast to a stop past the line.
      stepKart(kart, { throttle: 0, steer: 0, drift: false }, dt, race);
      continue;
    }
    const input = kart.isPlayer ? playerInput() : aiInput(kart, race);
    const wasDrifting = kart.drifting;
    stepKart(kart, input, dt, race);
    if (kart.isPlayer && !wasDrifting && kart.driftBoostedAt === race.now) sfx.driftBoost();
    if (kart.drifting && kart.speed > 300) {
      spawnParticles(
        kart.x - Math.cos(kart.angle) * 22, kart.y - Math.sin(kart.angle) * 22,
        2, kart.driftCharge > 0.55 ? '#ffb347' : '#e8e4da', 60, 0.65, 8, true,
      );
    }
    if (kart.offTrack && kart.speed > 180) {
      spawnParticles(kart.x, kart.y, 2, '#e8c98f', 90, 0.6, 7, true);
    }
    if (!kart.isPlayer && kart.item && race.now >= kart.aiItemAt && race.now >= kart.itemRolledAt) {
      useItem(kart);
    }
    checkLaps(kart);
    if (race.state !== 'racing') return; // player just finished mid-step
  }
  collideKarts(race.karts, race.now);
  checkPickupsAndHazards();
  updateItemBoxes(race.boxes, race.now);
  updateSlicks(race.slicks, dt, race.now);
  updateBoomerangs(race.boomerangs, race.karts, dt);
  updatePositions();
}

function stepParticles(dt) {
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2.2 * dt);
    p.vy *= Math.exp(-2.2 * dt);
    if (p.age >= p.ttl) race.particles.splice(i, 1);
  }
}

function updateCamera(dt) {
  const cam = race.camera;
  if (race.state === 'menu') {
    // Slow orbit over the whole island behind the title.
    const t = race.now * 0.05;
    cam.x = Math.cos(t) * 260;
    cam.y = Math.sin(t * 0.8) * 160 - 40;
    cam.zoom = Math.min(canvas.width / 3050, canvas.height / 2150);
    return;
  }
  const player = race.player;
  const lookX = player.x + player.vx * 0.32;
  const lookY = player.y + player.vy * 0.32;
  const blend = 1 - Math.exp(-4.2 * dt);
  cam.x += (lookX - cam.x) * blend;
  cam.y += (lookY - cam.y) * blend;
  const targetZoom = cameraZoom() * (race.now < player.boostUntil ? 0.92 : 1);
  cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-2.5 * dt));
  cam.shake *= Math.exp(-7 * dt);
}

function drawWorld() {
  const cam = race.camera;
  const shakeX = (Math.random() - 0.5) * cam.shake;
  const shakeY = (Math.random() - 0.5) * cam.shake;
  ctx.save();
  ctx.translate(canvas.width / 2 + shakeX, canvas.height / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const view = {
    x: cam.x - canvas.width / 2 / cam.zoom - 80,
    y: cam.y - canvas.height / 2 / cam.zoom - 80,
    w: canvas.width / cam.zoom + 160,
    h: canvas.height / cam.zoom + 160,
  };
  drawWater(ctx, view, race.now);
  drawIslandAndTrack(ctx, race.now);
  drawBoostPads(ctx, BOOST_PADS, race.now);
  drawSlicks(ctx, race.slicks, race.now);
  drawItemBoxes(ctx, race.boxes, race.now);
  drawScenery(ctx, race.scenery, view, race.now);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, race.now);
  drawBoomerangs(ctx, race.boomerangs);
  drawParticles(ctx, race.particles);
  ctx.restore();
}

function drawConfetti() {
  if (race.state !== 'results') return;
  const colours = ['#ffd23f', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b'];
  for (let i = 0; i < 90; i++) {
    const seed = i * 137.5;
    const x = ((seed * 7.3) % canvas.width + Math.sin(race.now * 2 + seed) * 26 + canvas.width) % canvas.width;
    const y = ((seed * 3.1 + (race.now - race.confettiAt) * (90 + (i % 5) * 26)) % (canvas.height + 40)) - 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(race.now * 3 + seed);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
}

function handleClick() {
  ensureAudio();
  const w = canvas.width, h = canvas.height;
  if (race.state === 'menu') {
    const buttons = titleButtons(w, h);
    if (pointInRect(mouse.x, mouse.y, buttons.start)) { sfx.click(); startCountdown(); }
    else if (pointInRect(mouse.x, mouse.y, buttons.laps)) {
      race.totalLaps = race.totalLaps === 3 ? 5 : race.totalLaps === 5 ? 1 : 3;
      sfx.click();
    } else if (pointInRect(mouse.x, mouse.y, buttons.difficulty)) {
      race.difficultyIndex = (race.difficultyIndex + 1) % DIFFICULTIES.length;
      race.difficultyName = DIFFICULTIES[race.difficultyIndex].name;
      sfx.click();
    }
  } else if (race.state === 'paused') {
    const buttons = pauseButtons(w, h);
    if (pointInRect(mouse.x, mouse.y, buttons.resume)) race.state = 'racing';
    else if (pointInRect(mouse.x, mouse.y, buttons.restart)) startCountdown();
    else if (pointInRect(mouse.x, mouse.y, buttons.quit)) { race.state = 'menu'; resetRace(); }
  } else if (race.state === 'results') {
    const buttons = resultsButtons(w, h);
    if (pointInRect(mouse.x, mouse.y, buttons.again)) startCountdown();
    else if (pointInRect(mouse.x, mouse.y, buttons.menu)) { race.state = 'menu'; resetRace(); }
  }
}

function handleAction(action) {
  if (action === 'click') return; // clicks are read in the frame loop with the menu state
  ensureAudio();
  if (action === 'item' && race.state === 'racing') useItem(race.player);
  if (action === 'confirm' && race.state === 'menu') startCountdown();
  if (action === 'pause') {
    if (race.state === 'racing') race.state = 'paused';
    else if (race.state === 'paused') race.state = 'racing';
  }
  if (action === 'mute') race.muted = toggleMute();
  if (action === 'restart' && (race.state === 'paused' || race.state === 'results')) startCountdown();
}

// Staged scenes for screenshots (?shot=...): real game state, posed mid-action.
function stageShot(name) {
  resetRace();
  race.frozen = true; // posed scene: animation lives, physics holds the pose
  const place = (kart, index, lateral, progress, speed) => {
    const spot = pointAt(index, lateral);
    kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle;
    kart.vx = Math.cos(spot.angle) * speed;
    kart.vy = Math.sin(spot.angle) * speed;
    kart.speed = speed;
    kart.sampleIndex = ((index % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
    kart.progress = progress;
  };
  if (name === 'grid') {
    race.state = 'countdown';
    race.countdownEndsAt = race.now + 2.4;
    race.lastCountdownShown = 3;
    snapCameraToPlayer();
    race.camera.x -= 170; // frame the whole grid, not just pole position
    race.camera.zoom *= 0.88;
    return;
  }
  if (name === 'race' || name === 'items') {
    race.state = 'racing';
    race.raceTime = 30.6;
    // Player mid-pack on the beach straight, lap 2, boosting, chilli in hand,
    // item boxes ahead and rivals all around — the whole game in one frame.
    const base = name === 'race' ? 205 : 812;
    place(race.karts[1], base + 58, -0.35, SAMPLE_COUNT + 58, 520);
    place(race.karts[2], base + 44, 0.42, SAMPLE_COUNT + 44, 505);
    place(race.player, base + 30, -0.08, SAMPLE_COUNT + 30, 545);
    place(race.karts[3], base + 16, 0.5, SAMPLE_COUNT + 16, 495);
    place(race.karts[4], base + 4, -0.55, SAMPLE_COUNT + 4, 480);
    place(race.karts[5], base - 12, 0.25, SAMPLE_COUNT - 12, 465);
    place(race.karts[6], base - 28, -0.3, SAMPLE_COUNT - 28, 450);
    place(race.karts[7], base - 44, 0.45, SAMPLE_COUNT - 44, 435);
    for (const kart of race.karts) { kart.lap = 2; kart.lapStartAt = 9.2; kart.bestLap = 21.4; }
    race.player.item = name === 'items' ? 'boomerang' : 'chilli';
    race.player.itemRolledAt = 0;
    race.player.boostUntil = race.now + 1.4;
    race.karts[2].shieldUntil = race.now + 9;
    race.slicks.push({ x: race.player.x - 150, y: race.player.y + 58, angle: 0.2, bornAt: race.now, owner: race.karts[3], armedAt: 0 });
    race.boomerangs.push({
      x: race.player.x + 190, y: race.player.y - 46, angle: 0.1,
      speed: 700, spin: 1.2, age: 0.4, owner: race.player,
    });
    if (name === 'items') {
      // Final-lap variant: different lap, clock and held item from the cover.
      race.raceTime = 52.6;
      for (const kart of race.karts) kart.lap = 3;
      announce('FINAL LAP!', 'Bring it home', '#ffd23f', 30);
    } else {
      announce('LAP 2', 'last lap 0:21.4', '#ffffff', 30);
    }
    updatePositions();
    snapCameraToPlayer();
    return;
  }
  if (name === 'finish') {
    race.state = 'results';
    race.raceTime = 64.4;
    race.confettiAt = race.now - 0.8;
    const times = [64.4, 66.1, 67.8, 70.2, 72.5, 75.9, 79.3, 83.6];
    race.karts.forEach((kart, i) => {
      place(kart, 205 - i * 16, i % 2 ? 0.4 : -0.4, race.totalLaps * SAMPLE_COUNT + 20 - i * 8, 300 - i * 22);
      kart.lap = race.totalLaps + 1;
      kart.finished = true;
      kart.finishTime = times[i];
      kart.bestLap = 20.9 + i * 0.8;
    });
    updatePositions();
    snapCameraToPlayer();
    return;
  }
  race.state = 'menu';
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

installInput(canvas, handleAction);
resetRace();
if (SHOT) stageShot(SHOT);

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  race.now += dt;

  if (consumeClick()) handleClick();

  if (race.frozen) {
    // Screenshot pose: keep timers pinned so the staged scene holds still.
    race.countdownEndsAt = race.now + 2.4;
    if (race.message) race.message.until = race.now + 5;
    if (race.player) race.player.boostUntil = Math.max(race.player.boostUntil, race.now + 0.5);
  } else if (race.state === 'countdown') {
    const remain = race.countdownEndsAt - race.now;
    const shown = remain > 2.6 ? 3 : remain > 1.6 ? 2 : remain > 0.6 ? 1 : 0;
    if (shown !== race.lastCountdownShown) {
      race.lastCountdownShown = shown;
      sfx.countdownBeep(shown === 0);
      if (shown === 0) announce('GO!', '', '#06d6a0', 1.1);
    }
    if (remain <= 0) {
      race.state = 'racing';
      for (const kart of race.karts) kart.lapStartAt = 0;
    }
  } else if (race.state === 'racing') {
    // Fixed sub-steps keep physics stable at any refresh rate.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < steps && race.state === 'racing'; i++) stepRace(dt / steps);
  } else if (race.state === 'results') {
    race.dt = dt;
    for (const kart of race.karts) {
      if (!kart.projected) stepKart(kart, aiInput(kart, race), dt, race);
    }
    updatePositions();
  }
  stepParticles(dt);
  if (!race.frozen || race.state === 'menu') updateCamera(dt);
  setEngine(
    race.player ? Math.min(1, race.player.speed / 700) : 0,
    race.player && race.now < race.player.boostUntil,
    race.state === 'racing' || race.state === 'countdown',
  );

  drawWorld();
  const w = canvas.width, h = canvas.height;
  if (race.state === 'menu') drawTitle(ctx, w, h, race, race.now);
  else if (race.state === 'countdown') {
    drawHud(ctx, w, h, race, race.now);
    const remain = race.countdownEndsAt - race.now;
    drawCountdown(ctx, w, h, remain > 2.6 ? 3 : remain > 1.6 ? 2 : remain > 0.6 ? 1 : 0);
  } else if (race.state === 'racing') {
    drawHud(ctx, w, h, race, race.now);
    drawCentreMessage(ctx, w, h, race.message, race.now);
  } else if (race.state === 'paused') {
    drawHud(ctx, w, h, race, race.now);
    drawPause(ctx, w, h);
  } else if (race.state === 'results') {
    drawConfetti();
    drawResults(ctx, w, h, race, race.now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Read-only handle for play-testing tools (state inspection, no cheats).
window.__sunsetShallows = { race, startCountdown, pointAt };
