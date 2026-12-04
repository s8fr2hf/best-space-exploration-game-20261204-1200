// STARLIGHT DRIFT — the game loop. Owns the screen (title, play, pause, over), turns the
// input's keys and clicks into thrust and scans, and hands the world one fixed step at a
// time. The world and the renderer do the rest.
import { BEST_KEY, FIELD, MISSION, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, cameraFor, draw } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_LOSE_FUEL, EVENT_LOSE_TIME, EVENT_OVER, EVENT_PICKUP, EVENT_REFUEL, EVENT_SCAN_DONE, EVENT_WIN, createWorld, resetWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
} catch {
  best = 0;
}

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(FIELD.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function saveBest() {
  if (world.state.resources > best) {
    best = world.state.resources;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // A private window forgets the best score; the game plays on regardless.
    }
  }
}

function announce(message) {
  if (status !== null) status.textContent = message;
}

/** A click in logical canvas coordinates becomes a world point through the camera. */
function clickToWorld(point) {
  const camera = cameraFor(world.state);
  return { x: point.x + camera.x, y: point.y + camera.y };
}

/** Handle one click: a world in reach becomes a scan target, anything else a course. */
function handleClick(point) {
  const at = clickToWorld(point);
  const state = world.state;
  let clicked = null;
  let clickedDistance = Infinity;
  for (const body of state.bodies) {
    const d = Math.hypot(body.x - at.x, body.y - at.y);
    if (d < body.radius + 40 && d < clickedDistance) {
      clicked = body;
      clickedDistance = d;
    }
  }
  if (clicked !== null && clicked.resource !== null && !clicked.charted) {
    // Stop off the world's edge, close enough to scan, not on top of it.
    state.navTarget = { x: clicked.x, y: clicked.y, stop: clicked.radius + 90 };
    state.message = `Course set: ${clicked.name}. Fly close, then hold E to scan.`;
    state.messageTime = 3;
  } else if (clicked !== null && clicked.id === 'haven') {
    state.navTarget = { x: clicked.x, y: clicked.y, stop: clicked.radius + 90 };
    state.message = 'Course set: Haven Station.';
    state.messageTime = 2;
  } else {
    state.navTarget = { x: at.x, y: at.y, stop: 24 };
  }
  audio.unlock();
}

/** The nav autopilot: gentle thrust toward the clicked point, braking as it closes. */
function navThrust() {
  const state = world.state;
  const target = state.navTarget;
  if (target === null) return { x: 0, y: 0 };
  const dx = target.x - state.ship.x;
  const dy = target.y - state.ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < (target.stop ?? 24)) {
    state.navTarget = null;
    return { x: 0, y: 0 };
  }
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const toward = { x: dx / distance, y: dy / distance };
  const closing = state.ship.vx * toward.x + state.ship.vy * toward.y;
  if (closing > 0 && closing * closing > 2 * 300 * distance * 0.4) {
    return { x: -toward.x, y: -toward.y };
  }
  if (speed > 280 && closing > 240) return { x: 0, y: 0 };
  return toward;
}

function handleEvents(events) {
  if (events & EVENT_SCAN_DONE) {
    audio.discovery();
    announce(world.state.message);
  }
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_REFUEL) audio.scanPing();
  if (events & EVENT_WIN) {
    audio.missionEnd(true);
    saveBest();
    screen = SCREEN_OVER;
    announce(`Survey complete. Survey value ${world.state.resources}.`);
  }
  if (events & (EVENT_LOSE_FUEL | EVENT_LOSE_TIME)) {
    audio.missionEnd(false);
    saveBest();
    screen = SCREEN_OVER;
    announce(`Survey lost. ${world.state.loseReason}`);
  }
}

function update(dt) {
  const pressed = input.consumePressed();
  if (pressed.has('Enter') && screen === SCREEN_TITLE) {
    audio.unlock();
    screen = SCREEN_PLAY;
    announce('Survey launched. Chart all six worlds, then return to Haven Station.');
    return;
  }
  if ((pressed.has('KeyP') || pressed.has('Escape')) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSE)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
    return;
  }
  if (pressed.has('KeyR') && (screen === SCREEN_OVER || screen === SCREEN_PAUSE)) {
    resetWorld(world);
    screen = SCREEN_TITLE;
    return;
  }
  if (screen !== SCREEN_PLAY) return;

  const click = input.takeClick();
  if (click !== null) handleClick(click);

  const keys = input.thrustVector();
  const hasKeys = Math.hypot(keys.x, keys.y) > 0.05;
  // A manual burn overrides the nav course.
  if (hasKeys) world.state.navTarget = null;
  const thrust = hasKeys ? keys : navThrust();
  const scanHeld = input.scanHeld || world.state.scanTarget !== null;
  const events = stepWorld(world, dt, thrust, scanHeld);
  audio.setThrust(world.state.ship.thrusting);
  if (world.state.scanTarget !== null && Math.random() < dt * 2) audio.scanPing();
  handleEvents(events);
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  draw(ctx, world, screen, best);
  requestAnimationFrame(frame);
}

// A screenshot scene stages the real game and holds one frame: no loop, no input.
if (shot !== null) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  best = staged.best;
  draw(ctx, world, screen, best);
} else {
  requestAnimationFrame(frame);
}
