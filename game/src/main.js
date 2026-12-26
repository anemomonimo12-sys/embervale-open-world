// Embervale — The Lantern Road. Game state, input, movement on foot and in the
// ember cart, the six-step quest chain, slime combat, weather and day cycle.
// Rendering lives in render.js, world data in world.js, sound in audio.js.

import { WORLD, LANDMARKS, QUESTS, landmarkById, generateWorld, inLake } from './world.js';
import { drawWorld, drawHud, drawBigMap, drawStart, drawWin } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // staged scenes for screenshots: cover|vehicle|map|shrine|start

const view = { w: 1280, h: 720 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function freshState() {
  const world = generateWorld(7);
  return {
    mode: 'start', // start | play | win
    world,
    player: {
      x: 820, y: 2120, vx: 0, vy: 0, hp: 100, maxHp: 100, stamina: 100,
      phase: 0, moving: false, facing: 1, aim: 0, swing: 0, swingCd: 0, hurtCd: 0,
    },
    cam: { x: 0, y: 0 },
    keys: new Set(),
    mouse: { x: view.w / 2, y: view.h / 2, down: false },
    driving: false,
    questIndex: 0,
    quest: QUESTS[0],
    routeTo: null,
    waypoint: null,
    shards: 0,
    coins: 0,
    kills: 0,
    flags: { metElder: false, tempered: false, hasOil: false, lampLit: false, emberLit: false },
    visited: new Set(['village']),
    dialogue: null,
    prompt: null,
    toast: null,
    drops: [],
    particles: [],
    birds: Array.from({ length: 7 }, (_, i) => ({ x: 400 + i * 620, y: 500 + (i % 3) * 700, phase: i * 1.3, speed: 26 + i * 4 })),
    rain: Array.from({ length: 130 }, (_, i) => ({ x: (i * 173) % 1600, y: (i * 271) % 900 })),
    weather: 'clear',
    weatherTimer: 70,
    dayT: 0.34,
    time: 0,
    playTime: 0,
    mapOpen: false,
    bigMapRect: null,
    interactCd: 0,
  };
}

let state = freshState();

function toast(text, seconds = 4) {
  state.toast = { text, until: state.time + seconds };
  statusEl.textContent = text;
}

function say(name, text) {
  state.dialogue = { name, text };
  sfx.talk();
}

function puff(x, y, color, count = 6, spread = 60) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (Math.random() * 24 - 12), y: y + (Math.random() * 14 - 7),
      vx: Math.random() * spread - spread / 2, vy: -Math.random() * 46 - 8,
      r: 3 + Math.random() * 6, life: 0.7 + Math.random() * 0.6, maxLife: 1.2, color,
    });
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
}

function questTarget() {
  if (state.waypoint) return state.waypoint;
  const q = state.quest;
  if (!q) return null;
  if (q.id === 'shards') {
    const left = state.world.shards.filter((s) => !s.taken);
    if (!left.length) return null;
    left.sort((a, b) => Math.hypot(a.x - state.player.x, a.y - state.player.y) - Math.hypot(b.x - state.player.x, b.y - state.player.y));
    return left[0];
  }
  const l = landmarkById(q.target);
  return l ? { x: l.x, y: l.y } : null;
}

function advanceQuest() {
  const done = state.quest;
  if (done) {
    state.coins += done.reward;
    toast(`Quest complete: ${done.title}  (+${done.reward} coins)`, 5);
    sfx.quest();
  }
  state.questIndex += 1;
  state.quest = QUESTS[state.questIndex] || null;
  state.waypoint = null;
  if (!state.quest) {
    state.flags.emberLit = true;
    state.mode = 'win';
    sfx.win();
  }
}

// ---- collision -------------------------------------------------------------

function blocked(x, y, radius, inCart) {
  if (x < 50 || y < 210 || x > WORLD.w - 50 || y > WORLD.h - 50) return true;
  if (inLake(x, y, -radius * 0.4)) return true;
  for (const h of state.world.houses) {
    if (Math.abs(x - h.x) < h.w / 2 + radius && Math.abs(y - h.y) < h.h / 2 + radius) return true;
  }
  if (!inCart) {
    for (const t of state.world.trees) {
      if (Math.abs(t.x - x) > 70 || Math.abs(t.y - y) > 70) continue;
      if (Math.hypot(t.x - x, t.y - y) < radius + 12) return true;
    }
  }
  return false;
}

