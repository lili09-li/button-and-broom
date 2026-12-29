// Button & Broom: Granite Curling — match state, input and turn flow.
// Four ends against Mara the Skip: aim with the mouse, set the turn with
// A/D, hold and release to throw, then sweep your stone home.
import { W, H, SHEET, TEAMS, ENDS, STONES_PER_END, powerToSpeed } from './config.js';
import { stepWorld, anyMoving, settle, scoreEnd, simulatePath, speedOf, distToButton, inHouse } from './physics.js';
import { chooseShot } from './ai.js';
import { draw } from './render.js';
import { makeRng } from './rng.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 1);
const rng = makeRng(shotMode ? seed * 7919 + 13 : (Date.now() % 2147483647));

let nextStoneId = 1;
function newMatch() {
  return {
    mode: 'title', time: 0, timer: 0,
    end: 1, scores: [0, 0],
    endScores: [Array(ENDS).fill(null), Array(ENDS).fill(null)],
    hammer: 0, thrower: 1, thrown: [0, 0],
    stones: [], deliveredId: -1,
    aimAngle: 0, aimOffset: 0, spin: 0.55, power: 0.39,
    chargePower: 0, chargeDir: 1, aimPath: null,
    trail: [], particles: [], broom: { x: 0, y: 0, angle: 0, active: false },
    sweepLevel: 0, sweeping: false, wiggleTimer: 0,
    message: 'You hold the hammer in the first end.',
    banner: null, countingIds: [], muted: false,
    aiShot: null, lastCounting: null,
  };
}
let state = newMatch();

const mouse = { x: SHEET.houseX, y: SHEET.houseY, down: false, lastX: 0, lastY: 0, speed: 0 };
const keys = new Set();

function say(message) {
  state.message = message;
  if (statusEl) statusEl.textContent = message;
}

function countingText() {
  const live = state.stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return 'House is empty.';
  const team = live[0].team;
  let n = 0;
  for (const s of live) { if (s.team !== team) break; n++; }
  return team === 0
    ? `You are counting ${n}. Protect it or add another.`
    : `Mara is counting ${n}. Draw inside or take hers out.`;
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.trail = [];
  state.particles = [];
  state.countingIds = [];
  state.banner = null;
  state.deliveredId = -1;
  state.thrower = 1 - state.hammer;
  beginTurn();
}

function beginTurn() {
  state.broom.active = false;
  state.sweeping = false;
  state.sweepLevel = 0;
  if (state.thrower === 0) {
    state.mode = 'aim';
    state.aimOffset = 0;
    say(`${countingText()} Aim, set the turn, hold to throw.`);
  } else {
    state.mode = 'aiThink';
    state.timer = 0.85;
    say('Mara is reading the house…');
  }
  updateAimPath();
}

function updateAimPath() {
  if (state.mode === 'aiAim' && state.aiShot) {
    state.aimPath = simulatePath(state.aiShot.angle, state.aiShot.power, state.aiShot.spin, state.stones, powerToSpeed);
  } else if (state.mode === 'aim' || state.mode === 'charge') {
    const power = state.mode === 'charge' ? state.chargePower : state.power;
    state.aimPath = simulatePath(state.aimAngle + state.aimOffset, power, state.spin, state.stones, powerToSpeed);
  } else {
    state.aimPath = null;
  }
}

function throwStone(team, angle, power, spin) {
  const speed = powerToSpeed(power);
  const stone = {
    id: nextStoneId++, team, out: false, touched: false,
    x: SHEET.hackX, y: SHEET.hackY,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    spin, angle: angle,
  };
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.thrown[team]++;
  state.trail = [];
  state.mode = 'slide';
  state.aimPath = null;
  audio.releaseWhoosh();
  say(team === 0
    ? 'Away she goes — hold mouse or SPACE to sweep!'
    : `Mara delivers. ${state.aiShot ? state.aiShot.call : ''}`);
}

function finishSlide() {
  settle(state.stones, state.deliveredId);
  state.broom.active = false;
  state.sweeping = false;
  audio.setRumble(0); audio.setSweep(0);
  const done = state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END;
  if (done) { scoreTheEnd(); return; }
  state.thrower = 1 - state.thrower;
  beginTurn();
}

