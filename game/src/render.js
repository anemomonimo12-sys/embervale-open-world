// All drawing for Embervale: terrain, roads, landmarks, characters, the ember
// cart, HUD, minimap, big map, start screen and completion screen. Plain canvas
// 2D, painter's order by y so trees and roofs overlap walkers naturally.

import { WORLD, LANDMARKS, ROADS, LAKE, biomeAt } from './world.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(24,32,26,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 15, color = '#fff7e0') {
  ctx.font = `700 ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,28,20,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---- terrain ---------------------------------------------------------------

const BIOME_FILL = { meadow: '#79a85b', pine: '#5d8a52', dust: '#d9b878', shore: '#8fb573' };

function drawTerrain(ctx, cam, view) {
  // Large soft biome washes, then a fine checker of grass tones for texture.
  ctx.fillStyle = BIOME_FILL.meadow;
  ctx.fillRect(cam.x, cam.y, view.w, view.h);
  const washes = [
    ['pine', 0, 0, WORLD.w, 1250], ['dust', 2350, 2300, WORLD.w - 2350, WORLD.h - 2300],
    ['shore', 3650, 0, WORLD.w - 3650, 1600], ['meadow', 0, 2400, 1500, WORLD.h - 2400],
  ];
  for (const [b, x, y, w, h] of washes) {
    const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, 100, x + w / 2, y + h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, BIOME_FILL[b]);
    grad.addColorStop(1, 'rgba(121,168,91,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  const tile = 120;
  const x0 = Math.floor(cam.x / tile) * tile, y0 = Math.floor(cam.y / tile) * tile;
  for (let x = x0; x < cam.x + view.w + tile; x += tile) {
    for (let y = y0; y < cam.y + view.h + tile; y += tile) {
      if (((x / tile + y / tile) & 1) === 0) continue;
      ctx.fillStyle = biomeAt(x, y) === 'dust' ? 'rgba(255,230,170,0.13)' : 'rgba(255,255,220,0.07)';
      ctx.fillRect(x, y, tile, tile);
    }
  }
  // Northern mountain ridge framing the valley.
  for (let i = 0; i < 26; i++) {
    const mx = i * 195 + ((i * 73) % 60), mh = 210 + ((i * 137) % 150);
    ctx.fillStyle = i % 2 ? '#7d8a99' : '#6b7a8a';
    ctx.beginPath();
    ctx.moveTo(mx - 150, 190); ctx.lineTo(mx, 190 - mh); ctx.lineTo(mx + 150, 190); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f8fb';
    ctx.beginPath();
    ctx.moveTo(mx - 42, 190 - mh + 62); ctx.lineTo(mx, 190 - mh); ctx.lineTo(mx + 42, 190 - mh + 62);
    ctx.lineTo(mx + 16, 190 - mh + 46); ctx.lineTo(mx, 190 - mh + 66); ctx.lineTo(mx - 18, 190 - mh + 44);
    ctx.closePath(); ctx.fill();
  }
  // Crystal Lake with a pale shore and moving shine.
  ctx.fillStyle = '#e8d9a8';
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 22, 0, 0, TAU); ctx.fill();
  const water = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 70, 60, LAKE.x, LAKE.y, LAKE.rx);
  water.addColorStop(0, '#7fd4e8'); water.addColorStop(1, '#2e7fb8');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, TAU); ctx.fill();
}

function drawRoads(ctx) {
  for (const road of ROADS) {
    for (const [width, color] of [[64, '#b99a63'], [52, '#dec491'], [6, 'rgba(160,125,75,0.5)']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      road.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (width === 6) ctx.setLineDash([26, 34]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Lantern posts along the road: the Lantern Road itself.
  ctx.fillStyle = '#5a4632';
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay), steps = Math.floor(len / 330);
      for (let s = 1; s <= steps; s++) {
        const x = ax + (bx - ax) * (s / (steps + 1)) + 44, y = ay + (by - ay) * (s / (steps + 1)) - 30;
        ctx.fillRect(x - 3, y - 34, 6, 34);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(x, y - 42, 8, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5a4632';
      }
    }
  }
}

// ---- scenery pieces --------------------------------------------------------

function drawTree(ctx, t, time) {
  ctx.fillStyle = 'rgba(30,50,30,0.25)';
  ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, t.r * 0.9, t.r * 0.36, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(t.x - 5, t.y - 8, 10, 20);
  const sway = Math.sin(time * 0.9 + t.x * 0.01) * 2;
  if (t.pine) {
    for (let i = 0; i < 3; i++) {
      const w = t.r * (1.25 - i * 0.3), top = t.y - 26 - i * t.r * 0.62;
      ctx.fillStyle = ['#2f6b3c', '#357a44', '#3f8a4e'][i];
      ctx.beginPath();
      ctx.moveTo(t.x - w + sway * i * 0.4, top + t.r * 0.9);
      ctx.lineTo(t.x + sway * i * 0.4, top - t.r * 0.55);
      ctx.lineTo(t.x + w + sway * i * 0.4, top + t.r * 0.9);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const greens = ['#4e8f3f', '#5da34a', '#6fb457'];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + t.hue * 3;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * t.r * 0.42 + sway, t.y - t.r * 0.75 + Math.sin(a) * t.r * 0.3, t.r * 0.62, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,180,0.35)';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.3 + sway, t.y - t.r * 1.05, t.r * 0.34, 0, TAU); ctx.fill();
  }
}

function drawHouse(ctx, h) {
  ctx.fillStyle = 'rgba(30,50,30,0.25)';
  ctx.beginPath(); ctx.ellipse(h.x, h.y + h.h / 2 + 8, h.w * 0.62, 16, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2e4c4';
  ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.strokeStyle = '#8a6d45'; ctx.lineWidth = 3;
  ctx.strokeRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 14, h.y - h.h / 2 + 6);
  ctx.lineTo(h.x, h.y - h.h / 2 - 52);
  ctx.lineTo(h.x + h.w / 2 + 14, h.y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - h.h / 2 - 52); ctx.lineTo(h.x + h.w / 2 + 14, h.y - h.h / 2 + 6); ctx.lineTo(h.x, h.y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(h.x - 13, h.y + 8, 26, 36);
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(h.x - h.w / 2 + 14, h.y - 6, 20, 20);
  ctx.fillRect(h.x + h.w / 2 - 34, h.y - 6, 20, 20);
  ctx.fillStyle = '#9a8f85';
  ctx.fillRect(h.x + h.w / 2 - 30, h.y - h.h / 2 - 44, 16, 34);
}

function drawStall(ctx, s) {
  ctx.fillStyle = '#8a6d45';
  ctx.fillRect(s.x - 46, s.y - 6, 92, 40);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#fff7e0' : s.c;
    ctx.beginPath();
    ctx.moveTo(s.x - 56 + i * 23, s.y - 8);
    ctx.lineTo(s.x - 45 + i * 23, s.y - 46);
    ctx.lineTo(s.x - 33 + i * 23, s.y - 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e76f51';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s.x - 30 + i * 20, s.y + 12, 7, 0, TAU); ctx.fill(); }
}

function drawLandmark(ctx, l, state, time) {
  const { x, y } = l;
  ctx.save();
  ctx.translate(x, y);
  if (l.kind === 'mill' || l.kind === 'windmill') {
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.moveTo(-42, 60); ctx.lineTo(-26, -90); ctx.lineTo(26, -90); ctx.lineTo(42, 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5523c';
    ctx.beginPath(); ctx.moveTo(-36, -88); ctx.lineTo(0, -132); ctx.lineTo(36, -88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(-13, 18, 26, 42);
    ctx.save();
    ctx.translate(0, -78); ctx.rotate(time * 0.35 + (l.kind === 'mill' ? 0.6 : 0));
    ctx.strokeStyle = '#f2e4c4'; ctx.lineWidth = 9;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -92); ctx.stroke();
      ctx.fillStyle = 'rgba(255,247,224,0.85)';
      ctx.fillRect(2, -92, 26, 62);
    }
    ctx.restore();
  } else if (l.kind === 'tower') {
    ctx.fillStyle = '#9a8f85'; ctx.fillRect(-34, -120, 68, 180);
    ctx.fillStyle = '#857a70';
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * 26 - 9, -142, 18, 26);
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(-11, -96, 22, 30);
    ctx.fillStyle = '#5a4632'; ctx.fillRect(-14, 16, 28, 44);
    ctx.fillStyle = '#e76f51';
    ctx.beginPath(); ctx.moveTo(0, -142); ctx.lineTo(52, -128 + Math.sin(time * 3) * 4); ctx.lineTo(0, -112); ctx.closePath(); ctx.fill();
  } else if (l.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e63946' : '#fff7e0';
      const w = 46 - i * 5;
      ctx.fillRect(-w / 2, 60 - (i + 1) * 46, w, 46);
    }
    ctx.fillStyle = '#33415c'; ctx.fillRect(-24, -196, 48, 34);
    const lit = state.flags.lampLit;
    ctx.fillStyle = lit ? '#ffe66d' : '#b8c4ce';
    ctx.beginPath(); ctx.arc(0, -179, 13, 0, TAU); ctx.fill();
    if (lit) {
      const beam = ctx.createRadialGradient(0, -179, 10, 0, -179, 340);
      beam.addColorStop(0, 'rgba(255,230,109,0.55)'); beam.addColorStop(1, 'rgba(255,230,109,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.arc(0, -179, 340, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#33415c';
    ctx.beginPath(); ctx.moveTo(-30, -196); ctx.lineTo(0, -232); ctx.lineTo(30, -196); ctx.closePath(); ctx.fill();
  } else if (l.kind === 'shrine') {
    ctx.fillStyle = '#cfc4ae';
    ctx.beginPath(); ctx.ellipse(0, 34, 110, 34, 0, 0, TAU); ctx.fill();
    for (const sx of [-78, -40, 40, 78]) {
      ctx.fillStyle = '#a89a80'; ctx.fillRect(sx - 11, -66, 22, 104);
      ctx.fillStyle = '#8a7c62'; ctx.fillRect(sx - 16, -78, 32, 14);
    }
    ctx.fillStyle = '#8a7c62'; ctx.fillRect(-96, -96, 192, 18);
    const lit = state.flags.emberLit;
    const flame = 1 + Math.sin(time * 6) * 0.12;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.ellipse(0, 22, 34, 12, 0, 0, TAU); ctx.fill();
    const fg = ctx.createRadialGradient(0, -6, 4, 0, -6, lit ? 90 : 44);
    fg.addColorStop(0, lit ? 'rgba(255,214,102,0.95)' : 'rgba(255,150,80,0.75)');
    fg.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(0, -8, 30 * flame, (lit ? 62 : 34) * flame, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 24 * flame, 0, 0, TAU); ctx.fill();
  } else if (l.kind === 'village') {
    ctx.fillStyle = '#8a6d45'; ctx.fillRect(-5, -70, 10, 110);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -86, 17, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -86, 20, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#7b4b94';
    ctx.beginPath(); ctx.moveTo(0, -118); ctx.lineTo(64, -104 + Math.sin(time * 2.4) * 4); ctx.lineTo(0, -88); ctx.closePath(); ctx.fill();
  } else if (l.kind === 'market') {
    ctx.fillStyle = '#8a6d45'; ctx.fillRect(-70, -58, 140, 16);
    label(ctx, 'DUSTMARKET', 0, -46, 17, '#ffe9a3');
    ctx.fillRect(-64, -58, 9, 84); ctx.fillRect(55, -58, 9, 84);
  } else if (l.kind === 'lake') {
    ctx.fillStyle = '#8a6d45';
    ctx.fillRect(-150, 96, 190, 14);
    for (let i = 0; i < 5; i++) ctx.fillRect(-142 + i * 44, 96, 8, 30);
  }
  ctx.restore();
  label(ctx, l.name, x, y - (l.kind === 'lighthouse' ? 252 : l.kind === 'tower' ? 168 : 150), 19);
}

// ---- characters & vehicle --------------------------------------------------

function drawPerson(ctx, x, y, opts) {
  const { cloak, hood, phase = 0, moving = false, facing = 1, name = null, sword = 0, aim = 0 } = opts;
  const bob = moving ? Math.abs(Math.sin(phase)) * 4 : Math.sin(phase * 0.4) * 1.2;
  ctx.fillStyle = 'rgba(30,50,30,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 17, 6, 0, 0, TAU); ctx.fill();
  // legs
  ctx.strokeStyle = '#3d405b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  const step = moving ? Math.sin(phase) * 10 : 0;
  ctx.beginPath(); ctx.moveTo(x - 5, y + 4 - bob); ctx.lineTo(x - 5 + step, y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5, y + 4 - bob); ctx.lineTo(x + 5 - step, y + 16); ctx.stroke();
  // cloak body
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 10 - bob);
  ctx.quadraticCurveTo(x - 17, y - 22 - bob, x, y - 26 - bob);
  ctx.quadraticCurveTo(x + 17, y - 22 - bob, x + 15, y + 10 - bob);
  ctx.quadraticCurveTo(x, y + 16 - bob, x - 15, y + 10 - bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.fillRect(x - 12, y - 2 - bob, 24, 4);
  // head + hood
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x, y - 34 - bob, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = hood;
  ctx.beginPath(); ctx.arc(x, y - 37 - bob, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 37 - bob); ctx.lineTo(x + facing * 4, y - 56 - bob); ctx.lineTo(x + 13, y - 37 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(x - 4 + facing * 2, y - 33 - bob, 1.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4 + facing * 2, y - 33 - bob, 1.8, 0, TAU); ctx.fill();
  if (sword > 0) {
    const swing = (1 - sword) * 1.9 - 0.95;
    const a = aim + swing;
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 14, y - 14 - bob + Math.sin(a) * 14);
    ctx.lineTo(x + Math.cos(a) * 52, y - 14 - bob + Math.sin(a) * 52);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(x, y - 14 - bob, 46, a - 0.5, a); ctx.stroke();
  }
  if (name) label(ctx, name, x, y - 66 - bob, 14, '#fff7e0');
}

function drawCart(ctx, cart, driver, time) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  ctx.rotate(cart.angle);
  ctx.fillStyle = 'rgba(30,50,30,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 10, 58, 30, 0, 0, TAU); ctx.fill();
  // wheels
  for (const [wx, wy] of [[-34, -26], [34, -26], [-34, 26], [34, 26]]) {
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(wx, wy, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(wx, wy, 5, 0, TAU); ctx.fill();
  }
  // body: teal buggy with ember-orange trim and a canvas canopy
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, '#1d7874'); body.addColorStop(1, '#2a9d8f');
  ctx.fillStyle = body;
  roundRect(ctx, -54, -27, 108, 54, 16); ctx.fill();
  ctx.strokeStyle = '#14524e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f4a261';
  roundRect(ctx, 30, -20, 22, 40, 8); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(54, -14, 6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(54, 14, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e76f51';
  roundRect(ctx, -56, -18, 12, 36, 5); ctx.fill();
  // cargo bed with crates and a glowing ember lantern
  ctx.fillStyle = '#8a6d45'; roundRect(ctx, -48, -20, 26, 40, 5); ctx.fill();
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(-35, 0, 7 + Math.sin(time * 5) * 1.2, 0, TAU); ctx.fill();
  // canopy + driver
  ctx.fillStyle = '#f2e4c4';
  roundRect(ctx, -18, -24, 44, 48, 12); ctx.fill();
  ctx.strokeStyle = '#c9b48a'; ctx.stroke();
  if (driver) {
    ctx.fillStyle = '#2a6f97';
    ctx.beginPath(); ctx.arc(2, 0, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(6, 0, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d4e6b';
    ctx.beginPath(); ctx.arc(3, 0, 11, Math.PI * 0.6, Math.PI * 1.7); ctx.fill();
  }
  ctx.restore();
  if (!driver) label(ctx, 'Ember Cart — press E to drive', cart.x, cart.y - 58, 15, '#ffe9a3');
}

function drawSlime(ctx, s, time) {
  if (s.dead) return;
  const squash = 1 + Math.sin(s.hop) * 0.18;
  ctx.fillStyle = 'rgba(30,50,30,0.25)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 20, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = s.hurt > 0 ? '#ffb3a0' : '#f4845f';
  ctx.beginPath(); ctx.ellipse(s.x, s.y - 6, 22 * squash, 19 / squash, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,180,0.8)';
  ctx.beginPath(); ctx.ellipse(s.x - 7, s.y - 16, 8, 5, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#40251a';
  ctx.beginPath(); ctx.arc(s.x - 7, s.y - 8, 3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(s.x + 7, s.y - 8, 3, 0, TAU); ctx.fill();
  if (s.hp < 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(s.x - 18, s.y - 38, 36, 6);
    ctx.fillStyle = '#ef476f'; ctx.fillRect(s.x - 17, s.y - 37, 34 * (s.hp / 3), 4);
  }
}

// ---- world frame -----------------------------------------------------------

export function drawWorld(ctx, state, view) {
  const { cam, world, player, time } = state;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, cam, view);
  drawRoads(ctx);
  // route to objective: dashed golden line over the road network direction
  if (state.routeTo) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 16]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(state.routeTo.x, state.routeTo.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 26 + Math.sin(time * 4) * 7;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(state.routeTo.x, state.routeTo.y, pulse, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(state.routeTo.x, state.routeTo.y - 64 - Math.sin(time * 4) * 8);
    ctx.lineTo(state.routeTo.x - 13, state.routeTo.y - 92 - Math.sin(time * 4) * 8);
    ctx.lineTo(state.routeTo.x + 13, state.routeTo.y - 92 - Math.sin(time * 4) * 8);
    ctx.closePath(); ctx.fill();
  }
  for (const f of world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + view.w + 20 || f.y < cam.y - 20 || f.y > cam.y + view.h + 20) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,90,46,0.55)'; ctx.lineWidth = 2;
  for (const t of world.tufts) {
    if (t.x < cam.x - 20 || t.x > cam.x + view.w + 20 || t.y < cam.y - 20 || t.y > cam.y + view.h + 20) continue;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + t.lean, t.y - t.s);
    ctx.moveTo(t.x + 4, t.y); ctx.lineTo(t.x + 4 - t.lean, t.y - t.s * 0.8);
    ctx.stroke();
  }
  // y-sorted drawables so overlap reads as depth
  const drawables = [];
  for (const t of world.trees) if (t.x > cam.x - 90 && t.x < cam.x + view.w + 90 && t.y > cam.y - 140 && t.y < cam.y + view.h + 90) drawables.push([t.y, () => drawTree(ctx, t, time)]);
  for (const r of world.rocks) drawables.push([r.y, () => {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, r.rot, 0, TAU); ctx.fill();
    ctx.fillStyle = '#aebacd';
    ctx.beginPath(); ctx.ellipse(r.x - r.r * 0.25, r.y - r.r * 0.3, r.r * 0.5, r.r * 0.32, r.rot, 0, TAU); ctx.fill();
  }]);
  for (const h of world.houses) drawables.push([h.y + 44, () => drawHouse(ctx, h)]);
  for (const s of world.stalls) drawables.push([s.y + 34, () => drawStall(ctx, s)]);
  for (const l of LANDMARKS) drawables.push([l.y + 60, () => drawLandmark(ctx, l, state, time)]);
  for (const sh of world.shards) if (!sh.taken) drawables.push([sh.y, () => {
    const bobY = Math.sin(time * 3 + sh.id) * 6;
    const glow = ctx.createRadialGradient(sh.x, sh.y + bobY, 2, sh.x, sh.y + bobY, 46);
    glow.addColorStop(0, 'rgba(255,170,60,0.85)'); glow.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sh.x, sh.y + bobY, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.save(); ctx.translate(sh.x, sh.y + bobY); ctx.rotate(time * 1.6 + sh.id);
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(10, 0); ctx.lineTo(0, 18); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, 'ember shard', sh.x, sh.y - 34 + bobY, 13, '#ffe9a3');
  }]);
  for (const n of world.npcs) drawables.push([n.y, () => drawPerson(ctx, n.x, n.y, {
    cloak: n.c, hood: n.c, phase: n.phase, moving: n.moving, facing: n.facing || 1, name: n.name,
  })]);
  for (const s of world.slimes) drawables.push([s.y, () => drawSlime(ctx, s, time)]);
  drawables.push([world.cart.y + 20, () => drawCart(ctx, world.cart, state.driving, time)]);
  if (!state.driving) drawables.push([player.y, () => drawPerson(ctx, player.x, player.y, {
    cloak: '#2a6f97', hood: '#1d4e6b', phase: player.phase, moving: player.moving,
    facing: player.facing, name: 'Wren (you)', sword: player.swing, aim: player.aim,
  })]);
  for (const d of state.drops) drawables.push([d.y, () => {
    ctx.fillStyle = d.kind === 'coin' ? '#ffd60a' : '#ef476f';
    ctx.beginPath(); ctx.arc(d.x, d.y + Math.sin(time * 4 + d.x) * 3, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,10,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  }]);
  drawables.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());
  // dust kicked up by boots and cart wheels, sparkles from pickups
  for (const pt of state.particles || []) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * 0.55;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // birds drifting over the valley
  ctx.strokeStyle = 'rgba(38,50,56,0.7)'; ctx.lineWidth = 2.5;
  for (const b of state.birds) {
    const flap = Math.sin(time * 9 + b.phase) * 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y + flap); ctx.quadraticCurveTo(b.x, b.y - 5, b.x + 13, b.y + flap);
    ctx.stroke();
  }
  ctx.restore();
  drawSky(ctx, state, view);
}

function drawSky(ctx, state, view) {
  // Day/night tint + lantern glow around the player after dark, rain streaks.
  const t = state.dayT; // 0 dawn, 0.5 noon, 1 midnight-ish cycle
  const darkness = clamp(Math.sin((t - 0.72) * TAU) * 0.5 + 0.18, 0, 0.52);
  if (darkness > 0.02) {
    ctx.fillStyle = `rgba(16,24,54,${darkness})`;
    ctx.fillRect(0, 0, view.w, view.h);
    const px = state.player.x - state.cam.x, py = state.player.y - state.cam.y;
    const glow = ctx.createRadialGradient(px, py, 30, px, py, 300);
    glow.addColorStop(0, `rgba(255,190,90,${darkness * 0.55})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (state.weather === 'rain') {
    ctx.fillStyle = 'rgba(70,90,120,0.16)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.strokeStyle = 'rgba(200,225,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const drop of state.rain) {
      const x = (drop.x + state.time * 260) % view.w, y = (drop.y + state.time * 620) % view.h;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
}

// ---- HUD -------------------------------------------------------------------

function bar(ctx, x, y, w, frac, color, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, 17, 8); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) { roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), 13, 6); ctx.fill(); }
  ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff7e0';
  ctx.fillText(text, x + 9, y + 13);
}

