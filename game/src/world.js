// The star system: its bodies, their resources and discoveries, the ship's physics, the
// scan, the fuel and the mission clock. Pure simulation: no drawing and no input here, so a
// screenshot scene can play the same rules forward and land on the same frame every time.
import { FUEL, MISSION, SCAN, SHIP, WORLD } from './config.js';
import { createRandom } from './random.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_PICKUP = 2;
export const EVENT_REFUEL = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE_FUEL = 16;
export const EVENT_LOSE_TIME = 32;
export const EVENT_OVER = EVENT_WIN | EVENT_LOSE_FUEL | EVENT_LOSE_TIME;

/** The bodies of the Kestrel system, in the order a surveyor charts them. */
export function buildBodies() {
  return [
    {
      id: 'haven', name: 'Haven Station', kind: 'station', x: 420, y: 1800, radius: 46,
      color: '#8be9c9', ring: '#3fae8c', surface: 'crater',
      blurb: 'Home port. Refuel here before the long dark.',
      resource: null, value: 0, refuel: true, charted: false,
    },
    {
      id: 'cinderfall', name: 'Cinderfall', kind: 'planet', x: 1250, y: 640, radius: 66,
      color: '#ff7a45', ring: '#c22e12', surface: 'lava',
      blurb: 'An ember world, still cooling from its birth.',
      resource: 'Ember Ore', value: 40, refuel: false, charted: false,
    },
    {
      id: 'glacier', name: "Glacier's Tear", kind: 'moon', x: 2650, y: 520, radius: 48,
      color: '#bfe9ff', ring: '#5f9ec7', surface: 'ice',
      blurb: 'A frozen moon with a bright eye of meltwater.',
      resource: 'Ice-core Data', value: 30, refuel: false, charted: false,
    },
    {
      id: 'lantern', name: 'Hollow Lantern', kind: 'station', x: 3650, y: 1080, radius: 42,
      color: '#e8d27a', ring: '#9c7f2e', surface: 'derelict',
      blurb: 'A derelict station, dark — but its fuel tanks still answer.',
      resource: 'Lantern Relic', value: 50, refuel: true, charted: false,
    },
    {
      id: 'vermilion', name: 'Vermilion Deep', kind: 'giant', x: 3950, y: 2620, radius: 112,
      color: '#e86a92', ring: '#c94f78', surface: 'bands',
      blurb: 'A gas giant banded in rose and rust, storms below.',
      resource: 'Storm Data', value: 35, refuel: false, charted: false,
    },
    {
      id: 'shatterbelt', name: 'The Shatterbelt', kind: 'field', x: 2150, y: 2950, radius: 92,
      color: '#c9b8a3', ring: '#8a7a68', surface: 'rocks',
      blurb: 'A shattered world, still drifting in pieces.',
      resource: 'Shatter Ore', value: 45, refuel: false, charted: false,
    },
    {
      id: 'beacon', name: 'Pale Beacon', kind: 'comet', x: 760, y: 3050, radius: 36,
      color: '#a8c8ff', ring: '#6d8fd0', surface: 'comet',
      blurb: 'A lonely observatory riding a comet home.',
      resource: 'Beacon Relic', value: 60, refuel: false, charted: false,
    },
  ];
}

/** One survey target at a time: which body, how far its scan has run. */
function freshScan() {
  return { body: null, progress: 0 };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: random() * WORLD.width, y: random() * WORLD.height,
      size: 0.6 + random() * 1.8, twinkle: random() * Math.PI * 2,
    });
  }
  const pickups = [];
  for (let i = 0; i < SCAN.pickupCount; i += 1) {
    pickups.push({
      x: 300 + random() * (WORLD.width - 600),
      y: 300 + random() * (WORLD.height - 600),
      taken: false, phase: random() * Math.PI * 2,
    });
  }
  const state = {
    seed,
    time: 0,
    timeLeft: MISSION.timeLimit,
    fuel: FUEL.max,
    resources: 0,
    ore: 0,
    data: 0,
    relics: 0,
    charted: 0,
    chartGoal: 6,
    ship: { x: 420, y: 1560, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    navTarget: null,
    scan: freshScan(),
    scanTarget: null,
    log: [],
    bodies: buildBodies(),
    stars,
    pickups,
    over: false,
    won: false,
    loseReason: '',
    message: '',
    messageTime: 0,
  };
  state.log.push('06:00 — Survey launched from Haven Station. Chart all six worlds, then come home.');
  return { state, random };
}

export function homeBody(world) {
  return world.state.bodies[0];
}

