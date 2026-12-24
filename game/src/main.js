// Solmere — boot, input (keyboard, mouse, touch), the frame loop, and the
// staged screenshot scenes (?shot=cover|map|foot|drive&seed=N).

import { createGame, update, startPlay, restart, interact, jump, setWaypoint, refreshRoute, VIEW } from './game.js';
import { draw } from './render.js';
import { initAudio, toggleMute, sfx, updateMusic } from './audio.js';
import { WORLD } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const state = createGame(seed);
window.__game = state; // live-test hook: the play-test drives the real game

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function announce(text) { if (status) status.textContent = text; }

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  initAudio();
  if (state.mode === 'title' && (key === 'enter' || key === ' ')) { startPlay(state); announce('Grand Tour started'); return; }
  if (state.mode === 'win') {
    if (key === 'enter') { state.mode = 'play'; state.questIndex = 8; announce('Free roam'); }
    if (key === 'r') restart(state);
    return;
  }
  if (key === 'm' || key === 'tab') {
    event.preventDefault();
    state.mode = state.mode === 'map' ? 'play' : 'map';
    sfx.ui(); return;
  }
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'map') state.mode = 'play';
    else state.mode = state.mode === 'pause' ? 'play' : 'pause';
    return;
  }
  if (key === 'r' && state.mode === 'play') { restart(state); announce('Tour restarted'); return; }
  if (key === 'n') { state.muted = toggleMute(); return; }
  if (key === 'g') { state.guide = !state.guide; announce(state.guide ? 'Route guide on' : 'Route guide off — navigate by landmarks'); return; }
  if (state.mode !== 'play') return;
  state.input.keys.add(key === ' ' ? 'space' : key);
  if (key === 'e' || key === 'f') interact(state);
  if (key === ' ') jump(state);
  if (key === 'h' && state.player.inCar) sfx.horn();
});
window.addEventListener('keyup', (event) => {
  state.input.keys.delete(event.key.toLowerCase());
});

function toView(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.w,
    y: (event.clientY - rect.top) / rect.height * VIEW.h,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  const pt = toView(event);
  if (state.mode === 'title') { startPlay(state); return; }
  if (state.mode === 'win') { state.mode = 'play'; return; }
  if (state.mode === 'map' && state._mapRect) {
    const { mx, my, mw, mh } = state._mapRect;
    if (pt.x >= mx && pt.x <= mx + mw && pt.y >= my && pt.y <= my + mh) {
      setWaypoint(state, (pt.x - mx) / mw * WORLD.w, (pt.y - my) / mh * WORLD.h);
      state.mode = 'play';
      announce('Waypoint set');
    }
    return;
  }
  if (state.mode === 'play') {
    // Clicking the minimap sets a waypoint; clicking the world walks the
    // route marker there. Touch drag is the joystick (below).
    const cam = state.camera;
    const wx = cam.x + (pt.x - VIEW.w / 2) / cam.zoom;
    const wy = cam.y + (pt.y - VIEW.h / 2) / cam.zoom;
    if (event.pointerType === 'mouse') setWaypoint(state, wx, wy);
  }
});

// Touch joystick: drag anywhere on the left half to move, tap right side
// buttons drawn by CSS-free canvas zones — E (interact) and hop.
let joyId = null, joyStart = null;
canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || state.mode !== 'play') return;
  const pt = toView(event);
  if (pt.x > VIEW.w - 190 && pt.y > VIEW.h - 300) { interact(state); return; }
  if (pt.x > VIEW.w - 330 && pt.y > VIEW.h - 190) { jump(state); return; }
  joyId = event.pointerId; joyStart = pt;
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== joyId || !joyStart) return;
  const pt = toView(event);
  state.input.joyX = Math.max(-1, Math.min(1, (pt.x - joyStart.x) / 70));
  state.input.joyY = Math.max(-1, Math.min(1, (pt.y - joyStart.y) / 70));
});
const endJoy = (event) => {
  if (event.pointerId === joyId) { joyId = null; joyStart = null; state.input.joyX = 0; state.input.joyY = 0; }
};
canvas.addEventListener('pointerup', endJoy);
canvas.addEventListener('pointercancel', endJoy);