export function drawHud(ctx, state, view) {
  const { player } = state;
  panel(ctx, 16, 16, 252, 104);
  ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166';
  ctx.fillText('Wren of Embervale', 30, 42);
  bar(ctx, 30, 52, 224, player.hp / player.maxHp, '#ef476f', `Health ${Math.ceil(player.hp)}/${player.maxHp}`);
  bar(ctx, 30, 76, 224, player.stamina / 100, '#7bc950', state.driving ? 'Driving the Ember Cart' : 'Stamina (Shift to sprint)');
  ctx.font = '700 16px Georgia, serif'; ctx.fillStyle = '#ffe9a3';
  ctx.fillText(`Coins ${state.coins}    Shards ${state.shards}/5`, 30, 114);

  // quest tracker
  const quest = state.quest;
  panel(ctx, 16, 132, 340, quest ? 92 : 62);
  ctx.fillStyle = '#ffd166'; ctx.font = '700 15px Georgia, serif';
  ctx.fillText(quest ? `QUEST ${state.questIndex + 1}/6 — ${quest.title}` : 'QUEST COMPLETE', 30, 156);
  ctx.fillStyle = '#fff7e0'; ctx.font = '15px Georgia, serif';
  wrapText(ctx, quest ? quest.goal : 'The ember burns bright. Free roam the valley!', 30, 178, 314, 19);
  if (state.routeTo) {
    const dist = Math.round(Math.hypot(state.routeTo.x - player.x, state.routeTo.y - player.y) / 10);
    ctx.fillStyle = '#ffe9a3'; ctx.font = '700 14px Georgia, serif';
    ctx.fillText(`Route: ${dist} m — follow the golden dashes`, 30, 216);
  }

  // clock + weather
  panel(ctx, view.w - 196, 16, 180, 62);
  const hours = Math.floor(state.dayT * 24), mins = Math.floor((state.dayT * 24 - hours) * 60);
  ctx.fillStyle = '#fff7e0'; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}  ${state.weather === 'rain' ? 'Rain' : 'Clear'}`, view.w - 180, 42);
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = '#ffe9a3';
  ctx.fillText(state.driving
    ? `Cart speed ${Math.abs(Math.round(state.world.cart.speed / 9))} km/h · E exit`
    : 'WASD move · E talk / drive', view.w - 180, 64);

  drawMinimap(ctx, state, view);

  if (state.toast && state.time < state.toast.until) {
    panel(ctx, view.w / 2 - 300, 22, 600, 48, 0.85);
    label(ctx, state.toast.text, view.w / 2, 52, 19, '#ffe9a3');
  }
  if (state.dialogue) {
    panel(ctx, view.w / 2 - 380, view.h - 128, 760, 104, 0.88);
    ctx.fillStyle = '#ffd166'; ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(state.dialogue.name, view.w / 2 - 356, view.h - 96);
    ctx.fillStyle = '#fff7e0'; ctx.font = '17px Georgia, serif';
    wrapText(ctx, state.dialogue.text, view.w / 2 - 356, view.h - 70, 712, 22);
    ctx.fillStyle = '#ffe9a3'; ctx.font = '13px Georgia, serif';
    ctx.fillText('Press E or click to continue', view.w / 2 - 356, view.h - 34);
  } else if (state.prompt) {
    panel(ctx, view.w / 2 - 230, view.h - 76, 460, 46, 0.82);
    label(ctx, state.prompt, view.w / 2, view.h - 47, 17, '#fff7e0');
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineH;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawMapBase(ctx, x, y, w, h, state, detailed) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.fillStyle = '#79a85b'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#5d8a52'; ctx.fillRect(x, y, w, 1250 * sy);
  ctx.fillStyle = '#d9b878'; ctx.fillRect(x + 2350 * sx, y + 2300 * sy, w - 2350 * sx, h - 2300 * sy);
  ctx.fillStyle = '#3a86c4';
  ctx.beginPath(); ctx.ellipse(x + LAKE.x * sx, y + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#dec491'; ctx.lineWidth = detailed ? 5 : 3; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => (i ? ctx.lineTo(x + rx * sx, y + ry * sy) : ctx.moveTo(x + rx * sx, y + ry * sy)));
    ctx.stroke();
  }
  if (state.routeTo) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = detailed ? 4 : 2.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(x + state.player.x * sx, y + state.player.y * sy);
    ctx.lineTo(x + state.routeTo.x * sx, y + state.routeTo.y * sy);
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(x + l.x * sx, y + l.y * sy, detailed ? 6 : 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 1.5; ctx.stroke();
    if (detailed) label(ctx, l.name, x + l.x * sx, y + l.y * sy - 13, 15);
  }
  // cart + player markers
  const cart = state.world.cart;
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(x + cart.x * sx - 5, y + cart.y * sy - 4, 10, 8);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(x + state.player.x * sx, y + state.player.y * sy, detailed ? 8 : 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  if (state.routeTo) {
    ctx.fillStyle = '#ffd166';
    const tx = x + state.routeTo.x * sx, ty = y + state.routeTo.y * sy;
    ctx.beginPath(); ctx.moveTo(tx, ty - 14); ctx.lineTo(tx - 8, ty - 26); ctx.lineTo(tx + 8, ty - 26); ctx.closePath(); ctx.fill();
  }
}

function drawMinimap(ctx, state, view) {
  const w = 264, h = 198, x = view.w - w - 16, y = view.h - h - 16;
  panel(ctx, x - 8, y - 30, w + 16, h + 40, 0.8);
  ctx.fillStyle = '#ffd166'; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('EMBERVALE MAP — M for big map', x, y - 10);
  ctx.save();
  roundRect(ctx, x, y, w, h, 8); ctx.clip();
  drawMapBase(ctx, x, y, w, h, state, false);
  ctx.restore();
}

export function drawBigMap(ctx, state, view) {
  ctx.fillStyle = 'rgba(14,22,18,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const h = Math.min(view.h - 150, 600), w = h * (WORLD.w / WORLD.h);
  const x = (view.w - w) / 2, y = (view.h - h) / 2 + 14;
  panel(ctx, x - 16, y - 58, w + 32, h + 84, 0.92);
  label(ctx, 'The Lantern Road — map of Embervale', view.w / 2, y - 26, 26, '#ffd166');
  ctx.save();
  roundRect(ctx, x, y, w, h, 10); ctx.clip();
  drawMapBase(ctx, x, y, w, h, state, true);
  ctx.restore();
  label(ctx, 'Red dot: you · Teal cart · Gold route to your quest · Click map to pin a waypoint · M to close', view.w / 2, y + h + 34, 16);
  // compass rose in the map's top-right corner
  const cx = x + w - 44, cy = y + 48;
  ctx.fillStyle = 'rgba(24,32,26,0.75)';
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.moveTo(cx, cy - 24); ctx.lineTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.moveTo(cx, cy + 24); ctx.lineTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.closePath(); ctx.fill();
  label(ctx, 'N', cx, cy - 36, 16, '#ffd166');
  state.bigMapRect = { x, y, w, h };
}

// ---- screens ---------------------------------------------------------------

export function drawStart(ctx, state, view, time) {
  drawWorld(ctx, state, view);
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(18,30,24,0.25)');
  grad.addColorStop(0.55, 'rgba(18,30,24,0.55)');
  grad.addColorStop(1, 'rgba(18,30,24,0.82)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  label(ctx, 'EMBERVALE', view.w / 2, 128, 84, '#ffd166');
  label(ctx, 'The Lantern Road — an open world to cross on foot or by ember cart', view.w / 2, 170, 22, '#fff7e0');
  panel(ctx, view.w / 2 - 430, 205, 860, 238, 0.85);
  ctx.fillStyle = '#fff7e0'; ctx.font = '18px Georgia, serif'; ctx.textAlign = 'left';
  const lines = [
    'You are Wren, lantern-keeper of Embervale Village. The valley ember is dimming.',
    'Follow a six-step quest across a large living valley: gather ember shards, temper',
    'them at the Old Mill, drive the ember cart to Dustmarket for lantern oil, light',
    'the Sunspire Lighthouse, and relight the Ember Shrine.',
    '',
    'WASD / arrows — walk        Shift — sprint        Mouse — aim, click to swing sword',
    'E — talk, gather, enter / exit the ember cart        M — big map (click to pin a route)',
    'Explore freely: 8 named landmarks, day and night, rain, villagers and ember slimes.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2 - 402, 242 + i * 26));
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  roundRect(ctx, view.w / 2 - 190, view.h - 150, 380, 62, 16); ctx.fill();
  label(ctx, 'Click or press Enter to begin', view.w / 2, view.h - 111, 23, '#263238');
}

export function drawWin(ctx, state, view, time) {
  drawWorld(ctx, state, view);
  ctx.fillStyle = 'rgba(18,26,20,0.28)';
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 400, view.h / 2 - 128, 800, 330, 0.9);
  label(ctx, 'THE EMBER BURNS BRIGHT', view.w / 2, view.h / 2 - 56, 44, '#ffd166');
  ctx.fillStyle = '#fff7e0'; ctx.font = '19px Georgia, serif'; ctx.textAlign = 'center';
  const mins = Math.floor(state.playTime / 60), secs = Math.floor(state.playTime % 60);
  const lines = [
    'Sunspire Lighthouse shines, Dustmarket cheers, and the Ember Shrine',
    'glows over the whole valley once more. Quest chain complete!',
    '',
    `Time: ${mins}m ${String(secs).padStart(2, '0')}s    Coins: ${state.coins}    Slimes bested: ${state.kills}`,
    `Landmarks visited: ${state.visited.size} of ${LANDMARKS.length}`,
    '',
    'Press Enter to keep free-roaming Embervale, or R to play again.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h / 2 + 2 + i * 30));
}