function scoreTheEnd() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting;
  state.endScores[0][state.end - 1] = result.team === 0 ? result.points : 0;
  state.endScores[1][state.end - 1] = result.team === 1 ? result.points : 0;
  if (result.team >= 0) {
    state.scores[result.team] += result.points;
    state.hammer = 1 - result.team; // scoring team gives up the hammer
  }
  state.mode = 'endBanner';
  const title = result.team === -1 ? 'Blank end'
    : result.team === 0 ? `You score ${result.points}!` : `Mara scores ${result.points}`;
  const last = state.end >= ENDS;
  state.banner = {
    title,
    sub: `End ${state.end} · You ${state.scores[0]} — ${state.scores[1]} Mara · ${last ? 'click for the result' : 'click for the next end'}`,
  };
  say(`${title}. ${state.banner.sub}`);
  audio.chime(result.team === 0);
}

function advanceAfterEnd() {
  state.banner = null;
  state.countingIds = [];
  if (state.end >= ENDS) {
    state.mode = 'matchEnd';
    const [a, b] = state.scores;
    state.banner = {
      title: a > b ? 'You win the match!' : a < b ? 'Mara wins the match' : 'An honourable draw',
      sub: `Final score · You ${a} — ${b} Mara · press R to play again`,
    };
    say(state.banner.title);
    audio.chime(a >= b);
  } else {
    state.end++;
    startEnd();
  }
}

function restart() {
  const muted = state.muted;
  state = newMatch();
  state.muted = muted;
  state.mode = 'aim';
  state.thrower = 1 - state.hammer;
  beginTurn();
  say('New match. You hold the hammer — Mara throws first.');
}

