// Rendering: pebbled ice, painted house, granite stones with coloured
// handles, brush trails, ice spray, HUD and the scoreboard panel.
// Everything is drawn with canvas paths — no images, fonts or network.
import { W, H, SHEET, TEAMS, ENDS, STONES_PER_END } from './config.js';
import { makeRng } from './rng.js';

const INK = '#17303d';
const PANEL = '#10222e';
const PANEL_LINE = '#2b4757';
const PAPER = '#eef6f8';
const DIM = '#9db8c4';
const GOLD = '#e8b64c';

// Pre-scattered pebble sparkle and ice streaks (fixed seed: stable ice).
const pebbles = [];
{
  const rng = makeRng(20261229);
  for (let i = 0; i < 2600; i++) {
    pebbles.push({
      x: SHEET.x + rng() * SHEET.w, y: SHEET.y + rng() * SHEET.h,
      r: 0.6 + rng() * 1.5, a: 0.05 + rng() * 0.16,
    });
  }
}
const streaks = [];
{
  const rng = makeRng(777);
  for (let i = 0; i < 46; i++) {
    streaks.push({
      y: SHEET.y + rng() * SHEET.h, x: SHEET.x + rng() * SHEET.w * 0.5,
      len: 180 + rng() * 420, a: 0.03 + rng() * 0.05,
    });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const circle = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); };

