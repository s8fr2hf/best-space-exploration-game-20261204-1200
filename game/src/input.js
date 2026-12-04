// Keyboard and mouse: WASD or arrows thrust, E or a click scans, click sets a nav target,
// Enter starts, P pauses, R restarts. The world only ever sees a thrust vector and a scan
// flag; this file owns turning keys and clicks into those.
import { FIELD } from './config.js';

const THRUST_KEYS = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    /** Clicked world point the ship should drift toward, or null. */
    clickPoint: null,
    /** The body a click asked to scan, or null. */
    clickScanBody: null,
    /** True while the scan key is held. */
    scanHeld: false,
    pressed: new Set(),
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    input.pressed.add(event.code);
    if (event.code === 'KeyE') input.scanHeld = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'KeyE') input.scanHeld = false;
  }
  function onBlur() {
    keys.clear();
    input.scanHeld = false;
  }
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    input.clickPoint = {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
    input.clickScanBody = null;
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  /** The thrust vector from the keys held this frame, in -1..1 per axis. */
  input.thrustVector = function thrustVector() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const dir = THRUST_KEYS[code];
      if (dir !== undefined) {
        x += dir.x;
        y += dir.y;
      }
    }
    return { x, y };
  };

  /** One-shot keys pressed since the last call (Enter, KeyP, KeyR, Escape, Space). */
  input.consumePressed = function consumePressed() {
    const out = new Set(input.pressed);
    input.pressed.clear();
    return out;
  };

  /** A click the game has not handled yet, in logical canvas coordinates. */
  input.takeClick = function takeClick() {
    const point = input.clickPoint;
    input.clickPoint = null;
    return point;
  };

  return input;
}
