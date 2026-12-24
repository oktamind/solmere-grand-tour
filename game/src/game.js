// Solmere — game state and simulation: walk, drive, discover, deliver.
// Rendering lives in render.js; this file only moves the world.

import {
  WORLD, LANDMARKS, QUESTS, STARS, VEHICLES, ROAD,
  buildBuildings, buildScatter, findRoute, inWater, onRoad, makeRng,
} from './world.js';
import { sfx, setEngine } from './audio.js';

export const VIEW = { w: 1280, h: 720 };

export function createGame(seed = 7) {
  const buildings = buildBuildings();
  const rng = makeRng(seed * 7919 + 13);
  const state = {
    mode: 'title', // title | play | map | pause | win
    time: 0,
    dayT: 0.32, // 0 dawn … 0.5 noon … 1 night, wraps
    player: {
      x: 1180, y: 2960, vx: 0, vy: 0, angle: -Math.PI / 2, speed: 0,
      walkPhase: 0, hop: 0, hopV: 0, stamina: 1, inCar: null, stepT: 0,
    },
    camera: { x: 1180, y: 2820, zoom: 0.92, shake: 0 },
    vehicles: VEHICLES.map((v) => ({ ...v, vx: 0, vy: 0, speed: 0, steer: 0 })),
    questIndex: 0,
    questDone: 0,
    coins: 0,
    stars: STARS.map(([x, y]) => ({ x, y, taken: false })),
    discovered: new Set(['port']),
    toast: null,
    banner: null,
    particles: [],
    floaters: [],
    waypoint: null,
    guide: true, // gold route line; G toggles it for free navigation
    route: [],
    routeT: 0,
    startedAt: 0,
    finishedIn: 0,
    muted: false,
    buildings,
    scatter: buildScatter(buildings),
    npcs: makeNpcs(rng),
    traffic: makeTraffic(rng),
    birds: makeBirds(rng),
    boats: [
      { x: 900, y: 3300, angle: 0.4, speed: 26, hue: '#e94f37' },
      { x: 4700, y: 1200, angle: 2.4, speed: 20, hue: '#2a9d8f' },
      { x: 2620, y: 1980, angle: 0, speed: 0, hue: '#f2a007' },
    ],
    coinPickups: makeCoins(rng),
    input: { keys: new Set(), joyX: 0, joyY: 0, touchAction: false, mouseX: 640, mouseY: 360 },
    stats: { distance: 0, drives: 0, jumps: 0 },
  };
  refreshRoute(state);
  return state;
}

function makeNpcs(rng) {
  const spots = [
    [1260, 2740, 'June'], [1120, 2900, 'Piotr'], [1240, 2660, 'Ana'],
    [2260, 820, 'Marta'], [1560, 1780, 'Old Bram'], [4580, 1820, 'Keeper Lio'],
    [4120, 3060, 'Sana'], [3980, 880, 'Dr. Vela'], [2620, 1600, 'Finn'],
    [3520, 2380, 'Rhea'], [1080, 940, 'Noor'],
  ];
  const colors = ['#e94f37', '#2a9d8f', '#f2a007', '#7b5ea7', '#3d5a80', '#588157'];
  return spots.map(([x, y, name], i) => ({
    x, y, homeX: x, homeY: y, name, angle: rng() * 6.28,
    color: colors[i % colors.length], phase: rng() * 6.28, wanderT: rng() * 4,
  }));
}

function makeTraffic(rng) {
  const colors = ['#4cc9f0', '#f72585', '#ffd166', '#06d6a0', '#e0e6ed', '#ff8c42'];
  return Array.from({ length: 7 }, (_, i) => ({
    seg: Math.floor(rng() * (ROAD.length - 1)),
    t: rng(), dir: i % 2 ? 1 : -1,
    speed: 150 + rng() * 90, color: colors[i % colors.length],
    x: 0, y: 0, angle: 0,
  }));
}