function drawIce(ctx) {
  const g = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  g.addColorStop(0, '#dceef4');
  g.addColorStop(0.45, '#cfe6ef');
  g.addColorStop(1, '#bcd9e8');
  ctx.fillStyle = g;
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.fill();
  ctx.save();
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.clip();
  // Longitudinal skate/slide streaks.
  ctx.lineCap = 'round';
  for (const s of streaks) {
    ctx.strokeStyle = `rgba(255,255,255,${s.a})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.len, s.y); ctx.stroke();
  }
  // Pebble: the frozen droplets that make a stone curl.
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    circle(ctx, p.x, p.y, p.r); ctx.fill();
  }
  // Centre line.
  ctx.strokeStyle = 'rgba(23,48,61,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.x + 14, SHEET.houseY); ctx.lineTo(SHEET.x + SHEET.w - 14, SHEET.houseY); ctx.stroke();
  // Hog lines (near + far) in crimson, tee and back lines in ink.
  const vline = (x, colour, width) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, SHEET.y + 10); ctx.lineTo(x, SHEET.y + SHEET.h - 10); ctx.stroke();
  };
  vline(SHEET.nearHogX, 'rgba(198,47,69,0.75)', 7);
  vline(SHEET.hogX, 'rgba(198,47,69,0.85)', 7);
  vline(SHEET.teeX, 'rgba(23,48,61,0.5)', 2);
  vline(SHEET.backX, 'rgba(23,48,61,0.65)', 3);
  // The house: four painted rings around the button.
  const rings = [
    [SHEET.houseR, '#1d5f8a'], [SHEET.houseR * 0.68, '#f4fafc'],
    [SHEET.houseR * 0.42, '#c62f45'], [SHEET.houseR * 0.18, '#f4fafc'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    circle(ctx, SHEET.houseX, SHEET.houseY, r); ctx.fill();
    ctx.strokeStyle = 'rgba(23,48,61,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = '#17303d';
  circle(ctx, SHEET.houseX, SHEET.houseY, 4); ctx.fill();
  // Hack: the foothold the stone is delivered from.
  ctx.fillStyle = '#33566b';
  rr(ctx, SHEET.hackX - 26, SHEET.hackY - 30, 12, 60, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  rr(ctx, SHEET.hackX - 23, SHEET.hackY - 26, 6, 52, 3); ctx.fill();
  // Sheet labels.
  ctx.fillStyle = 'rgba(23,48,61,0.55)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX, SHEET.y + 26);
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.y + 26);
  ctx.fillText('THE HOUSE', SHEET.houseX, SHEET.houseY - SHEET.houseR - 14);
  ctx.fillText('BACK LINE', SHEET.backX, SHEET.y + 26);
  ctx.restore();
  ctx.strokeStyle = 'rgba(16,34,46,0.55)';
  ctx.lineWidth = 2;
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.stroke();
}

function drawTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Wide polished band where the brooms have passed…
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const p of trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(140,190,215,0.30)';
    ctx.lineWidth = pass === 0 ? 30 : 17;
    ctx.stroke();
  }
  // …with bristle striations along it.
  ctx.lineWidth = 1.4;
  for (const off of [-11, -6, 0, 6, 11]) {
    ctx.beginPath();
    trail.forEach((p, i) => {
      const q = trail[Math.min(i + 1, trail.length - 1)];
      const dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const x = p.x + (-dy / d) * off, y = p.y + (dx / d) * off;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.stroke();
  }
  ctx.restore();
}

function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  const r = SHEET.stoneR;
  // Shadow.
  ctx.fillStyle = 'rgba(16,40,56,0.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, r * 0.98, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r);
  g.addColorStop(0, '#e8ecee'); g.addColorStop(0.55, '#aeb8bd'); g.addColorStop(1, '#6e7a80');
  ctx.fillStyle = g;
  circle(ctx, s.x, s.y, r); ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,61,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Granite speckle, fixed per stone.
  const rng = makeRng(1000 + s.id * 37);
  ctx.fillStyle = 'rgba(40,55,64,0.35)';
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, d = rng() * (r - 4);
    circle(ctx, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 1); ctx.fill();
  }
  // Team-coloured running band and handle.
  ctx.strokeStyle = team.colour; ctx.lineWidth = 4;
  circle(ctx, s.x, s.y, r - 3.5); ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle || 0);
  ctx.fillStyle = team.dark;
  rr(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.colour;
  rr(ctx, -11, -4.5, 22, 5.5, 2.75); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  circle(ctx, 0, 0, 3); ctx.fill();
  ctx.restore();
  // Counting stones get a gold halo at scoring time.
  if (state.countingIds && state.countingIds.includes(s.id)) {
    const pulse = 3 + Math.sin(state.time * 5) * 1.6;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    circle(ctx, s.x, s.y, r + pulse + 3); ctx.stroke();
  }
  if (s.id === state.deliveredId && (state.mode === 'slide')) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    circle(ctx, s.x, s.y, r + 6); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBroom(ctx, broom, time) {
  if (!broom.active) return;
  const sway = Math.sin(time * 26) * 7;
  ctx.save();
  ctx.translate(broom.x + sway, broom.y);
  ctx.rotate(broom.angle);
  // Handle reaching back toward the sweeper.
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-86, -34); ctx.stroke();
  ctx.strokeStyle = '#96683c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-6, -1.5); ctx.lineTo(-86, -35.5); ctx.stroke();
  // Brush head with bristles.
  ctx.fillStyle = '#c62f45';
  rr(ctx, -9, -24, 18, 48, 6); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  rr(ctx, -9, -24, 18, 9, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.9)'; ctx.lineWidth = 1.6;
  for (let i = -20; i <= 20; i += 5) {
    ctx.beginPath(); ctx.moveTo(9, i); ctx.lineTo(17, i + Math.sin(time * 30 + i) * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`;
    circle(ctx, p.x, p.y, p.r); ctx.fill();
  }
}

function drawAim(ctx, state) {
  if (!state.aimPath || (state.mode !== 'aim' && state.mode !== 'charge' && state.mode !== 'aiAim')) return;
  const pts = state.aimPath.points;
  ctx.save();
  pts.forEach((p, i) => {
    if (i % 2) return;
    const t = i / pts.length;
    ctx.fillStyle = `rgba(23,48,61,${0.75 - t * 0.45})`;
    circle(ctx, p.x, p.y, 3.4 - t * 1.6); ctx.fill();
  });
  const rest = state.aimPath.rest;
  ctx.strokeStyle = state.mode === 'aiAim' ? TEAMS[1].colour : TEAMS[0].colour;
  ctx.lineWidth = 2.5;
  circle(ctx, rest.x, rest.y, SHEET.stoneR); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rest.x - 6, rest.y); ctx.lineTo(rest.x + 6, rest.y);
  ctx.moveTo(rest.x, rest.y - 6); ctx.lineTo(rest.x, rest.y + 6);
  ctx.stroke();
  ctx.restore();
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  rr(ctx, -3, -2, 6, 20, 3); ctx.fill();
  rr(ctx, -11, -11, 22, 10, 3); ctx.fill();
  ctx.restore();
}