function tryMove(entity, dx, dy, radius, inCart = false) {
  if (!blocked(entity.x + dx, entity.y, radius, inCart)) entity.x += dx;
  if (!blocked(entity.x, entity.y + dy, radius, inCart)) entity.y += dy;
}

// ---- interaction -----------------------------------------------------------

function nearestNpc() {
  let best = null, bestD = 110;
  for (const n of state.world.npcs) {
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function interact() {
  if (state.interactCd > 0) return;
  state.interactCd = 0.25;
  if (state.dialogue) { state.dialogue = null; return; }
  const p = state.player, cart = state.world.cart;
  const q = state.quest;
  // vehicle enter / exit
  if (state.driving) {
    state.driving = false;
    p.x = cart.x + Math.cos(cart.angle + Math.PI / 2) * 62;
    p.y = cart.y + Math.sin(cart.angle + Math.PI / 2) * 62;
    sfx.door();
    toast('You hop out of the ember cart.');
    return;
  }
  if (Math.hypot(cart.x - p.x, cart.y - p.y) < 105) {
    state.driving = true;
    sfx.engine();
    toast('Driving the Ember Cart — WASD to drive, E to hop out.');
    return;
  }
  // landmark actions
  const lamp = landmarkById('lighthouse'), shrine = landmarkById('shrine');
  if (q && q.id === 'lamp' && Math.hypot(lamp.x - p.x, lamp.y - p.y) < 150) {
    state.flags.lampLit = true;
    say('Sunspire Lighthouse', 'The lamp catches with a warm whoosh. A beam sweeps the coast road home.');
    advanceQuest();
    return;
  }
  if (q && q.id === 'ember' && Math.hypot(shrine.x - p.x, shrine.y - p.y) < 170) {
    say('Ember Shrine', 'You lay the tempered shards in the bowl. The valley ember blooms into flame!');
    advanceQuest();
    return;
  }
  // talk
  const npc = nearestNpc();
  if (!npc) return;
  if (q && q.id === 'elder' && npc.role === 'elder') {
    state.flags.metElder = true;
    say(npc.name, npc.line);
    advanceQuest();
  } else if (q && q.id === 'mill' && npc.role === 'miller') {
    state.flags.tempered = true;
    say(npc.name, npc.line);
    advanceQuest();
  } else if (q && q.id === 'oil' && npc.role === 'merchant') {
    if (Math.hypot(cart.x - p.x, cart.y - p.y) > 750) {
      say(npc.name, 'That oil cask is far too heavy for boots. Bring the ember cart here and I will load it for you.');
      return;
    }
    state.flags.hasOil = true;
    say(npc.name, npc.line);
    advanceQuest();
  } else {
    say(npc.name, npc.line);
  }
}

function currentPrompt() {
  if (state.dialogue || state.mode !== 'play') return null;
  const p = state.player, cart = state.world.cart, q = state.quest;
  if (state.driving) return 'E — hop out of the ember cart';
  if (Math.hypot(cart.x - p.x, cart.y - p.y) < 105) return 'E — drive the Ember Cart (cross the valley fast!)';
  const lamp = landmarkById('lighthouse'), shrine = landmarkById('shrine');
  if (q && q.id === 'lamp' && Math.hypot(lamp.x - p.x, lamp.y - p.y) < 150) return 'E — light the Sunspire lamp';
  if (q && q.id === 'ember' && Math.hypot(shrine.x - p.x, shrine.y - p.y) < 170) return 'E — relight the valley ember';
  const npc = nearestNpc();
  if (npc) return `E — talk to ${npc.name}`;
  return null;
}

// ---- update ----------------------------------------------------------------

function updatePlayer(dt) {
  const p = state.player;
  if (state.driving) {
    const cart = state.world.cart;
    const fwd = (state.keys.has('w') || state.keys.has('arrowup') ? 1 : 0) - (state.keys.has('s') || state.keys.has('arrowdown') ? 1 : 0);
    const turn = (state.keys.has('d') || state.keys.has('arrowright') ? 1 : 0) - (state.keys.has('a') || state.keys.has('arrowleft') ? 1 : 0);
    const maxSpeed = fwd >= 0 ? 560 : -220;
    cart.speed += ((fwd ? maxSpeed : 0) - cart.speed) * Math.min(1, dt * (fwd ? 1.6 : 2.6));
    if (Math.abs(cart.speed) > 12) cart.angle += turn * dt * 1.9 * Math.sign(cart.speed);
    const nx = cart.x + Math.cos(cart.angle) * cart.speed * dt;
    const ny = cart.y + Math.sin(cart.angle) * cart.speed * dt;
    if (!blocked(nx, ny, 40, true)) { cart.x = nx; cart.y = ny; } else cart.speed *= 0.4;
    p.x = cart.x; p.y = cart.y;
    p.moving = Math.abs(cart.speed) > 20;
    p.phase += dt * Math.abs(cart.speed) * 0.02;
    if (Math.abs(cart.speed) > 180 && Math.random() < 0.75) {
      puff(cart.x - Math.cos(cart.angle) * 52, cart.y - Math.sin(cart.angle) * 52 + 14, '#e8d9a8', 2, 40);
    }
    return;
  }
  let dx = (state.keys.has('d') || state.keys.has('arrowright') ? 1 : 0) - (state.keys.has('a') || state.keys.has('arrowleft') ? 1 : 0);
  let dy = (state.keys.has('s') || state.keys.has('arrowdown') ? 1 : 0) - (state.keys.has('w') || state.keys.has('arrowup') ? 1 : 0);
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  const sprinting = (state.keys.has('shift')) && p.stamina > 1 && (dx || dy);
  const speed = sprinting ? 355 : 225;
  p.stamina = Math.max(0, Math.min(100, p.stamina + (sprinting ? -26 : 15) * dt));
  p.moving = Boolean(dx || dy);
  if (p.moving) {
    tryMove(p, dx * speed * dt, dy * speed * dt, 18);
    p.phase += dt * (sprinting ? 13 : 10);
    if (sprinting && Math.random() < 0.5) puff(p.x, p.y + 14, '#d9e6c3', 1, 30);
    if (dx) p.facing = dx > 0 ? 1 : -1;
  }
  p.aim = Math.atan2(state.mouse.y + state.cam.y - p.y, state.mouse.x + state.cam.x - p.x);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swing = Math.max(0, p.swing - dt * 4.2);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
}

function swingSword() {
  const p = state.player;
  if (state.driving || p.swingCd > 0 || state.mode !== 'play' || state.dialogue) return;
  p.swing = 1;
  p.swingCd = 0.38;
  sfx.swing();
  for (const s of state.world.slimes) {
    if (s.dead) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    const ang = Math.atan2(s.y - p.y, s.x - p.x);
    let diff = Math.abs(ang - p.aim) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (d < 92 && diff < 1.25) {
      s.hp -= 1;
      s.hurt = 0.25;
      s.vx = Math.cos(ang) * 320;
      s.vy = Math.sin(ang) * 320;
      sfx.hit();
      if (s.hp <= 0) {
        s.dead = true;
        s.respawn = 45;
        state.kills += 1;
        state.drops.push({ x: s.x, y: s.y, kind: Math.random() < 0.3 ? 'heart' : 'coin' });
        toast('Ember slime bested!');
      }
    }
  }
}

function updateWorld(dt) {
  const p = state.player;
  // villagers stroll around their home spots
  for (const n of state.world.npcs) {
    n.phase += dt * 8;
    n.wait -= dt;
    const d = Math.hypot(n.tx - n.x, n.ty - n.y);
    n.moving = d > 8;
    if (n.moving) {
      n.x += ((n.tx - n.x) / d) * 52 * dt;
      n.y += ((n.ty - n.y) / d) * 52 * dt;
      n.facing = n.tx >= n.x ? 1 : -1;
    } else if (n.wait <= 0) {
      n.tx = n.homeX + (Math.random() * 260 - 130);
      n.ty = n.homeY + (Math.random() * 200 - 100);
      n.wait = 2 + Math.random() * 4;
    }
  }
  // slimes hop, chase when close, bump the player
  for (const s of state.world.slimes) {
    if (s.dead) {
      s.respawn -= dt;
      if (s.respawn <= 0) { s.dead = false; s.hp = 3; s.x = s.homeX; s.y = s.homeY; }
      continue;
    }
    s.hop += dt * 7;
    s.hurt = Math.max(0, s.hurt - dt);
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.vx *= 0.86; s.vy *= 0.86;
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    if (d < 330 && d > 44) {
      s.x += ((p.x - s.x) / d) * 118 * dt;
      s.y += ((p.y - s.y) / d) * 118 * dt;
    }
    if (d < 46 && !state.driving && p.hurtCd <= 0) {
      p.hp -= 9;
      p.hurtCd = 0.9;
      sfx.hurt();
      toast('Ouch! An ember slime singed you — swing with mouse click or Space.');
      if (p.hp <= 0) {
        p.hp = p.maxHp;
        p.x = 820; p.y = 2120;
        toast('You wake up on the village green, singed but smiling.', 6);
      }
    }
  }
  // pickups
  for (const sh of state.world.shards) {
    if (!sh.taken && Math.hypot(sh.x - p.x, sh.y - p.y) < 52) {
      sh.taken = true;
      state.shards += 1;
      puff(sh.x, sh.y, '#ffb703', 16, 110);
      sfx.pickup();
      toast(`Ember shard gathered (${state.shards}/5)`);
      if (state.quest && state.quest.id === 'shards' && state.shards >= 5) advanceQuest();
    }
  }
  state.drops = state.drops.filter((d) => {
    if (Math.hypot(d.x - p.x, d.y - p.y) < 46) {
      if (d.kind === 'coin') { state.coins += 5; sfx.coin(); toast('+5 coins'); }
      else { p.hp = Math.min(p.maxHp, p.hp + 30); sfx.pickup(); toast('+30 health'); }
      return false;
    }
    return true;
  });
  state.particles = state.particles.filter((pt) => {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.r += dt * 7;
    return pt.life > 0;
  });
  for (const b of state.birds) {
    b.x += b.speed * dt;
    if (b.x > WORLD.w + 80) b.x = -80;
  }
  // landmark discovery
  for (const l of LANDMARKS) {
    if (!state.visited.has(l.id) && Math.hypot(l.x - p.x, l.y - p.y) < 260) {
      state.visited.add(l.id);
      toast(`Discovered: ${l.name} — ${l.blurb}`, 6);
    }
  }
  // weather + clock (a full day is about six minutes)
  state.dayT = (state.dayT + dt / 360) % 1;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weather = state.weather === 'rain' ? 'clear' : (Math.random() < 0.45 ? 'rain' : 'clear');
    state.weatherTimer = 55 + Math.random() * 70;
    if (state.weather === 'rain') toast('Rain rolls over Embervale.');
  }
}

function update(dt) {
  state.time += dt;
  state.interactCd = Math.max(0, state.interactCd - dt);
  if (state.mode === 'play' && !state.mapOpen) {
    state.playTime += dt;
    if (!state.dialogue) updatePlayer(dt);
    updateWorld(dt);
  }
  state.routeTo = state.mode === 'play' ? questTarget() : null;
  state.prompt = currentPrompt();
  const p = state.player;
  const lead = state.driving ? 130 : 40;
  const tx = clamp(p.x + Math.cos(state.world.cart.angle) * (state.driving ? lead : 0) - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
  const ty = clamp(p.y + Math.sin(state.world.cart.angle) * (state.driving ? lead : 0) - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
  state.cam.x += (tx - state.cam.x) * Math.min(1, dt * 5);
  state.cam.y += (ty - state.cam.y) * Math.min(1, dt * 5);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- input -----------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  ensureAudio();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (state.mode === 'start' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if (state.mode === 'win' && key === 'enter') { state.mode = 'play'; return; }
  if (state.mode === 'win' && key === 'r') { state = freshState(); state.mode = 'play'; return; }
  if (key === 'm') { state.mapOpen = !state.mapOpen; return; }
  if (key === 'escape') { state.mapOpen = false; state.dialogue = null; return; }
  if (key === 'e') interact();
  if (key === ' ') swingSword();
  if (key === 'n') toast(toggleMute() ? 'Sound off (N)' : 'Sound on (N)');
  state.keys.add(key === 'shift' ? 'shift' : key);
});
window.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));

canvas.addEventListener('mousemove', (e) => { state.mouse.x = e.clientX; state.mouse.y = e.clientY; });
canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  state.mouse.x = e.clientX; state.mouse.y = e.clientY;
  if (state.mode === 'start') { startGame(); return; }
  if (state.mapOpen && state.bigMapRect) {
    const r = state.bigMapRect;
    if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) {
      state.waypoint = {
        x: ((e.clientX - r.x) / r.w) * WORLD.w,
        y: ((e.clientY - r.y) / r.h) * WORLD.h,
      };
      toast('Waypoint pinned — follow the golden route. Click again to move it.');
      state.mapOpen = false;
    }
    return;
  }
  if (state.dialogue) { state.dialogue = null; return; }
  swingSword();
});

