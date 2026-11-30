// Ember Clash — shared constants: the arena, the two fighters and every move.
// One file, one job: numbers only, no logic. All times are in frames at 60 fps.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 612; // the fighters' feet rest here
export const ARENA = { left: 70, right: 1210 };
export const GRAVITY = 0.9;
export const ROUND_TIME = 60; // seconds
export const ROUNDS_TO_WIN = 2;

// A move: startup frames before the hitbox appears, active frames it can hit,
// recovery frames after it, reach in px from the fighter's front, damage, the
// push the victim takes, hitstop frames, and how much super meter it builds.
export const MOVES = {
  jab:   { startup: 4,  active: 3,  recovery: 8,  reach: 52,  damage: 5,  push: 3.0, hitstop: 3, meter: 7,  chip: 1 },
  sweep: { startup: 9,  active: 4,  recovery: 15, reach: 78,  damage: 9,  push: 5.0, hitstop: 4, meter: 10, chip: 2 },
  heavy: { startup: 15, active: 4,  recovery: 23, reach: 96,  damage: 15, push: 8.0, hitstop: 6, meter: 14, chip: 3 },
  air:   { startup: 5,  active: 6,  recovery: 6,  reach: 62,  damage: 8,  push: 4.0, hitstop: 4, meter: 9,  chip: 2 },
  special: { startup: 13, active: 2, recovery: 20, reach: 60, damage: 0, push: 0, hitstop: 0, meter: 0, chip: 0, cost: 50 },
};

// Projectiles the specials throw.
export const PROJECTILES = {
  ember: { speed: 9.5, vy: 0, radius: 20, damage: 12, chip: 3, life: 110, color: '#ff7a2a' },
  rock:  { speed: 6.5, vy: -1.5, radius: 23, damage: 16, chip: 4, life: 150, color: '#9aa7b8' },
};

export const FIGHTERS = {
  pip: {
    id: 'pip',
    name: 'PIP',
    title: 'the Ember Fox',
    color: '#ff8c2f',
    dark: '#c85a10',
    accent: '#ffd23e',
    width: 62,
    height: 118,
    walkSpeed: 4.6,
    jumpSpeed: 15.5,
    hp: 100,
    special: 'ember',
    specialName: 'Ember Bolt',
    // A quick, low fox: fast feet, short arms, the fireball is the equaliser.
    blurb: 'Fast feet, short reach. Poke with the jab, sweep the legs, spend meter on Ember Bolt.',
  },
  rok: {
    id: 'rok',
    name: 'ROK',
    title: 'the Stone Golem',
    color: '#7d90a8',
    dark: '#4a5a70',
    accent: '#7ee787',
    width: 92,
    height: 150,
    walkSpeed: 2.9,
    jumpSpeed: 13.5,
    hp: 100,
    special: 'rock',
    specialName: 'Boulder Toss',
    // A slow, tall golem: every hit lands like a landslide, but whiffs hurt.
    blurb: 'Slow feet, huge reach. The heavy fist ends rounds; Boulder Toss controls the ground.',
  },
};

// Keyboard map. P1 plays on the left hand, P2 on the arrows + punctuation.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash' },
};
