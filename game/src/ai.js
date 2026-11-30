// Ember Clash — the autopilot: a simple brain that plays a fighter.
// One file, one job: given a fighter, its foe and a seeded random source,
// decide this frame's buttons. It drives the title-screen demo bout and the
// staged screenshot scenes, never the real players.

/** A tiny deterministic random source so staged scenes replay exactly. */
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Decide one frame of input for `me` against `foe`.
 * `brain` is the autopilot's memory (created by makeBrain); `rand` is its
 * random source. Returns an input object shaped like input.js's per-fighter
 * snapshot: { left, right, down, jump, light, heavy, special }.
 */
export function makeBrain() {
  return { cooldown: 0, mood: 0, moodT: 0 };
}

export function autopilotInput(me, foe, brain, rand) {
  const out = { left: false, right: false, down: false, jump: false, light: false, heavy: false, special: false };
  if (me.state === 'ko' || me.state === 'win') return out;
  if (brain.cooldown > 0) brain.cooldown -= 1;

  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x;
  const foeAttacking = foe.state === 'attack';
  const foeClose = dist < 110;

  // Change mood (aggressive / cautious) every couple of seconds.
  brain.moodT -= 1;
  if (brain.moodT <= 0) {
    brain.mood = rand();
    brain.moodT = 90 + Math.floor(rand() * 90);
  }
  const aggressive = brain.mood > 0.35;

  // Hold block when the foe is mid-swing and close, unless feeling brave.
  if (foeAttacking && foeClose && rand() < 0.55) {
    if (toward) out.left = true;
    else out.right = true;
    return out;
  }

  // Spend a full meter on the special from mid range.
  if (me.meter >= 50 && dist > 200 && dist < 560 && brain.cooldown === 0 && rand() < 0.08) {
    out.special = true;
    brain.cooldown = 50;
    return out;
  }

  if (dist > 92) {
    // Walk into range; sometimes hop over a projectile.
    if (toward) out.right = true;
    else out.left = true;
    if (rand() < 0.01) out.jump = true;
  } else if (brain.cooldown === 0) {
    // In range: pick a move. Heavy is slow, so save it for a punish.
    const roll = rand();
    if (foe.state === 'hit' && roll < 0.5) {
      out.heavy = true;
      brain.cooldown = 45;
    } else if (roll < 0.5) {
      out.light = true;
      brain.cooldown = 18;
    } else if (roll < 0.72) {
      out.heavy = true;
      brain.cooldown = 45;
    } else if (roll < 0.82 && aggressive) {
      out.down = true;
      out.light = true; // crouch sweep
      brain.cooldown = 30;
    } else {
      // Back off a step and re-approach.
      if (toward) out.left = true;
      else out.right = true;
      brain.cooldown = 14;
    }
  }
  return out;
}
