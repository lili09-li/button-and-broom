// Mara the Skip: a small shot-calling brain. She reads the house, picks a
// guard, draw, freeze or takeout, then throws it with human-sized error
// that shrinks on her last stones of the end.
import { SHEET, PHYS, speedToPower } from './config.js';
import { distToButton, inHouse } from './physics.js';
import { gauss } from './rng.js';

const drawSpeed = (dist) => Math.sqrt(2 * PHYS.friction * Math.max(dist, 40));

/**
 * Choose Mara's delivery. Returns {angle, power, spin, call} where `call`
 * is the shot she announces on screen ("Takeout!", "Draw to the button"…).
 * `stonesLeft` counts her remaining stones including this one.
 */
export function chooseShot(stones, stonesLeft, rng) {
  const mine = stones.filter((s) => !s.out && s.team === 1);
  const theirs = stones.filter((s) => !s.out && s.team === 0);
  const myBest = mine.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];
  const theirBest = theirs.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];
  const iCount = myBest && (!theirBest || distToButton(myBest) < distToButton(theirBest));
  const theyCount = theirBest && !iCount;
  const centreGuard = stones.some((s) => !s.out && s.x > SHEET.hogX && s.x < SHEET.houseX - SHEET.houseR
    && Math.abs(s.y - SHEET.houseY) < 46);

  let target, speed, call, spinBias = 0;
  if (theyCount && stonesLeft <= 3) {
    // Late in the end and behind in the house: remove their counting stone.
    target = { x: theirBest.x, y: theirBest.y };
    speed = drawSpeed(target.x - SHEET.hackX) + 148;
    call = 'Takeout — clear the house!';
  } else if (theyCount && theirBest && distToButton(theirBest) > 34) {
    // Their stone is beatable: freeze or draw inside it.
    target = { x: SHEET.houseX - 6, y: SHEET.houseY + (theirBest.y > SHEET.houseY ? -26 : 26) };
    speed = drawSpeed(target.x - SHEET.hackX) * 1.01;
    call = 'Draw inside theirs';
  } else if (iCount && !centreGuard && stonesLeft > 1) {
    // Counting already: protect it with a centre guard.
    target = { x: SHEET.hogX + 74, y: SHEET.houseY + (rng() - 0.5) * 30 };
    speed = drawSpeed(target.x - SHEET.hackX);
    call = 'Centre guard';
  } else if (iCount && myBest && distToButton(myBest) > 52 && stonesLeft === 1) {
    target = { x: SHEET.houseX, y: SHEET.houseY };
    speed = drawSpeed(target.x - SHEET.hackX);
    call = 'Draw for a second point';
  } else if (!myBest && !theirBest && stonesLeft >= 6 && rng() < 0.45) {
    target = { x: SHEET.hogX + 88, y: SHEET.houseY + (rng() < 0.5 ? -58 : 58) };
    speed = drawSpeed(target.x - SHEET.hackX);
    call = 'Corner guard';
  } else {
    // Default: draw toward the button, a touch to the open side.
    const side = theirBest && theirBest.y > SHEET.houseY ? -1 : 1;
    target = { x: SHEET.houseX - 4, y: SHEET.houseY + side * (10 + rng() * 22) };
    speed = drawSpeed(target.x - SHEET.hackX) * (0.995 + rng() * 0.012);
    call = 'Draw to the button';
  }

  // Turn: curl toward the centre line, and aim off to allow for the curl.
  spinBias = target.y >= SHEET.houseY ? -0.75 : 0.75;
  const spin = spinBias * (0.65 + rng() * 0.3);
  const baseAngle = Math.atan2(target.y - SHEET.hackY, target.x - SHEET.hackX);
  const curlAllowance = -spin * 0.082 * Math.min(1, (target.x - SHEET.hackX) / 620);

  // Throwing error: steadier with the hammer stones, never perfect.
  const wobble = stonesLeft <= 2 ? 0.55 : 1;
  const angle = baseAngle + curlAllowance + gauss(rng) * 0.011 * wobble;
  const thrownSpeed = speed * (1 + gauss(rng) * 0.022 * wobble);
  return { angle, power: Math.max(0, Math.min(1, speedToPower(thrownSpeed))), spin, call };
}
