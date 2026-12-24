// Solmere — rendering: a painted island, extruded rooftops, a gold route,
// and a HUD that always answers "where am I, what is my task, which way?".

import { WORLD, COAST, LAKE, RIVER, LANDMARKS, ALL_ROADS, biomeAt, makeRng } from './world.js';
import { VIEW, currentQuest, formatTime } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
let groundCanvas = null;
const GROUND_SCALE = 0.5;

function pathFrom(ctx, pts, close = false) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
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

// The island is painted once onto an offscreen canvas: ocean, beach, biome
// washes, fields, dunes, snow, lake, river and the road loop with bridges.
function paintGround() {
  const c = document.createElement('canvas');
  c.width = WORLD.w * GROUND_SCALE; c.height = WORLD.h * GROUND_SCALE;
  const ctx = c.getContext('2d');
  ctx.scale(GROUND_SCALE, GROUND_SCALE);
  const rng = makeRng(424242);

  const sea = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sea.addColorStop(0, '#1b6ca8'); sea.addColorStop(0.55, '#1282a2'); sea.addColorStop(1, '#0b5e7a');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // Shallow halo around the coast.
  for (const [grow, color] of [[130, 'rgba(94,209,220,0.35)'], [70, 'rgba(140,232,224,0.45)']]) {
    ctx.save(); ctx.translate(2700, 1950); ctx.scale(1 + grow / 2400, 1 + grow / 1800); ctx.translate(-2700, -1950);
    pathFrom(ctx, COAST, true); ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
  // Beach then grass.
  pathFrom(ctx, COAST, true); ctx.fillStyle = '#f2dcab'; ctx.fill();
  ctx.save(); ctx.translate(2700, 1950); ctx.scale(0.965, 0.955); ctx.translate(-2700, -1950);
  pathFrom(ctx, COAST, true); ctx.fillStyle = '#69a84f'; ctx.fill(); ctx.restore();

  // Biome washes: thousands of soft dabs clipped to the island.
  ctx.save();
  ctx.translate(2700, 1950); ctx.scale(0.965, 0.955); ctx.translate(-2700, -1950);
  pathFrom(ctx, COAST, true); ctx.clip();
  ctx.translate(-2700, -1950); ctx.scale(1 / 0.965, 1 / 0.955); ctx.translate(2700, 1950);
  const biomeColors = {
    grass: ['#69a84f', '#77b657', '#5c9a46'], forest: ['#3e7a3a', '#356b33', '#478a42'],
    desert: ['#e8a94e', '#df9a3e', '#f0bc66'], snow: ['#eef4f8', '#dde9f2', '#ffffff'],
    farm: ['#d9b84a', '#cda93e', '#e6c85c'], town: ['#9b9186', '#a89d8f', '#8d8478'],
  };
  for (let i = 0; i < 5200; i++) {
    const x = 400 + rng() * 4600, y = 250 + rng() * 3350;
    const colors = biomeColors[biomeAt(x, y)];
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.ellipse(x, y, 60 + rng() * 150, 42 + rng() * 95, rng() * 3, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Wheat rows, dune ripples, snow shading, town plaza.
  ctx.strokeStyle = 'rgba(160,120,30,0.35)'; ctx.lineWidth = 5;
  for (let i = -8; i < 9; i++) {
    ctx.beginPath(); ctx.moveTo(2260 - 520, 780 + i * 52); ctx.lineTo(2260 + 520, 700 + i * 52); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(180,105,35,0.4)'; ctx.lineWidth = 7;
  for (let i = 0; i < 26; i++) {
    const x = 3550 + rng() * 1150, y = 2450 + rng() * 1050;
    ctx.beginPath(); ctx.arc(x, y, 60 + rng() * 130, 3.4, 5.6); ctx.stroke();
  }
  // Frostpeak massif.
  for (const [x, y, r] of [[3980, 760, 430], [3720, 920, 300], [4260, 930, 310], [3980, 560, 270]]) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#cfdde9'); g.addColorStop(1, 'rgba(160,180,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#b7ab98';
  ctx.beginPath(); ctx.ellipse(1180, 2820, 330, 260, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(120,105,85,0.5)'; ctx.lineWidth = 4;
  for (let r = 60; r < 320; r += 52) { ctx.beginPath(); ctx.ellipse(1180, 2820, r, r * 0.79, 0, 0, 6.29); ctx.stroke(); }
  ctx.restore();

  // Lake Mirror and the river south.
  const lake = ctx.createRadialGradient(LAKE.x - 140, LAKE.y - 110, 60, LAKE.x, LAKE.y, LAKE.rx);
  lake.addColorStop(0, '#57c4d6'); lake.addColorStop(1, '#1d7fa8');
  ctx.fillStyle = lake;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#f2dcab'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 8, LAKE.ry + 8, 0, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#2b93b8'; ctx.lineWidth = 104; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  pathFrom(ctx, RIVER); ctx.stroke();

  // Roads: dark bed, warm asphalt, dashed centre line. Bridges get rails.
  for (const line of ALL_ROADS) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    pathFrom(ctx, line); ctx.strokeStyle = '#6d5c4a'; ctx.lineWidth = 92; ctx.stroke();
    pathFrom(ctx, line); ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 76; ctx.stroke();
    pathFrom(ctx, line); ctx.strokeStyle = '#7c6c58'; ctx.lineWidth = 62; ctx.stroke();
    ctx.setLineDash([34, 30]);
    pathFrom(ctx, line); ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 6; ctx.stroke();
    ctx.setLineDash([]);
  }
  // The lake bridge deck.
  ctx.save();
  ctx.fillStyle = '#9c6b4a'; ctx.fillRect(2562, 1620, 116, 760);
  ctx.fillStyle = '#7c5236';
  for (let y = 1630; y < 2370; y += 46) ctx.fillRect(2562, y, 116, 9);
  ctx.fillStyle = '#5e3d27'; ctx.fillRect(2552, 1620, 14, 760); ctx.fillRect(2674, 1620, 14, 760);
  ctx.restore();
  return c;
}

function drawScatterItem(ctx, item, time) {
  const { x, y, s } = item;
  ctx.save(); ctx.translate(x, y);
  if (item.kind === 'pine' || item.kind === 'oak' || item.kind === 'palm') {
    ctx.fillStyle = 'rgba(30,50,25,0.28)';
    ctx.beginPath(); ctx.ellipse(10 * s, 8 * s, 30 * s, 13 * s, 0, 0, 6.29); ctx.fill();
  }
  if (item.kind === 'pine') {
    ctx.fillStyle = '#5e3d27'; ctx.fillRect(-4 * s, -6 * s, 8 * s, 20 * s);
    const greens = ['#1f5c33', '#276b3c', '#2f7d46'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = (40 - i * 10) * s, top = (-78 + i * 24) * s;
      ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top + 46 * s); ctx.lineTo(-w, top + 46 * s); ctx.closePath(); ctx.fill();
    }
  } else if (item.kind === 'oak') {
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(-5 * s, -8 * s, 10 * s, 24 * s);
    const greens = ['#3f7d35', '#4c8f3e', '#5aa34a'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = greens[i % 3];
      const a = i * 1.26 + item.hue * 3;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 20 * s, -34 * s + Math.sin(a) * 13 * s, 27 * s, 0, 6.29); ctx.fill();
    }
  } else if (item.kind === 'palm') {
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 14 * s); ctx.quadraticCurveTo(10 * s, -26 * s, 24 * s, -52 * s); ctx.stroke();
    ctx.strokeStyle = '#2e8b57'; ctx.lineWidth = 6 * s;
    for (let i = 0; i < 6; i++) {
      const a = -2.7 + i * 0.62 + Math.sin(time * 1.3 + item.hue * 9) * 0.05;
      ctx.beginPath(); ctx.moveTo(24 * s, -52 * s);
      ctx.quadraticCurveTo(24 * s + Math.cos(a) * 34 * s, -52 * s + Math.sin(a) * 26 * s - 12 * s,
        24 * s + Math.cos(a) * 56 * s, -52 * s + Math.sin(a) * 40 * s + 14 * s);
      ctx.stroke();
    }
  } else if (item.kind === 'cactus') {
    ctx.fillStyle = '#2e7d4f';
    roundRect(ctx, -8 * s, -52 * s, 16 * s, 62 * s, 8 * s); ctx.fill();
    roundRect(ctx, -26 * s, -38 * s, 12 * s, 30 * s, 6 * s); ctx.fill();
    roundRect(ctx, 14 * s, -44 * s, 12 * s, 34 * s, 6 * s); ctx.fill();
    ctx.fillStyle = '#f2a007'; ctx.beginPath(); ctx.arc(0, -56 * s, 6 * s, 0, 6.29); ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#8d99a6';
    ctx.beginPath();
    ctx.moveTo(-22 * s, 10 * s); ctx.lineTo(-10 * s, -14 * s); ctx.lineTo(12 * s, -20 * s);
    ctx.lineTo(24 * s, 4 * s); ctx.lineTo(14 * s, 12 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aeb9c4';
    ctx.beginPath(); ctx.moveTo(-10 * s, -14 * s); ctx.lineTo(12 * s, -20 * s); ctx.lineTo(8 * s, 2 * s); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'flower') {
    const colors = ['#ff6b9d', '#ffd166', '#ffffff', '#c77dff'];
    ctx.fillStyle = colors[Math.floor(item.hue * 4) % 4];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 6 * s, Math.sin(a) * 6 * s, 5 * s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#f2a007'; ctx.beginPath(); ctx.arc(0, 0, 4 * s, 0, 6.29); ctx.fill();
  } else if (item.kind === 'wheat') {
    ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 6 * s, 10 * s);
      ctx.quadraticCurveTo(i * 8 * s, -14 * s, i * 10 * s + Math.sin(time * 2 + item.hue * 8) * 3, -30 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBuilding(ctx, b) {
  const lift = b.tall;
  ctx.fillStyle = 'rgba(40,35,25,0.30)';
  ctx.beginPath(); ctx.ellipse(b.x + 16, b.y + b.h / 2 + 10, b.w * 0.62, 20, 0, 0, 6.29); ctx.fill();
  // Walls (south + east faces), then the roof slab on top.
  ctx.fillStyle = '#e8dcc8';
  ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2 - lift + b.h * 0.32, b.w, lift);
  ctx.fillStyle = '#d8c8ac';
  ctx.beginPath();
  ctx.moveTo(b.x + b.w / 2, b.y - b.h / 2 - lift);
  ctx.lineTo(b.x + b.w / 2 + 14, b.y - b.h / 2 - lift + 12);
  ctx.lineTo(b.x + b.w / 2 + 14, b.y + b.h / 2 - lift + 12);
  ctx.lineTo(b.x + b.w / 2, b.y + b.h / 2 - lift);
  ctx.closePath(); ctx.fill();
  // Windows on the south wall.
  ctx.fillStyle = 'rgba(61,90,128,0.85)';
  const cols = Math.max(2, Math.floor(b.w / 34));
  for (let i = 0; i < cols; i++) {
    ctx.fillRect(b.x - b.w / 2 + 12 + i * (b.w - 24) / cols, b.y + b.h * 0.32 - lift + 16, 14, 18);
  }
  ctx.fillStyle = b.roof;
  roundRect(ctx, b.x - b.w / 2 - 4, b.y - b.h / 2 - lift - 4, b.w + 8, b.h * 0.82, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  roundRect(ctx, b.x - b.w / 2 - 4, b.y - b.h / 2 - lift - 4, b.w + 8, b.h * 0.36, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(b.x - b.w / 2 - 7, b.y - lift); ctx.lineTo(b.x + b.w / 2 + 7, b.y - lift); ctx.stroke();
}

function drawLandmark(ctx, lm, state) {
  const { x, y } = lm, t = state.time;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === 'lighthouse') {
    ctx.fillStyle = 'rgba(40,35,25,0.3)';
    ctx.beginPath(); ctx.ellipse(18, 14, 52, 18, 0, 0, 6.29); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1ea' : '#d6402e';
      const w = 54 - i * 6;
      ctx.fillRect(-w / 2, -i * 44 - 44, w, 44);
    }
    ctx.fillStyle = '#263238'; ctx.fillRect(-22, -252, 44, 34);
    const glow = 0.55 + Math.sin(t * 2.2) * 0.3;
    ctx.fillStyle = `rgba(255,230,140,${glow})`;
    ctx.beginPath(); ctx.arc(0, -235, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.moveTo(-28, -252); ctx.lineTo(0, -288); ctx.lineTo(28, -252); ctx.closePath(); ctx.fill();
    // Rotating beam at dusk and night.
    const dark = darkness(state);
    if (dark > 0.15) {
      const a = t * 0.55;
      const grad = ctx.createRadialGradient(0, -235, 10, Math.cos(a) * 420, -235 + Math.sin(a) * 420, 420);
      grad.addColorStop(0, `rgba(255,240,170,${0.34 * dark})`); grad.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(0, -235);
      ctx.lineTo(Math.cos(a - 0.14) * 460, -235 + Math.sin(a - 0.14) * 460);
      ctx.lineTo(Math.cos(a + 0.14) * 460, -235 + Math.sin(a + 0.14) * 460);
      ctx.closePath(); ctx.fill();
    }
  } else if (lm.kind === 'falls') {
    ctx.fillStyle = '#7d8b99';
    ctx.beginPath(); ctx.moveTo(-170, 60); ctx.lineTo(-90, -190); ctx.lineTo(90, -190); ctx.lineTo(170, 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#95a5b5';
    ctx.beginPath(); ctx.moveTo(-90, -190); ctx.lineTo(90, -190); ctx.lineTo(60, -60); ctx.lineTo(-60, -60); ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, -185, 0, 70);
    grad.addColorStop(0, '#bdeffc'); grad.addColorStop(1, '#3aa7c9');
    ctx.fillStyle = grad; ctx.fillRect(-42, -185, 84, 252);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const off = ((t * 260 + i * 57) % 250) - 185;
      ctx.beginPath(); ctx.moveTo(-28 + i * 14, off); ctx.lineTo(-28 + i * 14, off + 44); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath(); ctx.arc(-52 + i * 18, 74 + Math.sin(t * 5 + i) * 5, 15, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#57c4d6';
    ctx.beginPath(); ctx.ellipse(0, 104, 150, 44, 0, 0, 6.29); ctx.fill();
  } else if (lm.kind === 'farm') {
    // The great windmill, sails turning.
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath(); ctx.moveTo(-34, 40); ctx.lineTo(-20, -130); ctx.lineTo(20, -130); ctx.lineTo(34, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bc6c25';
    ctx.beginPath(); ctx.moveTo(-28, -130); ctx.lineTo(0, -172); ctx.lineTo(28, -130); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(0, -118); ctx.rotate(t * 0.45);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(-7, -118, 26, 112);
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; ctx.strokeRect(-7, -118, 26, 112);
    }
    ctx.restore();
    ctx.fillStyle = '#5e3d27'; ctx.beginPath(); ctx.arc(0, -118, 11, 0, 6.29); ctx.fill();
  } else if (lm.kind === 'mountain') {
    ctx.fillStyle = '#dfe9f2';
    ctx.beginPath(); ctx.arc(0, -118, 58, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#3d5a80'; ctx.fillRect(-58, -122, 116, 12);
    ctx.save(); ctx.translate(24, -150); ctx.rotate(-0.6);
    ctx.fillStyle = '#263238'; roundRect(ctx, -9, -62, 18, 72, 8); ctx.fill();
    ctx.restore();
  } else if (lm.kind === 'ruins') {
    ctx.fillStyle = '#cfc4ae';
    ctx.beginPath(); ctx.ellipse(0, 26, 190, 62, 0, 0, 6.29); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const cx = -150 + i * 60, hgt = [120, 168, 92, 168, 132, 76][i];
      ctx.fillStyle = '#e6dcc4'; ctx.fillRect(cx - 15, 20 - hgt, 30, hgt);
      ctx.fillStyle = '#c9bb9c'; ctx.fillRect(cx - 20, 12 - hgt, 40, 13);
      ctx.strokeStyle = 'rgba(120,105,80,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 6, 16 - hgt); ctx.lineTo(cx - 6, 16); ctx.stroke();
    }
    ctx.fillStyle = '#e6dcc4'; ctx.fillRect(-168, -158, 150, 22); // surviving architrave
    ctx.fillStyle = '#b8a888';
    ctx.save(); ctx.translate(96, 44); ctx.rotate(0.5); ctx.fillRect(-46, -13, 92, 26); ctx.restore();
  } else if (lm.kind === 'desert') {
    ctx.fillStyle = '#57c4d6';
    ctx.beginPath(); ctx.ellipse(0, 30, 128, 46, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-30, 20, 52, 14, -0.2, 0, 6.29); ctx.fill();
  } else if (lm.kind === 'city') {
    // Market fountain.
    ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#57c4d6'; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#aeb9c4'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + t * 0.4;
      ctx.beginPath(); ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(Math.cos(a) * 26, -34, Math.cos(a) * 40, 2); ctx.stroke();
    }
    // Market stalls with striped awnings.
    const awnings = ['#e94f37', '#2a9d8f', '#f2a007', '#7b5ea7'];
    [[-150, -90], [150, -90], [-160, 100], [160, 100]].forEach(([sx, sy], i) => {
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(sx - 44, sy - 8, 88, 44);
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        ctx.fillStyle = sIdx % 2 ? '#f4f1ea' : awnings[i];
        ctx.fillRect(sx - 50 + sIdx * 20, sy - 34, 20, 28);
      }
    });
  } else if (lm.kind === 'lake') {
    ctx.fillStyle = '#9c6b4a'; ctx.fillRect(-14, 0, 28, 150); // jetty
    ctx.fillStyle = '#7c5236';
    for (let yOff = 6; yOff < 150; yOff += 26) ctx.fillRect(-14, yOff, 28, 6);
  } else if (lm.kind === 'forest') {
    ctx.fillStyle = 'rgba(255,230,160,0.20)';
    ctx.beginPath(); ctx.arc(0, 0, 150, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawCharacter(ctx, x, y, angle, phase, color, isPlayer, hop = 0, name = null) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,40,25,0.32)';
  ctx.beginPath(); ctx.ellipse(3, 16, 17 - hop * 0.05, 7, 0, 0, 6.29); ctx.fill();
  ctx.translate(0, -hop);
  const swing = Math.sin(phase) * 9;
  ctx.strokeStyle = '#33415c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(swing * 0.7, 17); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-swing * 0.7, 17); ctx.stroke();
  // Body, arms, backpack.
  ctx.fillStyle = color;
  roundRect(ctx, -13, -22, 26, 28, 10); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(-19, -2 + swing * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -16); ctx.lineTo(19, -2 - swing * 0.6); ctx.stroke();
  if (isPlayer) {
    ctx.fillStyle = '#f2a007'; roundRect(ctx, -10, -18, 20, 20, 6); ctx.fill();
    ctx.fillStyle = '#bc6c25'; ctx.fillRect(-10, -10, 20, 5);
  }
  // Head with hair / cap, face turned toward travel.
  ctx.fillStyle = '#f2c094'; ctx.beginPath(); ctx.arc(0, -33, 12.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = isPlayer ? '#e94f37' : '#4a3728';
  ctx.beginPath(); ctx.arc(0, -37, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (isPlayer) { ctx.fillRect(-13, -40, 26, 5); }
  const fx = Math.cos(angle) * 4, fy = Math.sin(angle) * 3;
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(-4.5 + fx, -32 + fy, 1.8, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(4.5 + fx, -32 + fy, 1.8, 0, 6.29); ctx.fill();
  if (name) {
    ctx.font = `600 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,30,40,0.55)';
    const w = ctx.measureText(name).width + 16;
    roundRect(ctx, -w / 2, -72, w, 22, 11); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, 0, -56);
  }
  ctx.restore();
}

function drawVehicle(ctx, car, state, isPlayerCar) {
  ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(30,40,25,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 10, 52, 26, 0, 0, 6.29); ctx.fill();
  // Wheels.
  ctx.fillStyle = '#1d232b';
  for (const [wx, wy] of [[30, -24], [30, 24], [-30, -24], [-30, 24]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate((car.steer || 0) * 0.42);
    roundRect(ctx, -11, -6, 22, 12, 5); ctx.fill(); ctx.restore();
  }
  // Body with a lighter roof and glasshouse.
  ctx.fillStyle = car.color;
  roundRect(ctx, -48, -24, 96, 48, 16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -48, -24, 96, 20, 16); ctx.fill();
  ctx.fillStyle = '#22303e';
  roundRect(ctx, -22, -19, 44, 38, 12); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,240,0.75)';
  roundRect(ctx, 6, -16, 14, 32, 6); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,240,0.45)';
  roundRect(ctx, -20, -16, 10, 32, 5); ctx.fill();
  ctx.fillStyle = car.color;
  roundRect(ctx, -8, -15, 16, 30, 6); ctx.fill();
  // Lights; headlight cones after dusk.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(47, -15, 5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(47, 15, 5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff5a4e';
  ctx.fillRect(-50, -18, 5, 9); ctx.fillRect(-50, 9, 5, 9);
  const dark = darkness(state);
  if (dark > 0.12) {
    const grad = ctx.createRadialGradient(50, 0, 8, 240, 0, 240);
    grad.addColorStop(0, `rgba(255,240,180,${0.30 * dark})`); grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(48, -16); ctx.lineTo(260, -74); ctx.lineTo(260, 74); ctx.lineTo(48, 16); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (isPlayerCar) {
    ctx.fillStyle = 'rgba(20,30,40,0.6)';
    ctx.font = `700 16px ${FONT}`; ctx.textAlign = 'center';
    const w = ctx.measureText(car.name).width + 20;
    roundRect(ctx, car.x - w / 2, car.y - 78, w, 25, 12); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillText(car.name, car.x, car.y - 60);
  }
}

function darkness(state) {
  // dayT: 0.32 morning start; night around 0.92–0.08.
  const t = state.dayT;
  if (t < 0.68) return 0;
  if (t < 0.82) return (t - 0.68) / 0.14 * 0.75;
  if (t < 0.96) return 0.75;
  return Math.max(0, 0.75 - (t - 0.96) / 0.12 * 0.75);
}

function drawRouteAndMarkers(ctx, state) {
  const t = state.time;
  if (state.guide && state.route.length > 1 && state.mode === 'play') {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.setLineDash([26, 20]); ctx.lineDashOffset = -t * 90;
    pathFrom(ctx, state.route);
    ctx.strokeStyle = 'rgba(255,170,20,0.95)'; ctx.lineWidth = 15; ctx.stroke();
    pathFrom(ctx, state.route);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  const target = state.waypoint || currentQuest(state);
  if (target && state.mode === 'play') {
    const bob = Math.sin(t * 3.2) * 9;
    const grad = ctx.createLinearGradient(target.x, target.y - 260, target.x, target.y);
    grad.addColorStop(0, 'rgba(255,205,60,0)'); grad.addColorStop(1, 'rgba(255,205,60,0.4)');
    ctx.fillStyle = grad; ctx.fillRect(target.x - 17, target.y - 260, 34, 260);
    ctx.fillStyle = '#ffbe28';
    ctx.beginPath(); ctx.arc(target.x, target.y - 86 + bob, 25, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#263238'; ctx.font = `900 30px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(state.waypoint ? '◆' : '!', target.x, target.y - 75 + bob);
    ctx.strokeStyle = 'rgba(255,190,40,0.8)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(target.x, target.y + 8, 46 + Math.sin(t * 3.2) * 9, 18, 0, 0, 6.29); ctx.stroke();
  }
  // Landmark name pills in view.
  ctx.font = `700 19px ${FONT}`; ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const label = `${lm.icon} ${lm.name}`;
    const w = ctx.measureText(label).width + 24;
    ctx.fillStyle = state.discovered.has(lm.id) ? 'rgba(18,38,48,0.66)' : 'rgba(18,38,48,0.42)';
    roundRect(ctx, lm.x - w / 2, lm.y - 148, w, 30, 15); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, lm.x, lm.y - 127);
  }
}

function drawWorld(ctx, state) {
  if (!groundCanvas) groundCanvas = paintGround();
  const cam = state.camera;
  const shakeX = cam.shake ? (Math.random() - 0.5) * cam.shake * 2 : 0;
  const shakeY = cam.shake ? (Math.random() - 0.5) * cam.shake * 2 : 0;
  ctx.save();
  ctx.translate(VIEW.w / 2 + shakeX, VIEW.h / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const viewL = cam.x - VIEW.w / cam.zoom / 2 - 220;
  const viewR = cam.x + VIEW.w / cam.zoom / 2 + 220;
  const viewT = cam.y - VIEW.h / cam.zoom / 2 - 260;
  const viewB = cam.y + VIEW.h / cam.zoom / 2 + 220;
  const inView = (x, y) => x > viewL && x < viewR && y > viewT && y < viewB;

  ctx.drawImage(groundCanvas, 0, 0, WORLD.w, WORLD.h);
  // Animated sparkle on the water.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const rng = makeRng(777);
  for (let i = 0; i < 130; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!inView(x, y)) continue;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.7 + i * 1.7));
    ctx.globalAlpha = tw * 0.55;
    ctx.beginPath(); ctx.ellipse(x, y, 15, 3.4, 0, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawRouteAndMarkers(ctx, state);

  // Coins and hidden stars.
  for (const coin of state.coinPickups) {
    if (coin.taken || !inView(coin.x, coin.y)) continue;
    const bob = Math.sin(state.time * 3 + coin.phase) * 4;
    ctx.fillStyle = 'rgba(120,80,0,0.3)';
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y + 12, 12, 4.5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(coin.x, coin.y + bob, 12, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#d99a16'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#b97e0a'; ctx.font = `900 14px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('S', coin.x, coin.y + bob + 5);
  }
  for (const star of state.stars) {
    if (star.taken || !inView(star.x, star.y)) continue;
    const bob = Math.sin(state.time * 2.4 + star.x) * 7;
    ctx.save(); ctx.translate(star.x, star.y - 26 + bob); ctx.rotate(state.time * 1.4);
    ctx.fillStyle = '#ffe66d'; ctx.strokeStyle = '#d99a16'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 25, a = i * Math.PI / 5 - Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // Depth-sorted world: scatter, buildings, landmarks, people, vehicles.
  const drawables = [];
  for (const item of state.scatter) if (inView(item.x, item.y)) drawables.push({ y: item.y, fn: () => drawScatterItem(ctx, item, state.time) });
  for (const b of state.buildings) if (inView(b.x, b.y)) drawables.push({ y: b.y + b.h / 2, fn: () => drawBuilding(ctx, b) });
  for (const lm of LANDMARKS) if (inView(lm.x, lm.y)) drawables.push({ y: lm.y + 30, fn: () => drawLandmark(ctx, lm, state) });
  for (const npc of state.npcs) if (inView(npc.x, npc.y)) {
    const nearPlayer = Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 300;
    drawables.push({ y: npc.y, fn: () => drawCharacter(ctx, npc.x, npc.y, npc.angle, npc.phase, npc.color, false, 0, nearPlayer ? npc.name : null) });
  }
  for (const car of state.traffic) if (inView(car.x, car.y)) {
    drawables.push({ y: car.y, fn: () => drawVehicle(ctx, { ...car, name: '' }, state, false) });
  }
  for (const car of state.vehicles) if (inView(car.x, car.y)) {
    drawables.push({ y: car.y, fn: () => drawVehicle(ctx, car, state, state.player.inCar === car) });
  }
  const p = state.player;
  if (!p.inCar && state.mode !== 'title') {
    drawables.push({ y: p.y, fn: () => drawCharacter(ctx, p.x, p.y, p.angle, p.walkPhase, '#12907e', true, p.hop) });
  }
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());

  // Boats bobbing offshore.
  for (const boat of state.boats) {
    if (!inView(boat.x, boat.y)) continue;
    ctx.save(); ctx.translate(boat.x, boat.y + Math.sin(state.time * 1.6 + boat.x) * 3); ctx.rotate(boat.angle);
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(8, 15); ctx.lineTo(-34, 13); ctx.lineTo(-42, 0); ctx.lineTo(-34, -13); ctx.lineTo(8, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = boat.hue; ctx.fillRect(-30, -5, 52, 10);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -44); ctx.lineTo(28, -2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Particles and floating score text.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `900 24px ${FONT}`; ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.strokeStyle = 'rgba(30,30,20,0.7)'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Birds and their shadows.
  for (const bird of state.birds) {
    if (!inView(bird.x, bird.y)) continue;
    const flap = Math.sin(bird.phase) * 7;
    ctx.strokeStyle = 'rgba(25,35,45,0.8)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bird.x - 13, bird.y - flap);
    ctx.quadraticCurveTo(bird.x - 4, bird.y + 3, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + 4, bird.y + 3, bird.x + 13, bird.y - flap);
    ctx.stroke();
  }
  ctx.restore();

  // Dusk / night wash and a soft vignette.
  const dark = darkness(state);
  if (dark > 0) {
    ctx.fillStyle = `rgba(18,24,64,${dark * 0.42})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  const vg = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,30,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(13,32,44,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawMinimap(ctx, state) {
  const cx = VIEW.w - 118, cy = VIEW.h - 118, r = 100;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, 6.29);
  ctx.fillStyle = 'rgba(13,32,44,0.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  if (!groundCanvas) groundCanvas = paintGround();
  ctx.drawImage(groundCanvas, cx - r, cy - r * (WORLD.h / WORLD.w), r * 2, r * 2 * (WORLD.h / WORLD.w));
  const sx = (x) => cx - r + (x / WORLD.w) * r * 2;
  const sy = (y) => cy - r * (WORLD.h / WORLD.w) + (y / WORLD.h) * r * 2 * (WORLD.h / WORLD.w);
  if (state.guide && state.route.length > 1) {
    ctx.strokeStyle = '#ffbe28'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    state.route.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = state.discovered.has(lm.id) ? '#7bf1a8' : 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 3.6, 0, 6.29); ctx.fill();
  }
  const target = state.waypoint || currentQuest(state);
  if (target) {
    ctx.fillStyle = '#ffbe28';
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 6.5 + Math.sin(state.time * 4) * 1.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
  const p = state.player;
  ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(p.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#12907e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('M — MAP', cx, cy + r + 26 > VIEW.h - 6 ? VIEW.h - 8 : cy + r + 26);
}

function drawHud(ctx, state) {
  const p = state.player;
  const q = currentQuest(state);
  // Task card.
  panel(ctx, 18, 16, 430, q ? 122 : 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffbe28'; ctx.font = `900 17px ${FONT}`;
  ctx.fillText(`★ THE GRAND TOUR · ${state.questDone}/8`, 36, 44);
  if (q) {
    ctx.fillStyle = '#fff'; ctx.font = `800 25px ${FONT}`;
    ctx.fillText(q.title, 36, 76);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.font = `500 16.5px ${FONT}`;
    const dist = Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 10);
    wrapText(ctx, `${q.text}  (${dist} m)`, 36, 100, 396, 20, 2);
  }
  // Compass.
  const heading = ((p.angle * 180 / Math.PI) + 450) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  panel(ctx, VIEW.w / 2 - 92, 16, 184, 46, 0.66);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `900 24px ${FONT}`;
  const idx = Math.round(heading / 45) % 8;
  ctx.fillText(`${dirs[(idx + 7) % 8]}   ${dirs[idx]}   ${dirs[(idx + 1) % 8]}`, VIEW.w / 2, 48);
  ctx.fillStyle = '#ffbe28';
  ctx.beginPath(); ctx.moveTo(VIEW.w / 2, 60); ctx.lineTo(VIEW.w / 2 - 7, 50); ctx.lineTo(VIEW.w / 2 + 7, 50); ctx.closePath(); ctx.fill();
  // Purse, stars, landmarks, clock.
  panel(ctx, VIEW.w - 330, 16, 312, 64);
  ctx.textAlign = 'right'; ctx.font = `800 23px ${FONT}`;
  const starsFound = state.stars.filter((s) => s.taken).length;
  const clock = state.mode === 'play' ? formatTime(state.time - state.startedAt) : '0:00';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`● ${state.coins}   ★ ${starsFound}/12`, VIEW.w - 40, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.font = `700 17px ${FONT}`;
  ctx.fillText(`⌖ ${state.discovered.size}/9 landmarks · ⏱ ${clock}`, VIEW.w - 40, 70);
  // Bottom-left: mode, stamina or speed, controls.
  panel(ctx, 18, VIEW.h - 92, 470, 76, 0.72);
  ctx.textAlign = 'left';
  if (p.inCar) {
    const kmh = Math.round(Math.abs(p.inCar.speed) * 0.24);
    ctx.fillStyle = '#fff'; ctx.font = `900 30px ${FONT}`;
    ctx.fillText(`${kmh} km/h`, 36, VIEW.h - 52);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(`${p.inCar.name} · Shift drift · H horn · E step out · G route on/off`, 36, VIEW.h - 28);
  } else {
    ctx.fillStyle = '#fff'; ctx.font = `800 19px ${FONT}`;
    ctx.fillText('On foot — WASD walk · Shift sprint · Space hop · E drive / talk', 36, VIEW.h - 62);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 36, VIEW.h - 48, 250, 13, 7); ctx.fill();
    ctx.fillStyle = p.stamina > 0.25 ? '#7bf1a8' : '#ff8c42';
    roundRect(ctx, 36, VIEW.h - 48, 250 * p.stamina, 13, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = `600 15px ${FONT}`;
    ctx.fillText('stamina', 296, VIEW.h - 37);
  }
  // Edge beacons: far landmarks pull you forward even off-screen.
  const far = LANDMARKS
    .map((lm) => ({ lm, d: Math.hypot(lm.x - p.x, lm.y - p.y) }))
    .filter(({ d }) => d > 950)
    .sort((a, b) => a.d - b.d).slice(0, 3);
  ctx.font = `800 16px ${FONT}`; ctx.textAlign = 'center';
  for (const { lm, d } of far) {
    const a = Math.atan2(lm.y - p.y, lm.x - p.x);
    const ex = VIEW.w / 2 + Math.cos(a) * (VIEW.w / 2 - 118);
    const ey = Math.max(150, Math.min(VIEW.h - 150, VIEW.h / 2 + Math.sin(a) * (VIEW.h / 2 - 128)));
    const label = `${lm.icon} ${Math.round(d / 10)}m`;
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(13,32,44,0.72)';
    roundRect(ctx, ex - w / 2, ey - 17, w, 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,40,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(label, ex, ey + 6);
  }
  drawMinimap(ctx, state);
  // Toast.
  if (state.toast) {
    const a = Math.min(1, state.toast.t / 0.5);
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, VIEW.w / 2 - 360, VIEW.h - 168, 720, 66, 0.86);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166'; ctx.font = `900 24px ${FONT}`;
    ctx.fillText(state.toast.title, VIEW.w / 2, VIEW.h - 138);
    ctx.fillStyle = '#fff'; ctx.font = `500 17.5px ${FONT}`;
    ctx.fillText(state.toast.sub, VIEW.w / 2, VIEW.h - 112);
    ctx.restore();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(8,24,36,0.88)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (!groundCanvas) groundCanvas = paintGround();
  const mw = 980, mh = mw * (WORLD.h / WORLD.w);
  const mx = (VIEW.w - mw) / 2, my = 64;
  ctx.save();
  roundRect(ctx, mx - 8, my - 8, mw + 16, mh + 16, 20);
  ctx.fillStyle = '#0d2a3d'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); roundRect(ctx, mx, my, mw, mh, 14); ctx.clip();
  ctx.drawImage(groundCanvas, mx, my, mw, mh);
  const sx = (x) => mx + (x / WORLD.w) * mw;
  const sy = (y) => my + (y / WORLD.h) * mh;
  if (state.route.length > 1) {
    ctx.strokeStyle = '#ffbe28'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    state.route.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const found = state.discovered.has(lm.id);
    ctx.fillStyle = found ? '#123c2a' : 'rgba(20,35,45,0.75)';
    ctx.font = `800 17px ${FONT}`;
    const label = `${lm.icon} ${lm.name}`;
    const w = ctx.measureText(label).width + 18;
    roundRect(ctx, sx(lm.x) - w / 2, sy(lm.y) - 34, w, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, sx(lm.x), sy(lm.y) - 16);
    ctx.fillStyle = found ? '#7bf1a8' : '#cfe3ee';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#123'; ctx.lineWidth = 2; ctx.stroke();
  }
  const target = state.waypoint || currentQuest(state);
  if (target) {
    ctx.fillStyle = '#ffbe28';
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 13, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#263238'; ctx.font = `900 17px ${FONT}`;
    ctx.fillText('!', sx(target.x), sy(target.y) + 6);
  }
  const p = state.player;
  ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(p.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#12907e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = `900 34px ${FONT}`;
  ctx.fillText('SOLMERE ISLE', VIEW.w / 2, 44);
  ctx.font = `600 18px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Click anywhere to set a waypoint · M / Esc to close · gold line = your route', VIEW.w / 2, my + mh + 42);
  state._mapRect = { mx, my, mw, mh };
}

function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(8,30,48,0.18)');
  grad.addColorStop(0.62, 'rgba(8,30,48,0.34)');
  grad.addColorStop(1, 'rgba(8,30,48,0.78)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 26px ${FONT}`;
  ctx.fillText('✦  AN OPEN-WORLD GRAND TOUR  ✦', VIEW.w / 2, 118);
  ctx.fillStyle = '#fff';
  ctx.font = `900 118px ${FONT}`;
  ctx.strokeStyle = 'rgba(10,40,60,0.55)'; ctx.lineWidth = 10;
  ctx.strokeText('SOLMERE', VIEW.w / 2, 232);
  ctx.fillText('SOLMERE', VIEW.w / 2, 232);
  ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#eaf6ff';
  ctx.fillText('Walk the falls. Drive the cape road. Earn the ferry lights.', VIEW.w / 2, 282);
  // Feature pills.
  const pills = ['🗺 9 landmarks', '🚗 3 vehicles', '🧭 8 tour tasks', '★ 12 hidden stars'];
  ctx.font = `800 21px ${FONT}`;
  let total = 0;
  const widths = pills.map((t) => ctx.measureText(t).width + 38);
  total = widths.reduce((a, b) => a + b + 14, -14);
  let px = VIEW.w / 2 - total / 2;
  pills.forEach((t, i) => {
    ctx.fillStyle = 'rgba(13,32,44,0.78)';
    roundRect(ctx, px, 318, widths[i], 44, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(t, px + widths[i] / 2, 347);
    px += widths[i] + 14;
  });
  panel(ctx, VIEW.w / 2 - 430, 512, 860, 150, 0.82);
  ctx.fillStyle = '#fff'; ctx.font = `700 22px ${FONT}`;
  ctx.fillText('WASD / arrows — walk & drive      E — enter vehicle / talk      M — map', VIEW.w / 2, 556);
  ctx.fillText('Shift — sprint / drift      Space — hop      Click map — set waypoint', VIEW.w / 2, 592);
  const pulse = 0.75 + Math.sin(state.time * 3.4) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffbe28'; ctx.font = `900 34px ${FONT}`;
  ctx.fillText('▶  CLICK OR PRESS ENTER TO EXPLORE', VIEW.w / 2, 642);
  ctx.restore();
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(8,28,44,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 380, 120, 760, 470, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 30px ${FONT}`;
  ctx.fillText('🏆 GRAND TOUR COMPLETE 🏆', VIEW.w / 2, 188);
  ctx.fillStyle = '#fff'; ctx.font = `900 62px ${FONT}`;
  ctx.fillText('Ferry Lights Earned!', VIEW.w / 2, 256);
  const starsFound = state.stars.filter((s) => s.taken).length;
  ctx.font = `700 27px ${FONT}`; ctx.fillStyle = '#eaf6ff';
  const rows = [
    `⏱  Tour time        ${formatTime(state.finishedIn)}`,
    `●  Coins gathered    ${state.coins}`,
    `★  Hidden stars      ${starsFound} / 12`,
    `⌖  Landmarks found   ${state.discovered.size} / 9`,
    `🧭  Distance travelled  ${(state.stats.distance / 1000).toFixed(1)} km`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.w / 2, 322 + i * 44));
  ctx.fillStyle = '#ffbe28'; ctx.font = `900 28px ${FONT}`;
  ctx.fillText('ENTER — keep exploring      R — new tour', VIEW.w / 2, 556);
}

export function draw(ctx, state) {
  drawWorld(ctx, state);
  if (state.mode === 'title') { drawTitle(ctx, state); return; }
  drawHud(ctx, state);
  if (state.mode === 'map') drawFullMap(ctx, state);
  if (state.mode === 'pause') {
    ctx.fillStyle = 'rgba(8,28,44,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `900 64px ${FONT}`;
    ctx.fillText('Paused', VIEW.w / 2, VIEW.h / 2 - 10);
    ctx.font = `700 24px ${FONT}`; ctx.fillStyle = '#ffd166';
    ctx.fillText('P / Esc — resume · M — map · R — restart tour', VIEW.w / 2, VIEW.h / 2 + 40);
  }
  if (state.mode === 'win') drawWin(ctx, state);
}