function makeBirds(rng) {
  return Array.from({ length: 14 }, () => ({
    x: rng() * WORLD.w, y: rng() * WORLD.h,
    angle: rng() * 6.28, speed: 55 + rng() * 45, phase: rng() * 6.28,
  }));
}

function makeCoins(rng) {
  const coins = [];
  // Coin trails along the road reward choosing the scenic route.
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i], [bx, by] = ROAD[i + 1];
    const n = Math.floor(Math.hypot(bx - ax, by - ay) / 260);
    for (let k = 1; k <= n; k++) {
      coins.push({ x: ax + (bx - ax) * (k / (n + 1)) + 34, y: ay + (by - ay) * (k / (n + 1)), taken: false, phase: rng() * 6.28 });
    }
  }
  return coins;
}

export function currentQuest(state) {
  return QUESTS[state.questIndex] || null;
}

export function refreshRoute(state) {
  const target = state.waypoint || currentQuest(state);
  if (!target) { state.route = []; return; }
  state.route = findRoute(state.player.x, state.player.y, target.x, target.y);
}

function toast(state, title, sub) {
  state.toast = { title, sub, t: 4.2 };
}

export function burst(state, x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: 0.55 + Math.random() * 0.5, max: 1.05, color, size: 2.5 + Math.random() * 3.5,
    });
  }
}

function floater(state, x, y, text, color = '#ffd166') {
  state.floaters.push({ x, y, text, color, t: 1.5 });
}

function solidAt(state, x, y, radius) {
  for (const b of state.buildings) {
    if (Math.abs(b.x - x) < b.w / 2 + radius && Math.abs(b.y - y) < b.h / 2 + radius) return true;
  }
  return false;
}

function tryMove(state, obj, dx, dy, radius, canSwim = false) {
  const nx = obj.x + dx, ny = obj.y + dy;
  const blocked = (x, y) => solidAt(state, x, y, radius)
    || (!canSwim && inWater(x, y) && !onRoad(x, y, 52));
  if (!blocked(nx, ny)) { obj.x = nx; obj.y = ny; return true; }
  if (!blocked(nx, obj.y)) { obj.x = nx; return true; }
  if (!blocked(obj.x, ny)) { obj.y = ny; return true; }
  return false;
}

export function startPlay(state) {
  if (state.mode === 'title') {
    state.mode = 'play';
    state.startedAt = state.time;
    toast(state, 'The Grand Tour begins', 'Eight tasks, one island. Follow the gold route — or wander.');
    sfx.quest();
  }
}

export function restart(state) {
  const fresh = createGame(7);
  Object.assign(state, fresh);
  state.mode = 'play';
  state.startedAt = state.time;
}

export function interact(state) {
  const p = state.player;
  if (p.inCar) {
    const car = p.inCar;
    p.inCar = null;
    p.x = car.x + Math.cos(car.angle + Math.PI / 2) * 44;
    p.y = car.y + Math.sin(car.angle + Math.PI / 2) * 44;
    car.speed = 0;
    sfx.door(); setEngine(0, false);
    toast(state, car.name, 'Parked. Press E near a vehicle to drive.');
    return;
  }
  for (const car of state.vehicles) {
    if (Math.hypot(car.x - p.x, car.y - p.y) < 78) {
      p.inCar = car;
      state.stats.drives++;
      sfx.door();
      toast(state, car.name, 'W/S drive · A/D steer · Shift drift · H horn · E step out');
      return;
    }
  }
  // Talking to the nearest islander.
  for (const npc of state.npcs) {
    if (Math.hypot(npc.x - p.x, npc.y - p.y) < 70) {
      const lines = {
        June: 'June: “The lamp, the loaf, the whole tour — Solmere is yours today.”',
        Marta: 'Marta: “Windmill bread, still warm. Mind the falls path.”',
        'Old Bram': 'Old Bram: “Pines remember every traveller. Walk soft.”',
        'Keeper Lio': 'Keeper Lio: “A lit cape means safe ferries. Thank you.”',
        'Dr. Vela': 'Dr. Vela: “Clear skies tonight. The dome thanks you.”',
      };
      toast(state, npc.name, lines[npc.name] || `${npc.name}: “Fine day for the Grand Tour.”`);
      sfx.ui();
      return;
    }
  }
}