function startGame() {
  state.mode = 'play';
  toast('Quest: speak with Elder Mira in Embervale Village. Follow the golden route!', 6);
}

// ---- staged screenshot scenes (real game states, set via ?shot=) -----------

function stageShot(name) {
  const p = state.player, cart = state.world.cart;
  state.mode = 'play';
  if (name === 'cover') {
    // Village green at golden hour: Wren, Elder Mira, the cart, houses, quest + minimap.
    p.x = 905; p.y = 2115; p.facing = 1;
    cart.x = 1115; cart.y = 1968; cart.angle = -0.5;
    state.dayT = 0.34;
    toast('Quest: speak with Elder Mira — the Lantern Road awaits!', 999);
  } else if (name === 'vehicle') {
    // Driving the coast road toward the lighthouse, quest 5 underway.
    state.questIndex = 4; state.quest = QUESTS[4]; state.shards = 5; state.coins = 95;
    state.flags = { metElder: true, tempered: true, hasOil: true, lampLit: false, emberLit: false };
    state.driving = true;
    cart.x = 4015; cart.y = 1510; cart.angle = -1.28; cart.speed = 470;
    puff(cart.x - Math.cos(cart.angle) * 60, cart.y - Math.sin(cart.angle) * 60 + 16, '#e8d9a8', 14, 70);
    p.x = cart.x; p.y = cart.y;
    state.dayT = 0.42;
    toast('Driving the Ember Cart up the coast road to Sunspire Lighthouse', 999);
  } else if (name === 'map') {
    state.questIndex = 3; state.quest = QUESTS[3]; state.shards = 5; state.coins = 65;
    state.driving = true;
    cart.x = 2300; cart.y = 2980; cart.angle = 0.1;
    p.x = cart.x; p.y = cart.y;
    state.mapOpen = true;
    state.dayT = 0.36;
  } else if (name === 'shrine') {
    // Night at the shrine, ember relit, completion screen over the glowing scene.
    state.questIndex = 6; state.quest = null; state.shards = 5; state.coins = 200; state.kills = 6;
    state.flags = { metElder: true, tempered: true, hasOil: true, lampLit: true, emberLit: true };
    state.visited = new Set(LANDMARKS.map((l) => l.id));
    p.x = 1500; p.y = 3180;
    cart.x = 1720; cart.y = 3100; cart.angle = 2.8;
    state.dayT = 0.79;
    state.playTime = 754;
    state.mode = 'win';
  } else if (name === 'start') {
    p.x = 880; p.y = 2085;
    state.mode = 'start';
  }
  state.routeTo = questTarget();
  state.cam.x = clamp(p.x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
  state.cam.y = clamp(p.y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
}
if (shot) stageShot(shot);

// ---- main loop -------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt; // staged scenes still animate (windmill, flame, route dashes)
  if (state.mode === 'start') drawStart(ctx, state, view, state.time);
  else if (state.mode === 'win') { drawWin(ctx, state, view, state.time); drawHud(ctx, state, view); }
  else {
    drawWorld(ctx, state, view);
    drawHud(ctx, state, view);
    if (state.mapOpen) drawBigMap(ctx, state, view);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
