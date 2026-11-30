// Ember Clash — keyboard and mouse input.
// One file, one job: turn raw DOM events into a small, edge-triggered input
// snapshot the game loop consumes once a frame. Nothing here knows the rules.

import { KEYS } from './config.js';

// Held keys, by KeyboardEvent.code.
const held = new Set();
// Keys pressed since the last snapshot was taken (edge-triggered).
const pressed = new Set();
// Mouse clicks, in canvas coordinates, since the last snapshot.
const clicks = [];
// The mouse's current position, in canvas coordinates, for button hover.
const mouse = { x: -1, y: -1 };

function onKeyDown(event) {
  if (event.repeat) return;
  held.add(event.code);
  pressed.add(event.code);
  // Keep the page from scrolling on arrows / space while fighting.
  if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
}

function onKeyUp(event) {
  held.delete(event.code);
}

function trackMouse(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) * (event.currentTarget.width / rect.width);
  mouse.y = (event.clientY - rect.top) * (event.currentTarget.height / rect.height);
}

function onMouseDown(event) {
  trackMouse(event);
  clicks.push({ x: mouse.x, y: mouse.y });
}

/** Start listening on `canvas`. Call once from main. */
export function installInput(canvas) {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', trackMouse);
}

/** Read one fighter's controls out of the current key state. */
function readFighter(map, isDown, wasPressed) {
  return {
    left: isDown(map.left),
    right: isDown(map.right),
    down: isDown(map.down),
    jump: wasPressed(map.jump),
    light: wasPressed(map.light),
    heavy: wasPressed(map.heavy),
    special: wasPressed(map.special),
    // Blocking is holding away from the opponent: resolved by the fighter,
    // which knows which way it faces; here we only expose the raw directions.
  };
}

/**
 * Take this frame's input snapshot and clear the edge buffers. The snapshot
 * is plain data: { p1, p2, clicks, mouse, anyKey, mute, pause }.
 */
export function takeInput() {
  const isDown = (code) => held.has(code);
  const wasPressed = (code) => pressed.has(code);
  const snapshot = {
    p1: readFighter(KEYS.p1, isDown, wasPressed),
    p2: readFighter(KEYS.p2, isDown, wasPressed),
    clicks: clicks.splice(0, clicks.length),
    mouse: { x: mouse.x, y: mouse.y },
    anyKey: pressed.size > 0,
    pause: wasPressed('KeyP') || wasPressed('Escape'),
    mute: wasPressed('KeyM'),
    rematch: wasPressed('KeyR'),
    start: wasPressed('Enter') || wasPressed('Space'),
  };
  pressed.clear();
  return snapshot;
}