// ---- deterministic screenshot scenes (?shot=start|play|sweep|end&seed=n) ----
function demoStone(team, x, y, angle = 0.4) {
  return { id: nextStoneId++, team, out: false, touched: true, x, y, vx: 0, vy: 0, spin: 0, angle };
}
function trailTo(x, y, bend = 46) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push({
      x: SHEET.hackX + (x - SHEET.hackX) * t,
      y: SHEET.hackY + (y - SHEET.hackY) * t - Math.sin(t * Math.PI) * bend * (1 - t * 0.4),
    });
  }
  return pts;
}
function setupShot(name) {
  state = newMatch();
  state.time = 1.25;
  state.end = 2;
  state.scores = [1, 0];
  state.endScores = [[1, null, null, null], [0, null, null, null]];
  state.hammer = 0;
  if (name === 'start') {
    state.mode = 'title';
    state.thrown = [4, 4];
    state.thrower = 0;
    state.stones = [
      demoStone(0, 744, 340, 0.5), demoStone(1, 774, 384, 2.2),
      demoStone(0, 712, 396, 1.1), demoStone(1, 652, 314, 2.8),
      demoStone(0, 668, 406, 0.2), demoStone(1, 808, 332, 1.7),
    ];
    state.trail = trailTo(744, 340, 52);
    say('You hold the hammer. Closest to the button scores.');
  } else if (name === 'play') {
    state.mode = 'slide';
    state.thrown = [5, 5];
    state.thrower = 0;
    const delivered = demoStone(0, 566, 292, 0.9);
    delivered.vx = 150; delivered.vy = 26; delivered.spin = 0.7;
    state.stones = [
      demoStone(0, 744, 340, 0.5), demoStone(1, 774, 384, 2.2),
      demoStone(0, 712, 396, 1.1), demoStone(1, 652, 314, 2.8),
      demoStone(1, 808, 332, 1.7), delivered,
    ];
    state.deliveredId = delivered.id;
    state.trail = trailTo(596, 300, 40);
    state.broom = { x: 596, y: 300, angle: 0.16, active: true };
    state.sweepLevel = 0.85;
    state.power = 0.42; state.spin = 0.7;
    spray(596, 300, 26);
    say('Sweep! Hold mouse or SPACE to carry it farther and straighter.');
  } else if (name === 'sweep') {
    state.end = 3;
    state.scores = [3, 2];
    state.endScores = [[1, 2, null, null], [0, 2, null, null]];
    state.mode = 'slide';
    state.thrown = [7, 6];
    state.thrower = 0;
    state.hammer = 0;
    const delivered = demoStone(0, 688, 348, 0.15);
    delivered.vx = 265; delivered.vy = 8; delivered.spin = -0.4;
    state.stones = [
      demoStone(1, 742, 358, 2.4), demoStone(0, 776, 402, 0.8),
      demoStone(1, 700, 424, 1.9), demoStone(0, 812, 318, 0.3),
      demoStone(1, 648, 300, 2.9), delivered,
    ];
    state.deliveredId = delivered.id;
    state.trail = trailTo(652, 320, -30);
    state.broom = { x: 652, y: 320, angle: 0.05, active: true };
    state.sweepLevel = 0.6;
    state.power = 0.78; state.spin = -0.4;
    spray(726, 354, 34);
    say('Takeout weight — Mara\'s counting stone is leaving the house!');
  } else if (name === 'end') {
    state.mode = 'endBanner';
    state.scores = [3, 1];
    state.endScores = [[1, 2, null, null], [1, 0, null, null]];
    state.thrown = [8, 8];
    state.thrower = 1;
    state.hammer = 1;
    const a = demoStone(0, 748, 352, 0.5);
    const b = demoStone(0, 726, 388, 1.2);
    state.stones = [
      a, b, demoStone(1, 790, 398, 2.2), demoStone(1, 806, 322, 1.7),
      demoStone(0, 664, 300, 0.1), demoStone(1, 640, 420, 2.7),
      demoStone(0, 852, 438, 0.9), demoStone(1, 690, 452, 1.4),
    ];
    state.countingIds = [a.id, b.id];
    state.trail = trailTo(748, 352, 44);
    state.banner = { title: 'You score 2!', sub: 'End 2 · You 3 — 1 Mara · click for the next end' };
    say('You score 2. Mara takes the hammer for end 3.');
  }
}
function spray(x, y, n) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: x + (rng() - 0.5) * 44, y: y + (rng() - 0.5) * 44,
      vx: (rng() - 0.3) * 90, vy: (rng() - 0.5) * 90,
      r: 1 + rng() * 2.4, life: 0.45 + rng() * 0.55,
    });
  }
}