export function chartableBodies(world) {
  return world.state.bodies.filter((body) => body.resource !== null);
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function addLog(world, text) {
  world.state.log.push(text);
  if (world.state.log.length > 9) world.state.log.shift();
}

function bankResource(world, body) {
  const state = world.state;
  state.resources += body.value;
  if (body.resource.includes('Ore')) state.ore += body.value;
  else if (body.resource.includes('Data')) state.data += body.value;
  else state.relics += body.value;
}

function nearestBodyInScanRange(world) {
  const { ship } = world.state;
  let best = null;
  let bestDistance = Infinity;
  for (const body of world.state.bodies) {
    if (body.resource === null || body.charted) continue;
    const d = distance(ship.x, ship.y, body.x, body.y) - body.radius;
    if (d < MISSION.scanReach && d < bestDistance) {
      best = body;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * One fixed step of the survey. `thrust` is {x, y} in -1..1 (keyboard or nav autopilot),
 * `scanHeld` is true while the player holds the scan key or a scan target is clicked.
 * Returns a bitmask of the events that fired this step.
 */
export function stepWorld(world, dt, thrust, scanHeld) {
  const state = world.state;
  if (state.over) return 0;
  let events = 0;
  state.time += dt;
  state.timeLeft = Math.max(0, MISSION.timeLimit - state.time);
  if (state.messageTime > 0) state.messageTime -= dt;

  // Thrust: fuel burns, the ship accelerates, and it keeps drifting when you let go.
  const ship = state.ship;
  const magnitude = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = false;
  if (magnitude > 0.05 && state.fuel > 0) {
    const nx = thrust.x / Math.max(1, magnitude);
    const ny = thrust.y / Math.max(1, magnitude);
    ship.vx += nx * SHIP.thrust * dt;
    ship.vy += ny * SHIP.thrust * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.thrusting = true;
    state.fuel = Math.max(0, state.fuel - FUEL.burnPerSecond * dt);
  }
  // Gentle drag keeps the drift readable without ever stopping the ship dead.
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y + ship.vy * dt));

  // Refuel at Haven Station or the Hollow Lantern's tanks.
  for (const body of state.bodies) {
    if (!body.refuel) continue;
    if (distance(ship.x, ship.y, body.x, body.y) < body.radius + 90 && state.fuel < FUEL.max) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
      if (state.fuel >= FUEL.max - 0.01) {
        events |= EVENT_REFUEL;
        state.message = `${body.name}: tanks full.`;
        state.messageTime = 2.5;
      }
    }
  }

  // Ore pickups drifting between the worlds.
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    if (distance(ship.x, ship.y, pickup.x, pickup.y) < SHIP.radius + SCAN.pickupRadius) {
      pickup.taken = true;
      state.resources += SCAN.pickupValue;
      state.ore += SCAN.pickupValue;
      events |= EVENT_PICKUP;
      state.message = `Salvaged drifting ore (+${SCAN.pickupValue}).`;
      state.messageTime = 2;
    }
  }

  // Scanning: hold near an uncharted world and the survey answers.
  const target = scanHeld ? nearestBodyInScanRange(world) : null;
  if (target !== null && (state.scan.body === null || state.scan.body === target)) {
    state.scan.body = target;
    state.scan.progress += dt / MISSION.scanSeconds;
    state.scanTarget = target;
    if (state.scan.progress >= 1) {
      target.charted = true;
      state.charted += 1;
      bankResource(world, target);
      addLog(world, `${target.name} charted — ${target.resource} +${target.value}. ${target.blurb}`);
      state.message = `${target.name} charted! ${target.resource} +${target.value}`;
      state.messageTime = 3;
      state.scan = freshScan();
      state.scanTarget = null;
      events |= EVENT_SCAN_DONE;
    }
  } else {
    state.scan = freshScan();
    state.scanTarget = null;
  }

  // Coming home with a full chart ends the mission.
  const haven = homeBody(world);
  if (state.charted >= state.chartGoal
    && distance(ship.x, ship.y, haven.x, haven.y) < MISSION.homeRadius) {
    state.over = true;
    state.won = true;
    addLog(world, `All six worlds charted. Survey complete — ${state.resources} survey value brought home.`);
    events |= EVENT_WIN;
    return events;
  }

  // Out of fuel, adrift far from any depot, or out of time: the survey ends.
  if (state.fuel <= 0 && speed < 12) {
    const nearDepot = state.bodies.some(
      (body) => body.refuel && distance(ship.x, ship.y, body.x, body.y) < body.radius + 90,
    );
    if (!nearDepot) {
      state.over = true;
      state.won = false;
      state.loseReason = 'Out of fuel, adrift in the dark.';
      events |= EVENT_LOSE_FUEL;
      return events;
    }
  }
  if (state.timeLeft <= 0) {
    state.over = true;
    state.won = false;
    state.loseReason = 'The mission clock ran out.';
    events |= EVENT_LOSE_TIME;
  }
  return events;
}

/** Reset the world to a fresh survey with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.state.seed);
  world.state = fresh.state;
  world.random = fresh.random;
}
