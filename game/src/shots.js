// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (thrust toward
// the next uncharted world, brake as it closes, hold still to scan, refuel at the Hollow
// Lantern when the tanks run low, then fly home), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, chartableBodies, homeBody, resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
/** The play scene stops the moment the third world is charted, half a second later: the
 * ship sits beside a world it just surveyed, the log already holds three discoveries. */
const PLAY_CHARTED = 3;
const PLAY_SETTLE_SECONDS = 0.5;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;
/** How far the play autopilot lets the ship drift from its course before it corrects. */
const PLAY_BRAKE = 260;
const END_BRAKE = 320;

/** A thrust vector toward `target` that brakes as the ship closes on it. */
function steerTo(state, target, brakeDistance) {
  const dx = target.x - state.ship.x;
  const dy = target.y - state.ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 30) return { x: 0, y: 0 };
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const toward = { x: dx / distance, y: dy / distance };
  const closing = state.ship.vx * toward.x + state.ship.vy * toward.y;
  // Brake when the stopping distance would carry the ship past the target.
  if (closing > 0 && distance < brakeDistance && closing * closing > 2 * 300 * distance * 0.4) {
    return { x: -toward.x, y: -toward.y };
  }
  if (speed > 300 && closing > 260) return { x: 0, y: 0 };
  return toward;
}

/**
 * The autopilot's next goal: the nearest uncharted world, the Hollow Lantern when fuel is
 * low, or Haven Station once every world is charted.
 */
function nextGoal(world) {
  const state = world.state;
  const lantern = state.bodies.find((body) => body.id === 'lantern');
  if (state.fuel < 45 && lantern !== null && !lantern.charted) return lantern;
  if (state.fuel < 30 && lantern !== null) return lantern;
  const uncharted = chartableBodies(world).filter((body) => !body.charted);
  if (uncharted.length === 0) return homeBody(world);
  let best = uncharted[0];
  let bestDistance = Infinity;
  for (const body of uncharted) {
    const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (d < bestDistance) {
      best = body;
      bestDistance = d;
    }
  }
  return best;
}

/** One autopilot step: steer, and scan whenever a world is close enough to answer. */
function autopilotStep(world, brakeDistance) {
  const state = world.state;
  const goal = nextGoal(world);
  const distance = Math.hypot(goal.x - state.ship.x, goal.y - state.ship.y);
  const inScanRange = goal.resource !== null && !goal.charted
    && distance < goal.radius + 150;
  if (inScanRange) {
    // Hold still while the scan runs: brake hard, then scan.
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    if (speed > 25) {
      return stepWorld(world, STEP, {
        x: -state.ship.vx / speed, y: -state.ship.vy / speed,
      }, true);
    }
    return stepWorld(world, STEP, { x: 0, y: 0 }, true);
  }
  return stepWorld(world, STEP, steerTo(state, goal, brakeDistance), false);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  // Fresh world, same seed: the caller hands us a world built from the seed in the URL.
  resetWorld(world);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, STEP, { x: 0, y: 0 }, false);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (autopilotStep(world, PLAY_BRAKE) & EVENT_OVER) break;
      if (world.state.charted >= PLAY_CHARTED) break;
    }
    for (let index = 0; index < PLAY_SETTLE_SECONDS / STEP; index += 1) {
      stepWorld(world, STEP, { x: 0, y: 0 }, false);
    }
    return { screen: SCREEN_PLAY, best: world.state.resources };
  }
  const brake = END_BRAKE;
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    if (autopilotStep(world, brake) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.resources };
}
