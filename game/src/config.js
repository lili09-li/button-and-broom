// Button & Broom: Granite Curling — shared constants.
// The sheet is drawn horizontally: hack on the left, house on the right,
// so the whole playing surface fits a 1280x720 desktop window beside the
// scoreboard panel. All coordinates are logical pixels in that window.

export const W = 1280;
export const H = 720;

export const SHEET = {
  x: 36, y: 84, w: 908, h: 552,          // ice rectangle
  hackX: 118, hackY: 360,                // delivery point
  houseX: 756, houseY: 360,              // the button (centre of the house)
  houseR: 124,                           // outer ring radius
  hogX: 592,                             // far hog line
  nearHogX: 252,
  backX: 900,                            // back line
  teeX: 756,
  stoneR: 17,
};

export const TEAMS = [
  { id: 0, name: 'You', short: 'YOU', colour: '#c62f45', dark: '#8e1f30', light: '#f2a7b3' },
  { id: 1, name: 'Mara the Skip', short: 'MARA', colour: '#0e7c86', dark: '#0a5560', light: '#8fd6dc' },
];

export const ENDS = 4;
export const STONES_PER_END = 8;

export const PHYS = {
  friction: 56,          // px/s^2 deceleration on unswept ice
  sweptFriction: 45,     // sweeping melts a film of water: the stone runs farther
  curl: 17,              // peak lateral acceleration from rotation, px/s^2
  sweptCurlFactor: 0.38, // sweeping also holds the stone straighter
  restitution: 0.93,     // granite on granite is lively
  stopSpeed: 7,
  minSpeed: 135,         // power 0
  maxSpeed: 478,         // power 1 (a firm takeout weight)
};

export const powerToSpeed = (p) => PHYS.minSpeed + (PHYS.maxSpeed - PHYS.minSpeed) * p;
export const speedToPower = (v) => (v - PHYS.minSpeed) / (PHYS.maxSpeed - PHYS.minSpeed);