function completeQuest(state) {
  const q = currentQuest(state);
  if (!q) return;
  state.questDone++;
  state.questIndex++;
  state.coins += 25;
  burst(state, q.x, q.y, '#ffd166', 34, 210);
  floater(state, q.x, q.y - 60, '+25 coins', '#ffd166');
  const next = currentQuest(state);
  if (next) {
    toast(state, `✓ ${q.title}`, `Next: ${next.title} — ${next.text}`);
    sfx.quest();
  } else {
    state.finishedIn = state.time - state.startedAt;
    state.mode = 'win';
    sfx.win();
    setEngine(0, false);
  }
  refreshRoute(state);
}

export function update(state, dt) {
  state.time += dt;
  if (state.mode === 'title') {
    // Slow aerial drift over the port behind the title.
    state.camera.x = 1500 + Math.sin(state.time * 0.07) * 520;
    state.camera.y = 2500 + Math.cos(state.time * 0.05) * 380;
    state.camera.zoom = 0.62;
    updateAmbient(state, dt);
    return;
  }
  if (state.mode !== 'play') { updateAmbient(state, dt * 0.25); return; }

  state.dayT = (state.dayT + dt / 420) % 1; // a full day in seven minutes
  const p = state.player;
  const keys = state.input.keys;
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  const sprint = keys.has('shift');

  if (p.inCar) updateDriving(state, dt, { left, right, up, down, sprint });
  else updateWalking(state, dt, { left, right, up, down, sprint });

  // Camera follows with look-ahead; zoom opens up at speed.
  const focus = p.inCar || p;
  const lookX = focus.x + (focus.vx || 0) * 0.32;
  const lookY = focus.y + (focus.vy || 0) * 0.32;
  const k = 1 - Math.exp(-dt * 3.4);
  state.camera.x += (lookX - state.camera.x) * k;
  state.camera.y += (lookY - state.camera.y) * k;
  const targetZoom = p.inCar ? 0.86 - Math.min(0.22, Math.abs(p.inCar.speed) / 2600) : 1.02;
  state.camera.zoom += (targetZoom - state.camera.zoom) * (1 - Math.exp(-dt * 2));
  state.camera.shake = Math.max(0, state.camera.shake - dt * 14);

  updateAmbient(state, dt);
  checkPickups(state);
  checkDiscovery(state);

  // Quest arrival: close enough, and on foot when the task asks for feet.
  const q = currentQuest(state);
  if (q && Math.hypot(q.x - p.x, q.y - p.y) < 92) {
    if (q.mode === 'foot' && p.inCar) {
      if (!state.toast || state.toast.t < 0.4) toast(state, q.title, 'Step out (E) — this one is done on foot.');
    } else {
      completeQuest(state);
    }
  }

  state.routeT -= dt;
  if (state.routeT <= 0) { state.routeT = 1.2; refreshRoute(state); }
  if (state.toast) { state.toast.t -= dt; if (state.toast.t <= 0) state.toast = null; }
  for (const f of state.floaters) { f.t -= dt; f.y -= dt * 42; }
  state.floaters = state.floaters.filter((f) => f.t > 0);
  for (const pt of state.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateWalking(state, dt, input) {
  const p = state.player;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0) + state.input.joyX;
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0) + state.input.joyY;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  const wantsSprint = input.sprint && len > 0.1 && p.stamina > 0.02;
  const speed = wantsSprint ? 335 : 205;
  p.stamina = Math.max(0, Math.min(1, p.stamina + (wantsSprint ? -dt * 0.32 : dt * 0.22)));
  const slow = onRoad(p.x, p.y, 50) ? 1 : 0.86; // paths are faster than scrub
  p.vx = mx * speed * slow; p.vy = my * speed * slow;
  const moved = tryMove(state, p, p.vx * dt, p.vy * dt, 15);
  if (len > 0.1) {
    p.angle = Math.atan2(my, mx);
    p.walkPhase += dt * (wantsSprint ? 13 : 9);
    p.stepT -= dt;
    if (p.stepT <= 0 && p.hop === 0) { p.stepT = wantsSprint ? 0.24 : 0.34; sfx.step(); }
    if (moved) state.stats.distance += Math.hypot(p.vx, p.vy) * dt;
  }
  if (p.hop > 0 || p.hopV !== 0) {
    p.hop += p.hopV * dt; p.hopV -= 900 * dt;
    if (p.hop <= 0) { p.hop = 0; p.hopV = 0; burst(state, p.x, p.y + 14, '#ffffff', 6, 60); }
  }
  setEngine(0, false);
}

