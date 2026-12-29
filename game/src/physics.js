// Stone physics: friction, curl from rotation, sweeping, collisions,
// hog/back-line removal and end scoring. Pure functions over plain stone
// objects {x, y, vx, vy, spin, team, out, touched} so the same code can be
// exercised headlessly under Node.
import { SHEET, PHYS } from './config.js';

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
export const inHouse = (s) => !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR * 0.6;

/** Advance one stone by dt seconds. `sweeping` only matters for the delivered stone. */
export function stepStone(s, dt, sweeping = false) {
  const speed = speedOf(s);
  if (speed <= 0) return;
  const ux = s.vx / speed, uy = s.vy / speed;

  // Curl: a rotating stone curves sideways, and curves more as it slows
  // (the running band grips late in the slide). Positive spin curls the
  // stone toward +y when travelling +x, i.e. "in-turn" from the hack.
  const lateGrip = 0.3 + 0.7 * (1 - Math.min(speed, 430) / 430);
  const curlAccel = s.spin * PHYS.curl * lateGrip * (sweeping ? PHYS.sweptCurlFactor : 1);
  s.vx += -uy * curlAccel * dt;
  s.vy += ux * curlAccel * dt;

  // Friction opposes travel; sweeping lowers it, so the stone runs long.
  const decel = (sweeping ? PHYS.sweptFriction : PHYS.friction) * dt;
  const newSpeed = speedOf(s);
  if (newSpeed <= Math.max(decel, PHYS.stopSpeed)) {
    s.vx = 0; s.vy = 0;
  } else {
    const k = (newSpeed - decel) / newSpeed;
    s.vx *= k; s.vy *= k;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle = (s.angle || 0) + s.spin * dt * 1.6; // handle rotation, for drawing
}

/**
 * Resolve stone-stone collisions (equal masses). Returns impact events
 * [{x, y, strength}] for sound and ice spray.
 */
export function collide(stones) {
  const events = [];
  const minDist = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      let dx = b.x - a.x, dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d === 0) { dx = 1; dy = 0; d = 1; }
      if (d >= minDist) continue;
      const nx = dx / d, ny = dy / d;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Exchange the normal components of velocity (equal mass), scaled
      // by restitution; tangential components (the "roll off") survive.
      const aN = a.vx * nx + a.vy * ny;
      const bN = b.vx * nx + b.vy * ny;
      const closing = aN - bN;
      if (closing <= 0) continue;
      const impulse = ((1 + PHYS.restitution) / 2) * closing;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.touched = true; b.touched = true;
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, closing / 260) });
    }
  }
  return events;
}

/** Step the whole sheet; returns collision events. Sub-stepped for stability. */
export function stepWorld(stones, dt, sweepingId = -1) {
  const events = [];
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let n = 0; n < steps; n++) {
    for (const s of stones) if (!s.out) stepStone(s, h, s.id === sweepingId);
    events.push(...collide(stones));
    for (const s of stones) {
      if (s.out) continue;
      const gone = s.x - SHEET.stoneR > SHEET.backX
        || s.y < SHEET.y - SHEET.stoneR || s.y > SHEET.y + SHEET.h + SHEET.stoneR
        || s.x < SHEET.x - SHEET.stoneR;
      if (gone) { s.out = true; s.vx = 0; s.vy = 0; }
    }
  }
  return events;
}

export const anyMoving = (stones) => stones.some((s) => !s.out && speedOf(s) > 0);

/**
 * Apply the sheet boundaries once everything has stopped: a stone fully
 * past the back line, off either side, or (for the delivered stone) short
 * of the far hog line without touching anything, leaves play.
 */
export function settle(stones, deliveredId) {
  for (const s of stones) {
    if (s.out) continue;
    const offSide = s.y < SHEET.y + SHEET.stoneR * 0.4 || s.y > SHEET.y + SHEET.h - SHEET.stoneR * 0.4;
    const pastBack = s.x - SHEET.stoneR > SHEET.backX;
    const hogged = s.id === deliveredId && !s.touched && s.x + SHEET.stoneR < SHEET.hogX;
    if (offSide || pastBack || hogged) { s.out = true; s.vx = 0; s.vy = 0; }
  }
}

/**
 * Score an end: the team with the stone closest to the button scores one
 * for each of its stones in the house that beats the opponent's best.
 * Returns {team: 0|1|-1, points, counting: [stoneIds]}; team -1 = blank end.
 */
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (live.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== winner) break;
    counting.push(s.id);
  }
  return { team: winner, points: counting.length, counting };
}

/**
 * Predict the delivered stone's path for the aim guide: same integrator,
 * stopping where it would come to rest or first meet another stone.
 */
export function simulatePath(angle, power, spin, stones, speedForPower) {
  const ghost = {
    id: -99, team: -1, out: false, touched: false,
    x: SHEET.hackX, y: SHEET.hackY,
    vx: Math.cos(angle) * speedForPower(power),
    vy: Math.sin(angle) * speedForPower(power),
    spin, angle: 0,
  };
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 120;
  for (let n = 0; n < 120 * 14; n++) {
    stepStone(ghost, dt, false);
    if (n % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    const hit = stones.some((s) => !s.out &&
      Math.hypot(s.x - ghost.x, s.y - ghost.y) < SHEET.stoneR * 2);
    if (hit || speedOf(ghost) === 0) break;
    if (ghost.x > SHEET.backX + 40 || ghost.y < SHEET.y || ghost.y > SHEET.y + SHEET.h) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y } };
}
