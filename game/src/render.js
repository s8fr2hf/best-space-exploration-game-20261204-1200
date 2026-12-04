// Everything the player sees: the starfield, the procedural planets, the ship, the HUD
// (fuel, time, resources, discovery log, minimap) and the title, pause and end screens.
// The camera follows the ship; the world is bigger than one screen, so the minimap is how
// a surveyor reads the whole system at a glance.
import { FIELD, MISSION, PALETTE, FONT, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

/** The camera: centred on the ship, clamped so it never shows past the system's edge. */
export function cameraFor(state) {
  const x = Math.min(
    WORLD.width - FIELD.width,
    Math.max(0, state.ship.x - FIELD.width / 2),
  );
  const y = Math.min(
    WORLD.height - FIELD.height,
    Math.max(0, state.ship.y - FIELD.height / 2),
  );
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color ?? PALETTE.text;
  ctx.font = `${weight ?? 400} ${size}px ${FONT}`;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawStars(ctx, world, camera) {
  const { state } = world;
  for (const star of state.stars) {
    const sx = star.x - camera.x * 0.92;
    const sy = star.y - camera.y * 0.92;
    if (sx < -4 || sx > FIELD.width + 4 || sy < -4 || sy > FIELD.height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.4 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/** One body's surface, drawn procedurally from its kind and colour. */
function drawBody(ctx, body, time) {
  const { x, y, radius: r } = body;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.9);
  glow.addColorStop(0, body.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const base = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  base.addColorStop(0, body.color);
  base.addColorStop(1, body.ring);
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (body.surface === 'lava') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r + i * r * 0.4, y - r * 0.5 + i * 6);
      ctx.lineTo(x - r * 0.3 + i * r * 0.3, y + r * 0.2);
      ctx.lineTo(x + r * 0.2, y + r * 0.6 - i * 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60, 10, 0, 0.55)';
    ctx.beginPath();
    ctx.arc(x + r * 0.3, y - r * 0.4, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.surface === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r, y - r * 0.5 + i * r * 0.45);
      ctx.quadraticCurveTo(x, y - r * 0.3 + i * r * 0.4, x + r, y - r * 0.55 + i * r * 0.45);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120, 200, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y + r * 0.25, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.surface === 'bands') {
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(60,0,20,0.22)';
      ctx.fillRect(x - r, y - r + i * (r / 3), r * 2, r / 3);
    }
    ctx.fillStyle = 'rgba(255,240,220,0.75)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.25, y + r * 0.3, r * 0.34, r * 0.18, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body.ring;
    ctx.beginPath();
    ctx.ellipse(x + r * 0.25, y + r * 0.3, r * 0.2, r * 0.09, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.surface === 'rocks') {
    ctx.fillStyle = body.color;
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      const d = r * (0.25 + (i % 3) * 0.28);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (body.surface === 'derelict' || body.surface === 'crater') {
    ctx.strokeStyle = body.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    if (body.surface === 'derelict') {
      ctx.strokeStyle = 'rgba(255,209,102,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.5, y - r * 0.5);
      ctx.lineTo(x + r * 1.15, y - r * 1.15);
      ctx.stroke();
    }
  } else if (body.surface === 'comet') {
    const tail = ctx.createLinearGradient(x, y, x - r * 4, y + r * 2);
    tail.addColorStop(0, 'rgba(168,200,255,0.7)');
    tail.addColorStop(1, 'rgba(168,200,255,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y - r * 0.4);
    ctx.lineTo(x - r * 4, y + r * 1.6);
    ctx.lineTo(x - r * 3.4, y + r * 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Thin orbit ring and name.
  ctx.strokeStyle = 'rgba(184, 196, 232, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r + 10, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, body.name, x, y - r - 18, 15, PALETTE.text, 'center', 600);
  if (body.charted) {
    text(ctx, '✓ CHARTED', x, y + r + 26, 12, PALETTE.scanRing, 'center', 700);
  } else if (body.refuel) {
    text(ctx, 'REFUEL', x, y + r + 26, 12, PALETTE.fuel, 'center', 700);
  }
}

function drawShip(ctx, state, camera) {
  const ship = state.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 8;
    const flame = ctx.createLinearGradient(0, 12, 0, 12 + flicker + 14);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, PALETTE.flame);
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flicker + 12);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // A survey skiff: a slim dart silhouette with swept wings and a lit canopy.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(5, -6);
  ctx.lineTo(16, 8);
  ctx.lineTo(7, 6);
  ctx.lineTo(4, 12);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-7, 6);
  ctx.lineTo(-16, 8);
  ctx.lineTo(-5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipTrim;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(3, -4);
  ctx.lineTo(-3, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7ef0c1';
  ctx.beginPath();
  ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav line to the clicked target, and the scan ring while a survey runs.
  if (state.navTarget !== null) {
    ctx.strokeStyle = PALETTE.navLine;
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(state.navTarget.x - camera.x, state.navTarget.y - camera.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(state.navTarget.x - camera.x, state.navTarget.y - camera.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.scanTarget !== null) {
    const body = state.scanTarget;
    const bx = body.x - camera.x;
    const by = body.y - camera.y;
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, body.radius + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
    ctx.stroke();
    text(ctx, `SCANNING ${body.name.toUpperCase()}… ${Math.floor(state.scan.progress * 100)}%`,
      bx, by - body.radius - 38, 13, PALETTE.scanRing, 'center', 700);
  }
}

function drawPickups(ctx, state, camera) {
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    const x = pickup.x - camera.x;
    const y = pickup.y - camera.y;
    if (x < -20 || x > FIELD.width + 20 || y < -20 || y > FIELD.height + 20) continue;
    const bob = Math.sin(state.time * 2 + pickup.phase) * 3;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  // Top-left: fuel, time, resources.
  panel(ctx, 16, 14, 340, 126);
  text(ctx, 'FUEL', 30, 38, 12, PALETTE.muted, 'left', 700);
  const fuelW = 210;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, 84, 26, fuelW, 14, 7);
  ctx.fill();
  ctx.fillStyle = state.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
  roundRect(ctx, 84, 26, fuelW * (state.fuel / 100), 14, 7);
  ctx.fill();
  text(ctx, `${Math.round(state.fuel)}%`, 302, 38, 13, PALETTE.text, 'left', 700);
  text(ctx, 'TIME', 30, 64, 12, PALETTE.muted, 'left', 700);
  text(ctx, formatTime(state.timeLeft), 84, 64, 15, PALETTE.time, 'left', 700);
  text(ctx, 'SURVEY VALUE', 30, 90, 12, PALETTE.muted, 'left', 700);
  text(ctx, `${state.resources}`, 128, 90, 17, PALETTE.resource, 'left', 700);
  text(ctx, `ore ${state.ore} · data ${state.data} · relics ${state.relics}`, 30, 114, 12, PALETTE.muted, 'left');

  // Top-right: objective and minimap.
  panel(ctx, FIELD.width - 236, 14, 220, 178);
  text(ctx, `CHARTED  ${state.charted} / ${state.chartGoal}`, FIELD.width - 126, 38, 13, PALETTE.text, 'center', 700);
  text(ctx, state.charted >= state.chartGoal ? 'Return to Haven Station' : 'Chart every world',
    FIELD.width - 126, 58, 11, PALETTE.muted, 'center');
  const mapX = FIELD.width - 226;
  const mapY = 68;
  const mapW = 200;
  const mapH = 114;
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.9)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = 'rgba(120, 160, 255, 0.35)';
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  for (const body of state.bodies) {
    ctx.fillStyle = body.charted ? PALETTE.scanRing : body.color;
    ctx.beginPath();
    ctx.arc(mapX + body.x * sx, mapY + body.y * sy, body.kind === 'giant' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX + state.ship.x * sx, mapY + state.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(mapX + state.ship.x * sx, mapY + state.ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();

  // Bottom-right: the discovery log.
  const logLines = state.log.slice(-6);
  const logH = 34 + logLines.length * 19;
  panel(ctx, FIELD.width - 436, FIELD.height - 16 - logH, 420, logH);
  text(ctx, 'DISCOVERY LOG', FIELD.width - 420, FIELD.height - logH + 20, 12, PALETTE.accent, 'left', 700);
  logLines.forEach((line, i) => {
    const shown = line.length > 62 ? `${line.slice(0, 61)}…` : line;
    text(ctx, shown, FIELD.width - 420, FIELD.height - logH + 42 + i * 19, 12, PALETTE.logLine, 'left');
  });

  // Bottom-left: controls.
  text(ctx, 'WASD / arrows — thrust    ·    click — set course / scan a world    ·    E — scan    ·    P — pause',
    18, FIELD.height - 22, 12, PALETTE.muted, 'left');

  // Centre flash message.
  if (state.messageTime > 0 && state.message !== '') {
    ctx.globalAlpha = Math.min(1, state.messageTime);
    text(ctx, state.message, FIELD.width / 2, 150, 18, PALETTE.accent, 'center', 700);
    ctx.globalAlpha = 1;
  }
}

/** The title's backdrop: a screen-full starfield and four of the system's worlds placed as
 * a star map, so the first frame already reads as a space exploration game. */
function drawTitleBackdrop(ctx, world) {
  const { state } = world;
  const random = createRandom(state.seed * 7 + 3);
  for (let i = 0; i < 240; i += 1) {
    const x = random() * FIELD.width;
    const y = random() * FIELD.height;
    const size = 0.6 + random() * 1.9;
    ctx.globalAlpha = 0.35 + 0.65 * random();
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
  // Four worlds, placed around the title text: the ember world, the gas giant, the ice
  // moon and home, each drawn by the same code that draws them in play.
  const placed = [
    { body: state.bodies[1], x: 1120, y: 150 },
    { body: state.bodies[4], x: 1130, y: 600 },
    { body: state.bodies[2], x: 170, y: 140 },
    { body: state.bodies[0], x: 165, y: 590 },
  ];
  for (const { body, x, y } of placed) {
    drawBody(ctx, { ...body, x, y }, state.time);
  }
}

function drawTitle(ctx, world, best) {
  const { state } = world;
  drawTitleBackdrop(ctx, world);
  ctx.fillStyle = 'rgba(3, 5, 12, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'STARLIGHT DRIFT', FIELD.width / 2, 218, 64, PALETTE.title, 'center', 800);
  text(ctx, 'A survey of the Kestrel system', FIELD.width / 2, 258, 20, PALETTE.accent, 'center', 600);
  text(ctx, 'Chart all six worlds, gather their resources, and bring the survey home',
    FIELD.width / 2, 296, 16, PALETTE.text, 'center');
  text(ctx, 'before your fuel or your time runs out.', FIELD.width / 2, 320, 16, PALETTE.text, 'center');
  text(ctx, 'WASD / arrows — thrust      ·      click a world to set course, E to scan',
    FIELD.width / 2, 386, 15, PALETTE.muted, 'center');
  text(ctx, 'Refuel at Haven Station and the Hollow Lantern  ·  Ore, data and relics raise your survey value',
    FIELD.width / 2, 412, 15, PALETTE.muted, 'center');
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER TO LAUNCH', FIELD.width / 2, 478, 22, PALETTE.accent, 'center', 800);
  ctx.globalAlpha = 1;
  if (best > 0) text(ctx, `Best survey value: ${best}`, FIELD.width / 2, 516, 14, PALETTE.muted, 'center');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'PAUSED', FIELD.width / 2, 330, 48, PALETTE.title, 'center', 800);
  text(ctx, 'P to resume  ·  R to restart the survey', FIELD.width / 2, 380, 16, PALETTE.muted, 'center');
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (state.won) {
    text(ctx, 'SURVEY COMPLETE', FIELD.width / 2, 250, 52, PALETTE.scanRing, 'center', 800);
    text(ctx, 'All six worlds charted. The Kestrel system is mapped, and you are home.',
      FIELD.width / 2, 296, 17, PALETTE.text, 'center');
  } else {
    text(ctx, 'SURVEY LOST', FIELD.width / 2, 250, 52, PALETTE.fuelLow, 'center', 800);
    text(ctx, state.loseReason, FIELD.width / 2, 296, 17, PALETTE.text, 'center');
  }
  text(ctx, `Survey value  ${state.resources}      Worlds charted  ${state.charted} / ${state.chartGoal}      Time used  ${formatTime(MISSION.timeLimit - state.timeLeft)}`,
    FIELD.width / 2, 352, 16, PALETTE.text, 'center', 600);
  text(ctx, 'PRESS R TO FLY AGAIN', FIELD.width / 2, 420, 20, PALETTE.accent, 'center', 800);
}

/** Draw the whole frame for the given screen. */
export function draw(ctx, world, screen, best) {
  const { state } = world;
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world, best);
    return;
  }
  const camera = cameraFor(state);
  const space = ctx.createRadialGradient(
    FIELD.width / 2, FIELD.height / 2, 100, FIELD.width / 2, FIELD.height / 2, 900,
  );
  space.addColorStop(0, PALETTE.deepSpace);
  space.addColorStop(1, PALETTE.backdrop);
  ctx.fillStyle = space;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawStars(ctx, world, camera);
  for (const body of state.bodies) {
    const copy = { ...body, x: body.x - camera.x, y: body.y - camera.y };
    if (copy.x < -260 || copy.x > FIELD.width + 260 || copy.y < -260 || copy.y > FIELD.height + 260) continue;
    drawBody(ctx, copy, state.time);
  }
  drawPickups(ctx, state, camera);
  drawShip(ctx, state, camera);
  drawHud(ctx, state);
  if (screen === SCREEN_PAUSE) drawPause(ctx);
  if (screen === SCREEN_OVER) drawOver(ctx, state);
}