export function jump(state) {
  const p = state.player;
  if (state.mode === 'play' && !p.inCar && p.hop === 0) {
    p.hopV = 330; p.hop = 0.01; state.stats.jumps++; sfx.jump();
  }
}

function updateDriving(state, dt, input) {
  const p = state.player;
  const car = p.inCar;
  const throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0) - state.input.joyY;
  const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0) + state.input.joyX;
  car.steer += (steerIn - car.steer) * Math.min(1, dt * 9);
  const offRoad = !onRoad(car.x, car.y, 54);
  const topSpeed = car.top * (offRoad ? 0.55 : 1);
  if (throttle > 0) car.speed += car.accel * throttle * dt * (1 - Math.max(0, car.speed) / (topSpeed * 1.25));
  else if (throttle < 0) car.speed += (car.speed > 12 ? -720 : -car.accel * 0.55) * dt;
  car.speed -= car.speed * (offRoad ? 0.85 : 0.32) * dt; // drag
  if (Math.abs(car.speed) < 4 && throttle === 0) car.speed = 0;
  car.speed = Math.max(-190, Math.min(car.top * 1.08, car.speed));

  const grip = input.sprint ? car.grip * 0.45 : car.grip; // Shift = drift
  const turn = car.steer * grip * Math.min(1, Math.abs(car.speed) / 190) * Math.sign(car.speed || 1);
  car.angle += turn * dt * 0.62;
  const vx = Math.cos(car.angle) * car.speed;
  const vy = Math.sin(car.angle) * car.speed;
  car.vx = vx; car.vy = vy;
  const before = { x: car.x, y: car.y };
  const moved = tryMove(state, car, vx * dt, vy * dt, 26);
  if (!moved && Math.abs(car.speed) > 160) {
    state.camera.shake = 5; car.speed *= -0.22; burst(state, car.x, car.y, '#ffd166', 12, 150);
  } else if (car.x === before.x && car.y === before.y && Math.abs(car.speed) > 40) {
    car.speed *= 0.4;
  }
  p.x = car.x; p.y = car.y; p.angle = car.angle; p.vx = vx; p.vy = vy;
  state.stats.distance += Math.abs(car.speed) * dt;
  if (input.sprint && Math.abs(car.speed) > 240 && Math.abs(car.steer) > 0.5) {
    burst(state, car.x - Math.cos(car.angle) * 30, car.y - Math.sin(car.angle) * 30, '#e8e3d8', 2, 55);
  }
  setEngine(car.speed / car.top, true);
}

