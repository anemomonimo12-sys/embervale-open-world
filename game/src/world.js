// Embervale world data: one large crossable valley, its roads, named landmarks,
// quest chain, and the seeded scatter of trees, rocks, flowers, shards and slimes.
// Everything here is original to this game; generation is deterministic per seed.

export const WORLD = { w: 4800, h: 3600 };

// Named places the player can find, read on the map, and travel between.
export const LANDMARKS = [
  { id: 'village',   name: 'Embervale Village', x: 820,  y: 2050, kind: 'village',  blurb: 'Home of Elder Mira and the Lantern Road.' },
  { id: 'mill',      name: 'Old Mill',          x: 1780, y: 1520, kind: 'mill',     blurb: 'Bram grinds grain and tempers ember shards.' },
  { id: 'lake',      name: 'Crystal Lake',      x: 2750, y: 1050, kind: 'lake',     blurb: 'Still water under the pine ridge.' },
  { id: 'tower',     name: 'Pinewatch Tower',   x: 2350, y: 620,  kind: 'tower',    blurb: 'A lookout over the northern pines.' },
  { id: 'lighthouse',name: 'Sunspire Lighthouse',x: 4250, y: 720, kind: 'lighthouse',blurb: 'Its lamp guides carts home after dark.' },
  { id: 'market',    name: 'Dustmarket',        x: 3450, y: 2620, kind: 'market',   blurb: 'Lantern oil, spice and tall stories.' },
  { id: 'shrine',    name: 'Ember Shrine',      x: 1500, y: 2920, kind: 'shrine',   blurb: 'Where the valley ember is kept alight.' },
  { id: 'windmill',  name: 'Windmill Hill',     x: 1150, y: 880,  kind: 'windmill', blurb: 'Sails that turn even on windless days.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// The Lantern Road: polylines joining every landmark, so the whole valley can
// be crossed by following a visible route on foot or in the ember cart.
export const ROADS = [
  [[820, 2050], [1250, 1900], [1780, 1520], [2150, 1180], [2750, 1050], [3500, 900], [4250, 720]],
  [[820, 2050], [1050, 2450], [1500, 2920], [2300, 3000], [3450, 2620]],
  [[1780, 1520], [2050, 1050], [2350, 620]],
  [[820, 2050], [950, 1450], [1150, 880], [1750, 700], [2350, 620]],
  [[3450, 2620], [3900, 1900], [4250, 720]],
  [[2750, 1050], [3050, 1750], [3450, 2620]],
];

// Six-step quest chain across the whole map: talk, gather, deliver, drive, light, return.
export const QUESTS = [
  { id: 'elder',   title: 'A Word with Elder Mira', goal: 'Speak with Elder Mira in Embervale Village', target: 'village', reward: 10 },
  { id: 'shards',  title: 'Five Ember Shards',      goal: 'Gather 5 ember shards scattered in the wilds', target: null, reward: 25 },
  { id: 'mill',    title: 'Tempered at the Mill',   goal: 'Bring the shards to Bram at the Old Mill', target: 'mill', reward: 20 },
  { id: 'oil',     title: 'Oil from Dustmarket',    goal: 'Drive the ember cart to Dustmarket and fetch lantern oil', target: 'market', reward: 30 },
  { id: 'lamp',    title: 'Light the Sunspire',     goal: 'Carry the oil to Sunspire Lighthouse and light its lamp', target: 'lighthouse', reward: 40 },
  { id: 'ember',   title: 'Relight the Ember',      goal: 'Return to the Ember Shrine and relight the valley ember', target: 'shrine', reward: 75 },
];

// Small deterministic RNG so every visit (and every screenshot) sees the same valley.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const nearRoadOrLandmark = (x, y, pad) => {
  for (const l of LANDMARKS) if (Math.hypot(x - l.x, y - l.y) < pad) return true;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < 90) return true;
    }
  }
  return false;
};

export const LAKE = { x: 2750, y: 1050, rx: 430, ry: 250 };
export const inLake = (x, y, pad = 0) =>
  ((x - LAKE.x) / (LAKE.rx + pad)) ** 2 + ((y - LAKE.y) / (LAKE.ry + pad)) ** 2 < 1;

// Biome tint by position: pine north, meadow middle, warm dust south-east.
export function biomeAt(x, y) {
  if (y > 2350 && x > 2400) return 'dust';
  if (y < 1150) return 'pine';
  if (x > 3700 && y < 1500) return 'shore';
  return 'meadow';
}