function drawTopHud(ctx, state) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 64, W, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '700 25px Georgia, "Times New Roman", serif';
  ctx.fillText('Button & Broom', 36, 33);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('GRANITE CURLING', 252, 35);

  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(state.end, ENDS)} / ${ENDS}`, 520, 33);
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(`YOU ${state.scores[0]}`, 665, 33);
  ctx.fillStyle = DIM;
  ctx.fillText('—', 728, 33);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(`${state.scores[1]} MARA`, 792, 33);

  // Hammer: who throws last this end.
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, 892, 14, 212, 38, 10); ctx.fill();
  hammerIcon(ctx, 922, 30, GOLD);
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`HAMMER: ${hammerTeam.short}`, 944, 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(state.muted ? 'M · sound off' : 'M · sound on', 1244, 34);
  ctx.textBaseline = 'alphabetic';
}

function drawPanel(ctx, state) {
  const x = 964, w = 280;
  ctx.fillStyle = PANEL;
  rr(ctx, x, 84, w, 552, 16); ctx.fill();
  ctx.strokeStyle = PANEL_LINE; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Scoreboard', x + 22, 122);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`${ENDS} ends · ${STONES_PER_END} stones each`, x + 22, 142);

  // Per-end table.
  const colX = [x + 22, x + 96, x + 140, x + 184, x + 228];
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('TEAM', colX[0], 176);
  for (let e = 0; e < ENDS; e++) ctx.fillText(String(e + 1), colX[e + 1] + 8, 176);
  TEAMS.forEach((team, t) => {
    const y = 206 + t * 40;
    ctx.fillStyle = team.colour;
    circle(ctx, x + 30, y - 6, 8); ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(team.short, x + 46, y);
    ctx.font = '700 17px system-ui, sans-serif';
    for (let e = 0; e < ENDS; e++) {
      const v = state.endScores[t][e];
      ctx.fillStyle = e + 1 === state.end ? GOLD : PAPER;
      ctx.fillText(v === null || v === undefined ? '·' : String(v), colX[e + 1] + 8, y);
    }
  });
  ctx.strokeStyle = PANEL_LINE;
  ctx.beginPath(); ctx.moveTo(x + 22, 262); ctx.lineTo(x + w - 22, 262); ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(`Total   ${state.scores[0]} — ${state.scores[1]}`, x + 22, 292);

  // Stones remaining this end.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('STONES LEFT THIS END', x + 22, 330);
  TEAMS.forEach((team, t) => {
    const y = 356 + t * 34;
    ctx.fillStyle = PAPER;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(team.short, x + 22, y + 5);
    for (let i = 0; i < STONES_PER_END; i++) {
      const left = i < STONES_PER_END - state.thrown[t];
      ctx.fillStyle = left ? team.colour : 'rgba(255,255,255,0.14)';
      circle(ctx, x + 92 + i * 21, y, 8); ctx.fill();
      if (left) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; circle(ctx, x + 92 + i * 21, y, 2.6); ctx.fill(); }
    }
  });

  // Turn / shot call card.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, x + 18, 430, w - 36, 104, 12); ctx.fill();
  const turnTeam = TEAMS[state.thrower];
  ctx.fillStyle = turnTeam.light;
  ctx.font = '800 15px system-ui, sans-serif';
  const turnLabel = state.mode === 'title' ? 'THE MATCH'
    : state.mode === 'matchEnd' ? 'MATCH RESULT'
    : state.thrower === 0 ? 'YOUR STONE' : "MARA'S STONE";
  ctx.fillText(turnLabel, x + 34, 458);
  ctx.fillStyle = PAPER;
  ctx.font = '600 15.5px system-ui, sans-serif';
  wrapText(ctx, state.message || '', x + 34, 482, w - 68, 20, 3);

  ctx.fillStyle = DIM;
  ctx.font = '600 12.5px system-ui, sans-serif';
  const help = [
    'Mouse aim · hold & release: throw',
    'A / D turn (curl) · ↑ ↓ weight',
    'Hold mouse / SPACE: sweep!',
    'R restart · M mute',
  ];
  help.forEach((line, i) => ctx.fillText(line, x + 22, 566 + i * 20));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawBottomBar(ctx, state) {
  const y = 652;
  ctx.fillStyle = PANEL;
  rr(ctx, 36, y, 908, 52, 12); ctx.fill();
  ctx.strokeStyle = PANEL_LINE; ctx.stroke();
  ctx.textBaseline = 'middle';

  // Power meter with named weights.
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('WEIGHT', 56, y + 15);
  const meterX = 56, meterW = 380;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, meterX, y + 24, meterW, 14, 7); ctx.fill();
  const power = state.mode === 'charge' ? state.chargePower : state.power;
  const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  grad.addColorStop(0, '#57b6c9'); grad.addColorStop(0.55, GOLD); grad.addColorStop(1, '#c62f45');
  ctx.fillStyle = grad;
  if (power > 0.01) { rr(ctx, meterX, y + 24, meterW * power, 14, 7); ctx.fill(); }
  ctx.fillStyle = DIM;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('guard', meterX + 104, y + 15);
  ctx.fillText('draw', meterX + 172, y + 15);
  ctx.fillText('takeout', meterX + 300, y + 15);

  // Turn (spin) indicator.
  ctx.fillStyle = DIM;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('TURN (A/D) · up ← → down', 478, y + 15);
  const spinX = 478, spinW = 170;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, spinX, y + 24, spinW, 14, 7); ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.fillRect(spinX + spinW / 2 - 1, y + 22, 2, 18);
  const knobX = spinX + spinW / 2 + state.spin * (spinW / 2 - 10);
  ctx.fillStyle = TEAMS[state.thrower].colour;
  circle(ctx, knobX, y + 31, 9); ctx.fill();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.stroke();

  // Sweep meter.
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('SWEEP', 742, y + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, 742, y + 24, 172, 14, 7); ctx.fill();
  if (state.sweepLevel > 0.02) {
    ctx.fillStyle = '#7fd4e8';
    rr(ctx, 742, y + 24, 172 * Math.min(1, state.sweepLevel), 14, 7); ctx.fill();
  }
  ctx.fillStyle = state.sweepLevel > 0.4 ? '#bdeffb' : DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(state.mode === 'slide' ? 'HOLD MOUSE / SPACE' : 'while it slides', 800, y + 15);
  ctx.textBaseline = 'alphabetic';
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, sub } = state.banner;
  ctx.save();
  ctx.fillStyle = 'rgba(13,30,42,0.88)';
  rr(ctx, 252, 128, 476, 104, 18); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(title, 490, 172);
  ctx.fillStyle = DIM;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(sub, 490, 202);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(13,30,42,0.9)';
  rr(ctx, 64, 116, 452, 452, 22); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('A GAME OF GRANITE, ICE & NERVE', 96, 158);
  ctx.fillStyle = PAPER;
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('Button', 94, 212);
  ctx.fillText('& Broom', 94, 268);
  ctx.fillStyle = DIM;
  ctx.font = '600 16.5px system-ui, sans-serif';
  const lines = [
    'Four ends against Mara the Skip.',
    'Eight stones each, alternating throws,',
    'last stone — the hammer — is gold.',
    '',
    'Aim with the mouse, set the turn with',
    'A/D, hold and release to throw, then',
    'sweep like your supper depends on it:',
    'sweeping carries the stone farther',
    'and holds it straighter.',
    '',
    'Closest to the button scores.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 96, 306 + i * 21));
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.fillStyle = `rgba(232,182,76,${pulse})`;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Click or press SPACE to play', 96, 552);
  ctx.restore();
}

export function draw(ctx, state) {
  ctx.fillStyle = '#0a1a24';
  ctx.fillRect(0, 0, W, H);
  drawTopHud(ctx, state);
  drawIce(ctx);
  drawTrail(ctx, state.trail);
  drawAim(ctx, state);
  // Out stones rest in the gutter below the sheet, greyed.
  let gutter = 0;
  for (const s of state.stones) {
    if (!s.out) continue;
    const gx = 70 + gutter * 40, gy = SHEET.y + SHEET.h - 24;
    gutter++;
    ctx.globalAlpha = 0.45;
    drawStone(ctx, { ...s, x: gx, y: gy }, { ...state, countingIds: [] });
    ctx.globalAlpha = 1;
  }
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  drawParticles(ctx, state.particles);
  drawBroom(ctx, state.broom, state.time);
  drawPanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  drawBanner(ctx, state);
}
