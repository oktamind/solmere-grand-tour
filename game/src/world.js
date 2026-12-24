// Solmere Isle — the world itself: one island, nine landmarks, a road loop
// that crosses it, and the Grand Tour of eight tasks that pulls you around it.
// Everything is placed by hand or by a seeded scatter, so every visit (and
// every screenshot) shows the same island.

export const WORLD = { w: 5200, h: 3800 };

// Seeded RNG (mulberry32): decoration is identical on every load.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The island outline: a blobby coast. Land is inside this polygon; the
// renderer paints beach, grass and shallows from distance to the edge.
export const COAST = [
  [620, 980], [760, 620], [1180, 420], [1720, 330], [2380, 380], [3050, 300],
  [3720, 360], [4380, 520], [4780, 860], [4920, 1320], [4780, 1880],
  [4920, 2480], [4620, 3060], [4080, 3420], [3380, 3560], [2620, 3480],
  [1960, 3580], [1280, 3440], [760, 3080], [520, 2480], [470, 1780],
  [520, 1280],
];

export function insideCoast(x, y, shrink = 0) {
  // Even-odd ray cast, with an optional shrink toward the island centre so
  // scatter can stay off the beach.
  const cx = 2700, cy = 1950;
  const px = x + (cx - x) * shrink, py = y + (cy - y) * shrink;
  let inside = false;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const [xi, yi] = COAST[i], [xj, yj] = COAST[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Lake Mirror in the middle, a river running south from it to the sea.
export const LAKE = { x: 2620, y: 1980, rx: 520, ry: 340 };
export const RIVER = [[2620, 2300], [2500, 2720], [2620, 3120], [2560, 3520]];

export function inWater(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  if (dx * dx + dy * dy < 1) return true;
  for (let i = 0; i < RIVER.length - 1; i++) {
    if (distToSegment(x, y, RIVER[i], RIVER[i + 1]) < 62) return true;
  }
  return !insideCoast(x, y);
}

export function distToSegment(px, py, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (a[0] + vx * t), py - (a[1] + vy * t));
}

// Nine landmarks. Each is a place with a name, a silhouette and a reason to go.
export const LANDMARKS = [
  { id: 'port', name: 'Port Solmere', icon: '⚓', x: 1180, y: 2820, kind: 'city', blurb: 'Ferry town, market square, your starting car.' },
  { id: 'falls', name: 'Crystal Falls', icon: '💧', x: 1080, y: 880, kind: 'falls', blurb: 'A waterfall you can walk behind.' },
  { id: 'windmill', name: 'Windmill Fields', icon: '🌾', x: 2260, y: 760, kind: 'farm', blurb: 'Golden wheat and three slow sails.' },
  { id: 'frost', name: 'Frostpeak Observatory', icon: '🔭', x: 3980, y: 820, kind: 'mountain', blurb: 'Snow, pines and a telescope dome.' },
  { id: 'lighthouse', name: 'Cape Lantern', icon: '🗼', x: 4580, y: 1760, kind: 'lighthouse', blurb: 'The light that guides the night ferries.' },
  { id: 'ruins', name: 'Sunken Ruins', icon: '🏛', x: 3520, y: 2320, kind: 'ruins', blurb: 'Broken columns older than the port.' },
  { id: 'dunes', name: 'Ember Dunes', icon: '🏜', x: 4120, y: 3020, kind: 'desert', blurb: 'Red sand, an oasis and a dune buggy.' },
  { id: 'lake', name: 'Lake Mirror', icon: '🛶', x: 2620, y: 1560, kind: 'lake', blurb: 'Still water, a jetty and the bridge road.' },
  { id: 'forest', name: 'Verdant Hollow', icon: '🌲', x: 1560, y: 1760, kind: 'forest', blurb: 'Old pines and a forester\'s cabin.' },
];

// The road loop, in driving order. Route-finding walks this ring either way
// and picks the shorter direction; traffic drives it too.
export const ROAD = [
  [1180, 2820], [1500, 2620], [1980, 2560], [2380, 2380], [2620, 2140],
  [2620, 1820], [2860, 1560], [3300, 1420], [3520, 1900], [3520, 2320],
  [3920, 2620], [4120, 3020], [3720, 3220], [3120, 3260], [2620, 3180],
  [2040, 3220], [1500, 3120], [1180, 2820],
];
// Spurs off the loop to the far landmarks.
export const SPURS = [
  [[1500, 2620], [1320, 2060], [1560, 1760], [1280, 1240], [1080, 880]],
  [[2860, 1560], [2560, 1080], [2260, 760]],
  [[3300, 1420], [3680, 1080], [3980, 820]],
  [[3520, 1900], [4080, 1820], [4580, 1760]],
  [[2620, 1820], [2620, 1560]],
];

export const ALL_ROADS = [ROAD, ...SPURS];

export function onRoad(x, y, pad = 46) {
  for (const line of ALL_ROADS) {
    for (let i = 0; i < line.length - 1; i++) {
      if (distToSegment(x, y, line[i], line[i + 1]) < pad) return true;
    }
  }
  return false;
}

// Route from a point to a target along the road ring (plus straight legs at
// both ends). Returns a list of [x, y] waypoints for the gold route line.
export function findRoute(fromX, fromY, toX, toY) {
  const nodes = ROAD.slice(0, -1);
  const nearest = (x, y) => {
    let best = 0, bd = 1e18;
    nodes.forEach(([nx, ny], i) => {
      const d = (nx - x) ** 2 + (ny - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const a = nearest(fromX, fromY), b = nearest(toX, toY);
  const walk = (dir) => {
    const pts = []; let i = a, len = 0;
    while (true) {
      pts.push(nodes[i]);
      if (i === b) break;
      const j = (i + dir + nodes.length) % nodes.length;
      len += Math.hypot(nodes[j][0] - nodes[i][0], nodes[j][1] - nodes[i][1]);
      i = j;
    }
    return { pts, len };
  };
  const cw = walk(1), ccw = walk(-1);
  const ring = cw.len <= ccw.len ? cw.pts : ccw.pts;
  return [[fromX, fromY], ...ring, [toX, toY]];
}

// The Grand Tour: eight tasks, each teaching one corner of the island.
// `mode` hints how it is best done; nothing is locked — free roam always.
export const QUESTS = [
  { title: 'Meet the harbourmaster', at: 'port', x: 1260, y: 2740, mode: 'foot',
    text: 'Find Harbourmaster June by the market fountain in Port Solmere.' },
  { title: 'Deliver the lighthouse lamp', at: 'lighthouse', x: 4580, y: 1760, mode: 'car',
    text: 'Drive the new lamp east to Cape Lantern. Follow the gold route.' },
  { title: 'Climb to the observatory', at: 'frost', x: 3980, y: 820, mode: 'car',
    text: 'Take the mountain spur north to Frostpeak Observatory.' },
  { title: 'Walk behind Crystal Falls', at: 'falls', x: 1080, y: 880, mode: 'foot',
    text: 'Leave the car and step behind the waterfall on foot.' },
  { title: 'Bread for the forester', at: 'forest', x: 1560, y: 1760, mode: 'foot',
    text: 'Carry the windmill loaf into Verdant Hollow cabin.' },
  { title: 'Read the ruin stone', at: 'ruins', x: 3520, y: 2320, mode: 'foot',
    text: 'On foot among the columns: read the Sunken Ruins stone.' },
  { title: 'Cross the Ember Dunes', at: 'dunes', x: 4120, y: 3020, mode: 'car',
    text: 'Grab the dune buggy and reach the oasis before dusk.' },
  { title: 'Home for the ferry lights', at: 'port', x: 1180, y: 2820, mode: 'any',
    text: 'Return to Port Solmere. The Grand Tour ends where it began.' },
];

// Twelve hidden stars: rooftops, behind the falls, the ruin arch, the oasis…
export const STARS = [
  [1180, 2680], [1080, 820], [2260, 700], [3980, 760], [4580, 1700],
  [3520, 2260], [4120, 2960], [2620, 1500], [1560, 1700], [2620, 1980],
  [720, 1500], [4700, 2600],
];

// Parked vehicles the player can take. Each handles differently.
export const VEHICLES = [
  { id: 'city', name: 'Solmere City Car', x: 1320, y: 2920, angle: -0.4, color: '#e94f37', top: 560, grip: 3.2, accel: 430 },
  { id: 'buggy', name: 'Ember Dune Buggy', x: 4020, y: 3120, angle: 2.6, color: '#f2a007', top: 640, grip: 2.2, accel: 520 },
  { id: 'truck', name: 'Frostpeak Truck', x: 3880, y: 940, angle: 0.8, color: '#2a9d8f', top: 470, grip: 4.0, accel: 380 },
];

// Buildings: hand-placed blocks for the port, farms and cabins elsewhere.
// Each is a solid rect with a roof colour; the renderer extrudes them.
function town(cx, cy, cols, rows, rng, palette) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (rng() < 0.18) continue;
    out.push({
      x: cx + (c - cols / 2) * 150 + (rng() - 0.5) * 30,
      y: cy + (r - rows / 2) * 140 + (rng() - 0.5) * 26,
      w: 86 + rng() * 44, h: 74 + rng() * 40,
      roof: palette[Math.floor(rng() * palette.length)],
      tall: 26 + rng() * 54,
    });
  }
  return out;
}

export function buildBuildings() {
  const rng = makeRng(20261224);
  const roofs = ['#c8553d', '#588157', '#3d5a80', '#bc6c25', '#7f5539', '#9d4edd'];
  const list = [
    ...town(1180, 2820, 5, 4, rng, roofs),          // Port Solmere
    ...town(2260, 860, 3, 2, rng, ['#bc6c25', '#dda15e', '#606c38']), // farm
    { x: 1560, y: 1840, w: 110, h: 84, roof: '#606c38', tall: 30 },  // cabin
    { x: 3980, y: 900, w: 150, h: 110, roof: '#e0e6ed', tall: 70 },  // observatory
    { x: 4580, y: 1840, w: 90, h: 80, roof: '#c8553d', tall: 34 },   // keeper cottage
    { x: 4120, y: 3120, w: 120, h: 86, roof: '#dda15e', tall: 28 },  // oasis hut
    { x: 2620, y: 1660, w: 130, h: 76, roof: '#3d5a80', tall: 30 },  // boathouse
  ];
  // Keep the market square and quest spots clear.
  const clearSpots = [[1180, 2960], ...VEHICLES.map((v) => [v.x, v.y])];
  return list.filter((b) => Math.hypot(b.x - 1180, b.y - 2820) > 150
    && clearSpots.every(([x, y]) => Math.hypot(b.x - x, b.y - y) > 190)
    && QUESTS.every((q) => Math.hypot(b.x - q.x, b.y - q.y) > 130)
    && !onRoad(b.x, b.y, 95) && !inWater(b.x, b.y));
}

// Seeded scatter: pines in the forest and on Frostpeak, palms on the coast,
// cacti in the dunes, rocks and flowers everywhere else. Never on a road,
// in water, or inside a building.
export function buildScatter(buildings) {
  const rng = makeRng(987654);
  const items = [];
  const clear = (x, y) => insideCoast(x, y, 0.012) && !inWater(x, y) && !onRoad(x, y, 58)
    && buildings.every((b) => Math.abs(b.x - x) > b.w / 2 + 26 || Math.abs(b.y - y) > b.h / 2 + 26)
    && LANDMARKS.every((l) => Math.hypot(l.x - x, l.y - y) > 120);
  const scatter = (kind, n, cx, cy, spread) => {
    let placed = 0, guard = 0;
    while (placed < n && guard++ < n * 30) {
      const x = cx + (rng() - 0.5) * spread, y = cy + (rng() - 0.5) * spread * 0.78;
      if (!clear(x, y)) continue;
      items.push({ kind, x, y, s: 0.75 + rng() * 0.7, hue: rng() });
      placed++;
    }
  };
  scatter('pine', 340, 1560, 1760, 1500);   // Verdant Hollow
  scatter('pine', 190, 3980, 900, 1250);   // Frostpeak slopes
  scatter('pine', 130, 1100, 1050, 950);   // falls woods
  scatter('oak', 240, 2700, 1950, 3600);   // island-wide oaks
  scatter('palm', 120, 1500, 3250, 2100);  // south coast
  scatter('palm', 60, 4500, 2100, 800);    // east cape
  scatter('cactus', 90, 4180, 2980, 1050); // dunes
  scatter('rock', 170, 2700, 1900, 4000);
  scatter('flower', 420, 2400, 1700, 3400);
  scatter('wheat', 260, 2260, 780, 900);
  return items;
}

// Biome tint at a point, used by the ground painter.
export function biomeAt(x, y) {
  if (Math.hypot(x - 4120, y - 3020) < 760) return 'desert';
  if (Math.hypot(x - 3980, y - 820) < 820) return 'snow';
  if (Math.hypot(x - 1560, y - 1760) < 820) return 'forest';
  if (Math.hypot(x - 2260, y - 780) < 620) return 'farm';
  if (Math.hypot(x - 1180, y - 2820) < 560) return 'town';
  return 'grass';
}