function updateAmbient(state, dt) {
  // Traffic drives the ring; islanders wander near home; birds cross the sky.
  for (const car of state.traffic) {
    const a = ROAD[car.seg], b = ROAD[(car.seg + 1) % ROAD.length];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    car.t += (car.speed * car.dir * dt) / segLen;
    if (car.t > 1) { car.t = 0; car.seg = (car.seg + 1) % (ROAD.length - 1); }
    if (car.t < 0) { car.t = 1; car.seg = (car.seg - 1 + ROAD.length - 1) % (ROAD.length - 1); }
    const a2 = ROAD[car.seg], b2 = ROAD[(car.seg + 1) % ROAD.length];
    const lane = car.dir > 0 ? 26 : -26;
    const ang = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]);
    car.x = a2[0] + (b2[0] - a2[0]) * car.t + Math.cos(ang + Math.PI / 2) * lane;
    car.y = a2[1] + (b2[1] - a2[1]) * car.t + Math.sin(ang + Math.PI / 2) * lane;
    car.angle = car.dir > 0 ? ang : ang + Math.PI;
  }
  for (const npc of state.npcs) {
    npc.wanderT -= dt;
    if (npc.wanderT <= 0) { npc.wanderT = 2 + Math.random() * 3.5; npc.angle = Math.random() * 6.28; }
    const nx = npc.x + Math.cos(npc.angle) * 34 * dt;
    const ny = npc.y + Math.sin(npc.angle) * 34 * dt;
    if (Math.hypot(nx - npc.homeX, ny - npc.homeY) < 150 && !inWater(nx, ny)) {
      npc.x = nx; npc.y = ny; npc.phase += dt * 7;
    } else npc.angle += Math.PI * 0.7;
  }
  for (const bird of state.birds) {
    bird.x += Math.cos(bird.angle) * bird.speed * dt;
    bird.y += Math.sin(bird.angle) * bird.speed * dt;
    bird.phase += dt * 9;
    if (bird.x < -80) bird.x = WORLD.w + 80;
    if (bird.x > WORLD.w + 80) bird.x = -80;
    if (bird.y < -80) bird.y = WORLD.h + 80;
    if (bird.y > WORLD.h + 80) bird.y = -80;
  }
  for (const boat of state.boats) {
    if (!boat.speed) continue;
    boat.x += Math.cos(boat.angle) * boat.speed * dt;
    boat.y += Math.sin(boat.angle) * boat.speed * dt;
    if (boat.x < 200 || boat.x > WORLD.w - 200 || boat.y < 200 || boat.y > WORLD.h - 200) boat.angle += Math.PI;
  }
}

function checkPickups(state) {
  const p = state.player;
  for (const coin of state.coinPickups) {
    if (!coin.taken && Math.hypot(coin.x - p.x, coin.y - p.y) < 42) {
      coin.taken = true; state.coins += 5;
      floater(state, coin.x, coin.y - 26, '+5', '#ffd166');
      burst(state, coin.x, coin.y, '#ffd166', 8, 90);
      sfx.coin();
    }
  }
  for (const star of state.stars) {
    if (!star.taken && Math.hypot(star.x - p.x, star.y - p.y) < 52) {
      star.taken = true; state.coins += 50;
      const found = state.stars.filter((s) => s.taken).length;
      toast(state, `★ Hidden star ${found}/12`, 'Solmere rewards the curious. +50 coins.');
      burst(state, star.x, star.y, '#ffe66d', 30, 200);
      sfx.star();
    }
  }
  if (state.waypoint && Math.hypot(state.waypoint.x - p.x, state.waypoint.y - p.y) < 70) {
    state.waypoint = null;
    toast(state, 'Waypoint reached', 'Click the map any time to set another.');
    refreshRoute(state);
  }
}

function checkDiscovery(state) {
  const p = state.player;
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && Math.hypot(lm.x - p.x, lm.y - p.y) < 300) {
      state.discovered.add(lm.id);
      state.coins += 15;
      toast(state, `${lm.icon} Discovered: ${lm.name}`, `${lm.blurb} +15 coins · ${state.discovered.size}/9 landmarks`);
      burst(state, p.x, p.y - 30, '#7bf1a8', 20, 160);
      sfx.discover();
    }
  }
}

export function setWaypoint(state, x, y) {
  state.waypoint = { x, y };
  refreshRoute(state);
  sfx.ui();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