// Build every scatter layer once at load.
export function generateWorld(seed = 7) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], flowers = [], tufts = [], houses = [], stalls = [];
  let guard = 0;
  while (trees.length < 520 && guard++ < 9000) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    const b = biomeAt(x, y);
    const density = b === 'pine' ? 0.95 : b === 'meadow' ? 0.42 : b === 'shore' ? 0.3 : 0.1;
    if (rng() > density || inLake(x, y, 30) || nearRoadOrLandmark(x, y, 240)) continue;
    trees.push({ x, y, r: 26 + rng() * 26, pine: b === 'pine' || rng() < 0.35, hue: rng() });
  }
  guard = 0;
  while (rocks.length < 130 && guard++ < 3000) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    if (inLake(x, y, 10) || nearRoadOrLandmark(x, y, 170)) continue;
    rocks.push({ x, y, r: 14 + rng() * 26, rot: rng() * Math.PI });
  }
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (inLake(x, y)) continue;
    flowers.push({ x, y, c: ['#ffd166', '#ef476f', '#f8f4e3', '#c77dff'][i % 4], s: 2 + rng() * 2.5 });
  }
  for (let i = 0; i < 1100; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!inLake(x, y)) tufts.push({ x, y, s: 6 + rng() * 9, lean: rng() * 6 - 3 });
  }
  // Village houses around the green, market stalls in Dustmarket.
  const houseSpots = [[640, 1900], [1010, 1880], [620, 2220], [1040, 2240], [760, 1760], [1200, 2230], [540, 2050]];
  houseSpots.forEach(([x, y], i) => houses.push({ x, y, w: 110, h: 88, roof: ['#b5523c', '#8c5a2b', '#a03d5c', '#5b7a4a'][i % 4] }));
  for (let i = 0; i < 6; i++) {
    stalls.push({ x: 3320 + (i % 3) * 150, y: 2500 + Math.floor(i / 3) * 190, c: ['#e76f51', '#2a9d8f', '#e9c46a'][i % 3] });
  }
  // Ember shards: glowing pickups spread across biomes, off the road.
  const shards = [[1420, 1180], [2620, 480], [3560, 1480], [2050, 2380], [3980, 3050], [620, 3050], [4520, 1750], [3050, 2050]]
    .map(([x, y], i) => ({ id: i, x, y, taken: false }));
  // Ambient slimes that wander and chase; coins they may drop.
  const slimes = [];
  for (let i = 0; i < 16; i++) {
    const x = 500 + rng() * 3900, y = 400 + rng() * 2900;
    if (inLake(x, y, 60) || nearRoadOrLandmark(x, y, 320)) { i--; continue; }
    slimes.push({ x, y, homeX: x, homeY: y, hp: 3, vx: 0, vy: 0, hop: rng() * 6, hurt: 0, dead: false, respawn: 0 });
  }
  // Villagers with names, home spots and a line each.
  const npcs = [
    { name: 'Elder Mira', role: 'elder', x: 860, y: 1990, homeX: 860, homeY: 1990, c: '#7b4b94', line: 'The ember dims, Wren. Gather five shards and Bram will temper them.' },
    { name: 'Bram the Miller', role: 'miller', x: 1740, y: 1580, homeX: 1740, homeY: 1580, c: '#8c5a2b', line: 'Shards tempered. Now fetch lantern oil from Dustmarket — take the cart!' },
    { name: 'Sef of Dustmarket', role: 'merchant', x: 3420, y: 2560, homeX: 3420, homeY: 2560, c: '#e76f51', line: 'Lantern oil, fresh pressed. Mind the slimes on the coast road.' },
    { name: 'Pip', role: 'villager', x: 720, y: 2140, homeX: 720, homeY: 2140, c: '#2a9d8f', line: 'Press M for the big map. Click it to pin a waypoint!' },
    { name: 'Old Tam', role: 'villager', x: 980, y: 2150, homeX: 980, homeY: 2150, c: '#457b9d', line: 'The cart is faster than boots, but it hates lake water.' },
    { name: 'Warden Rue', role: 'villager', x: 2320, y: 700, homeX: 2320, homeY: 700, c: '#5b7a4a', line: 'From Pinewatch you can see the whole Lantern Road.' },
    { name: 'Fisher Anouk', role: 'villager', x: 2430, y: 1180, homeX: 2430, homeY: 1180, c: '#e9c46a', line: 'Crystal Lake is calmest just after rain.' },
  ].map((n) => ({ ...n, tx: n.x, ty: n.y, wait: rng() * 3, phase: rng() * 6 }));
  // The ember cart: the valley vehicle, parked by the village green.
  const cart = { x: 1010, y: 1990, angle: -0.4, speed: 0, name: 'Ember Cart' };
  return { trees, rocks, flowers, tufts, houses, stalls, shards, slimes, npcs, cart };
}