// Screenshot staging: place the real game in a real moment, simulate a few
// seconds so traffic, water and sails move, then flag the frame ready.
function stageShot(name) {
  const p = state.player;
  state.mode = 'play';
  state.startedAt = -95;
  // Settle ambient life first (traffic, sails, water), then place the hero
  // moment exactly — the frame loop freezes simulation in shot mode.
  for (let i = 0; i < 90; i++) update(state, 1 / 60);
  if (name === 'cover') {
    // Driving out of Port Solmere: fountain, market, harbour, gold route,
    // minimap and task card all in one readable frame.
    state.questIndex = 1; state.questDone = 1; state.coins = 85;
    state.discovered = new Set(['port', 'lake', 'forest']);
    const car = state.vehicles[0];
    car.x = 1420; car.y = 2700; car.angle = -0.38; car.speed = 300;
    p.inCar = car; p.x = car.x; p.y = car.y; p.angle = car.angle;
    state.camera.x = 1280; state.camera.y = 2780; state.camera.zoom = 0.74;
    state.dayT = 0.36;
  } else if (name === 'map') {
    state.questIndex = 2; state.questDone = 2; state.coins = 160;
    state.discovered = new Set(['port', 'lighthouse', 'lake', 'forest', 'ruins']);
    p.inCar = null; p.x = 3300; p.y = 1420; p.angle = -0.7;
    state.camera.x = p.x; state.camera.y = p.y; state.camera.zoom = 0.9;
    state.mode = 'map';
  } else if (name === 'foot') {
    // On foot at Crystal Falls, quest marker and hidden star in view.
    state.questIndex = 3; state.questDone = 3; state.coins = 210;
    state.discovered = new Set(['port', 'lighthouse', 'frost', 'lake', 'forest', 'falls']);
    p.inCar = null; p.x = 1140; p.y = 1040; p.angle = -1.25; p.walkPhase = 2.1;
    state.camera.x = 1100; state.camera.y = 960; state.camera.zoom = 0.96;
    state.dayT = 0.42;
  } else if (name === 'drive') {
    // Dune buggy on the oasis road at golden hour, traffic behind.
    state.questIndex = 6; state.questDone = 6; state.coins = 320;
    state.discovered = new Set(['port', 'lighthouse', 'frost', 'falls', 'forest', 'ruins', 'lake']);
    const buggy = state.vehicles[1];
    buggy.x = 3900; buggy.y = 2820; buggy.angle = 0.62; buggy.speed = 360;
    p.inCar = buggy; p.x = buggy.x; p.y = buggy.y; p.angle = buggy.angle;
    state.camera.x = 3980; state.camera.y = 2880; state.camera.zoom = 0.76;
    state.dayT = 0.63; // golden hour
  }
  state.waypoint = null;
  refreshRoute(state);
  state.toast = null;
  window.__shotReady = true;
}

const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += dt;
  const step = 1 / 60;
  while (accumulator >= step) {
    if (!shot) update(state, step);
    accumulator -= step;
  }
  updateMusic(dt, state.mode === 'play');
  // Letterbox the fixed 1280x720 view into the window.
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b2a3d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  draw(ctx, state);
  if (state.mode === 'play' && 'ontouchstart' in window) {
    ctx.fillStyle = 'rgba(13,32,44,0.6)';
    ctx.beginPath(); ctx.arc(VIEW.w - 96, VIEW.h - 210, 52, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(VIEW.w - 236, VIEW.h - 110, 44, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 24px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('E', VIEW.w - 96, VIEW.h - 202);
    ctx.fillText('⤒', VIEW.w - 236, VIEW.h - 102);
  }
}
requestAnimationFrame(frame);
announce('Solmere — click or press Enter to explore');
