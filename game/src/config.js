// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The star system the ship explores, in world coordinates. */
export const WORLD = { width: 4800, height: 3600 };

export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 340,
  /** Velocity kept per second while coasting: drift you can see. */
  drag: 0.25,
  turnRate: 5.2,
};

export const FUEL = {
  max: 100,
  /** Units burned per second of full thrust. */
  burnPerSecond: 2.1,
  /** Fuel a depot gives back per second while docked in range. */
  refuelPerSecond: 45,
};

export const MISSION = {
  /** Seconds on the mission clock. */
  timeLimit: 360,
  /** Seconds a scan takes, holding still near a body. */
  scanSeconds: 1.8,
  /** Extra reach beyond a body's edge in which a scan can run. */
  scanReach: 150,
  /** How close to Haven Station the ship must be to complete the mission. */
  homeRadius: 240,
};

export const SCAN = {
  /** Ore pickups scattered between the worlds. */
  pickupCount: 12,
  pickupValue: 5,
  pickupRadius: 16,
};

export const PALETTE = {
  backdrop: '#05070f',
  deepSpace: '#0a0e22',
  star: '#e8ecff',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelBorder: 'rgba(120, 160, 255, 0.35)',
  text: '#e8ecff',
  muted: '#9aa7cc',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  fuelLow: '#ff6b5e',
  time: '#8be9c9',
  resource: '#ffd166',
  logLine: '#b8c4e8',
  navLine: 'rgba(255, 209, 102, 0.55)',
  scanRing: '#7ef0c1',
  ship: '#dfe6ff',
  shipTrim: '#ff9f43',
  flame: '#ffb347',
  title: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey value is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-drift.best';