// ---- update ----
function update(dt) {
  state.time += dt;
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (mouse.speed > 850) state.wiggleTimer = 0.22;
  else state.wiggleTimer = Math.max(0, state.wiggleTimer - dt);
  mouse.speed *= Math.pow(0.001, dt);

  if (state.mode === 'aim' || state.mode === 'charge') {
    if (keys.has('a') || keys.has('q')) state.spin = Math.max(-1, state.spin - dt * 1.6);
    if (keys.has('d') || keys.has('e')) state.spin = Math.min(1, state.spin + dt * 1.6);
    if (keys.has('arrowup') || keys.has('w')) state.power = Math.min(1, state.power + dt * 0.45);
    if (keys.has('arrowdown') || keys.has('s')) state.power = Math.max(0, state.power - dt * 0.45);
    if (keys.has('arrowleft')) state.aimOffset -= dt * 0.05;
    if (keys.has('arrowright')) state.aimOffset += dt * 0.05;
    if (state.mode === 'aim') {
      const dx = mouse.x - SHEET.hackX, dy = mouse.y - SHEET.hackY;
      if (dx > 30) state.aimAngle = Math.max(-0.3, Math.min(0.3, Math.atan2(dy, dx)));
    } else {
      state.chargePower += state.chargeDir * dt * 0.72;
      if (state.chargePower >= 1) { state.chargePower = 1; state.chargeDir = -1; }
      if (state.chargePower <= 0) { state.chargePower = 0; state.chargeDir = 1; }
    }
    updateAimPath();
  }

  if (state.mode === 'aiThink') {
    state.timer -= dt;
    if (state.timer <= 0) {
      const left = STONES_PER_END - state.thrown[1];
      state.aiShot = chooseShot(state.stones, left, rng);
      state.mode = 'aiAim';
      state.timer = 1.15;
      state.spin = state.aiShot.spin;
      state.power = state.aiShot.power;
      say(`Mara calls: “${state.aiShot.call}”`);
      updateAimPath();
    }
  } else if (state.mode === 'aiAim') {
    state.timer -= dt;
    if (state.timer <= 0) throwStone(1, state.aiShot.angle, state.aiShot.power, state.aiShot.spin);
  } else if (state.mode === 'slide') {
    const delivered = state.stones.find((s) => s.id === state.deliveredId);
    const playerStone = delivered && delivered.team === 0;
    const wantSweep = delivered && speedOf(delivered) > 12 && (
      (playerStone && (mouse.down || keys.has(' ') || state.wiggleTimer > 0)) ||
      (!playerStone && speedOf(delivered) < 165 && delivered.x < SHEET.houseX - 30)
    );
    state.sweeping = !!wantSweep;
    state.sweepLevel += ((state.sweeping ? 1 : 0) - state.sweepLevel) * Math.min(1, dt * 9);
    const events = stepWorld(state.stones, dt, state.sweeping ? state.deliveredId : -1);
    for (const e of events) {
      audio.clack(e.strength);
      spray(e.x, e.y, Math.round(6 + e.strength * 16));
    }
    if (delivered && state.sweeping && speedOf(delivered) > 12) {
      const ahead = 30;
      const sp = speedOf(delivered) || 1;
      state.broom = {
        x: delivered.x + (delivered.vx / sp) * ahead,
        y: delivered.y + (delivered.vy / sp) * ahead,
        angle: Math.atan2(delivered.vy, delivered.vx),
        active: true,
      };
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(delivered.x - last.x, delivered.y - last.y) > 7) {
        state.trail.push({ x: state.broom.x, y: state.broom.y });
        if (state.trail.length > 220) state.trail.shift();
      }
      if (rng() < 0.75) spray(state.broom.x, state.broom.y, 2);
    } else {
      state.broom.active = false;
    }
    const fastest = Math.max(0, ...state.stones.filter((s) => !s.out).map(speedOf));
    audio.setRumble(fastest / 420);
    audio.setSweep(state.sweepLevel * 0.8);
    if (!anyMoving(state.stones)) finishSlide();
  }
}

// ---- input ----
function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}
canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  const dt = 1 / 60;
  mouse.speed = Math.hypot(p.x - mouse.x, p.y - mouse.y) / dt;
  mouse.x = p.x; mouse.y = p.y;
});
canvas.addEventListener('pointerdown', (event) => {
  audio.unlockAudio();
  const p = toLogical(event);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  press();
});
window.addEventListener('pointerup', () => {
  if (mouse.down) release();
  mouse.down = false;
});
function press() {
  if (shotMode) return;
  if (state.mode === 'title') { state.mode = 'aim'; state.thrower = 1 - state.hammer; beginTurn(); }
  else if (state.mode === 'aim') {
    state.mode = 'charge';
    state.chargePower = 0; state.chargeDir = 1;
    say('Release at the weight you want — guard, draw or takeout!');
  } else if (state.mode === 'endBanner' || state.mode === 'matchEnd') {
    if (state.mode === 'matchEnd') restart(); else advanceAfterEnd();
  }
}
function release() {
  if (shotMode) return;
  if (state.mode === 'charge') {
    if (state.chargePower < 0.06) {
      state.mode = 'aim';
      say('Too light to leave the hack — hold longer to build weight.');
      updateAimPath();
    } else {
      state.power = state.chargePower;
      throwStone(0, state.aimAngle + state.aimOffset, state.chargePower, state.spin);
    }
  }
}
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  audio.unlockAudio();
  if (key === 'm') { state.muted = audio.toggleMute(); return; }
  if (key === 'r' && !shotMode) { restart(); return; }
  if (key === ' ' || key === 'enter') press();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') release();
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

if (shotMode) setupShot(shotMode);
else say('Button & Broom. Click or press SPACE to play.');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a1a24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
