// Astral Drift — everything the eye sees.
// One canvas, one camera, no images: every planet, ship and rock is drawn
// from code. The renderer only reads game state; it never changes it.

import { planetPosition } from './system.js';

export function createCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

function worldToScreen(camera, canvas, x, y) {
  return {
    x: canvas.width / 2 + (x - camera.x) * camera.zoom,
    y: canvas.height / 2 + (y - camera.y) * camera.zoom,
  };
}

export function drawWorld(ctx, canvas, camera, game, timeSec) {
  const { system, ship, particles, bolts, pickups } = game;
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);

  // Parallax starfield: three depths, drifting slowly with the camera.
  for (const s of system.stars) {
    const px = w / 2 + (s.x - camera.x * s.depth) * camera.zoom;
    const py = h / 2 + (s.y - camera.y * s.depth) * camera.zoom;
    if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(timeSec * 1.4 + s.twinkle);
    ctx.globalAlpha = tw * (0.35 + s.depth * 0.5);
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(px, py, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Nebula clouds, far behind everything.
  for (const n of system.nebulae) {
    const p = worldToScreen(camera, canvas, n.x, n.y);
    const r = n.radius * camera.zoom * n.depth * 4;
    if (p.x < -r || p.x > w + r || p.y < -r || p.y > h + r) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, n.color + '0.26)');
    g.addColorStop(1, n.color + '0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  const inView = (x, y, r) => {
    const p = worldToScreen(camera, canvas, x, y);
    return p.x > -r - 80 && p.x < w + r + 80 && p.y > -r - 80 && p.y < h + r + 80;
  };

  // The star: layered glow, hot core, corona flicker.
  drawStar(ctx, canvas, camera, system.star, timeSec, inView);

  // Planets, with atmosphere glow and ring for Sable.
  for (const planet of system.planets) {
    const pos = planetPosition(planet, timeSec);
    if (!inView(pos.x, pos.y, planet.radius * 3)) continue;
    drawPlanet(ctx, canvas, camera, planet, pos, timeSec);
  }

  // Stations: rotating ring + docking arms + beacon.
  for (const st of system.stations) drawStation(ctx, canvas, camera, st, timeSec, inView);

  // Wreck anomalies: broken hull + blinking distress light.
  for (const an of system.anomalies) {
    if (an.recovered) continue;
    if (!inView(an.x, an.y, 120)) continue;
    drawWreck(ctx, canvas, camera, an, timeSec);
  }

  // Asteroids.
  for (const a of system.asteroids) {
    if (!inView(a.x, a.y, a.radius + 10)) continue;
    drawRock(ctx, canvas, camera, a);
  }

  // Ore pickups.
  for (const pk of pickups) {
    const p = worldToScreen(camera, canvas, pk.x, pk.y);
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * 6 + pk.seed);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd479';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Laser bolts.
  for (const b of bolts) {
    const p1 = worldToScreen(camera, canvas, b.x, b.y);
    const p2 = worldToScreen(camera, canvas, b.x - b.vx * 0.03, b.y - b.vy * 0.03);
    ctx.strokeStyle = '#7df0ff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Particles: exhaust, sparks, explosions, scan rings.
  drawParticles(ctx, canvas, camera, particles);

  // The ship, always drawn last so it sits on top of the world.
  if (!ship.dead) drawShip(ctx, canvas, camera, ship, timeSec);

  // Scan / salvage progress ring around the current target.
  if (game.scanTarget) {
    const t = game.scanTarget;
    const p = worldToScreen(camera, canvas, t.x, t.y);
    const frac = t.progress;
    ctx.strokeStyle = '#8ff0b6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, t.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#cfe8ff'; ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'center';
    ctx.fillText(t.label, p.x, p.y - t.radius - 26);
  }
}

function drawStar(ctx, canvas, camera, star, timeSec, inView) {
  if (!inView(star.x, star.y, 700)) return;
  const p = worldToScreen(camera, canvas, star.x, star.y);
  const r = star.radius * camera.zoom;
  const flicker = 1 + 0.03 * Math.sin(timeSec * 2.3);
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255,220,120,0.55)');
  glow.addColorStop(0.35, 'rgba(255,150,60,0.18)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(p.x - r * 0.15, p.y - r * 0.15, 0, p.x, p.y, r * flicker);
  core.addColorStop(0, '#fff7d0');
  core.addColorStop(0.55, '#ffcf5e');
  core.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * flicker, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText('VELL PRIME', p.x, p.y + r + 20);
}

function drawPlanet(ctx, canvas, camera, planet, pos, timeSec) {
  const p = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = planet.radius * camera.zoom;
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.35);
  halo.addColorStop(0, planet.color + '44');
  halo.addColorStop(1, planet.color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.35, 0, Math.PI * 2); ctx.fill();
  // Body: shaded sphere with a terminator.
  const body = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, planet.color);
  body.addColorStop(0.75, planet.dark);
  body.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  // Surface bands, slowly drifting.
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = planet.dark; ctx.lineWidth = r * 0.12;
  for (let i = -1; i <= 1; i++) {
    const y = p.y + i * r * 0.45 + Math.sin(timeSec * 0.1 + planet.id) * 2;
    ctx.beginPath(); ctx.moveTo(p.x - r, y); ctx.lineTo(p.x + r, y + r * 0.15); ctx.stroke();
  }
  ctx.restore();
  // Ring for the giant.
  if (planet.ring) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(-0.35); ctx.scale(1, 0.28);
    ctx.strokeStyle = 'rgba(220,190,255,0.75)'; ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,190,255,0.35)'; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.05, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Charted marker + label.
  ctx.fillStyle = planet.charted ? '#8ff0b6' : '#dfe8ff';
  ctx.font = 'bold 13px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText(planet.charted ? `✓ ${planet.name}` : planet.name, p.x, p.y + r + 18);
  ctx.fillStyle = '#9fb4d8'; ctx.font = '11px Consolas, monospace';
  ctx.fillText(planet.kind, p.x, p.y + r + 34);
}

function drawStation(ctx, canvas, camera, st, timeSec, inView) {
  if (!inView(st.x, st.y, 200)) return;
  const p = worldToScreen(camera, canvas, st.x, st.y);
  const r = st.radius * camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(timeSec * 0.25);
  ctx.strokeStyle = '#9fd8c8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#8ff0b6';
  ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(timeSec * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd479';
  ctx.beginPath(); ctx.arc(p.x + r + 10, p.y - r - 6, 3, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dfe8ff'; ctx.font = 'bold 13px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText(st.name, p.x, p.y + r + 18);
  ctx.fillStyle = '#9fb4d8'; ctx.font = '11px Consolas, monospace';
  ctx.fillText(st.home ? 'HOME — dock to finish' : 'Refuel · Repair · Trade', p.x, p.y + r + 34);
}

function drawWreck(ctx, canvas, camera, an, timeSec) {
  const p = worldToScreen(camera, canvas, an.x, an.y);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(0.6);
  ctx.strokeStyle = '#c8a06a'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -6); ctx.lineTo(18, -10); ctx.lineTo(26, 0); ctx.lineTo(14, 10); ctx.lineTo(-18, 8); ctx.closePath();
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-26, -16); ctx.stroke();
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(timeSec * 4 + an.id * 2);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ff8080';
  ctx.beginPath(); ctx.arc(p.x + 14, p.y - 12, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd479'; ctx.font = 'bold 12px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText(`⚠ ${an.name} — RELIC`, p.x, p.y - 34);
}

function drawRock(ctx, canvas, camera, a) {
  const p = worldToScreen(camera, canvas, a.x, a.y);
  const r = a.radius * camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(a.rot);
  ctx.fillStyle = `rgba(${Math.floor(120 * a.shade)},${Math.floor(105 * a.shade)},${Math.floor(95 * a.shade)},1)`;
  ctx.strokeStyle = 'rgba(200,180,150,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const rr = r * (0.75 + 0.25 * Math.sin(i * 2.7 + a.rot * 3));
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, canvas, camera, ship, timeSec) {
  const p = worldToScreen(camera, canvas, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const fl = 16 + 8 * Math.sin(timeSec * 40);
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + fl);
    grad.addColorStop(0, 'rgba(255,220,120,0.95)');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(0, 10 + fl); ctx.lineTo(5, 10); ctx.closePath(); ctx.fill();
  }
  // Hull: a swept dart with cyan trim, readable at a glance.
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#37c8e0'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(10, 10); ctx.lineTo(4, 6); ctx.lineTo(0, 9); ctx.lineTo(-4, 6); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#37c8e0';
  ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Soft glow so the ship never gets lost against the starfield.
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 30);
  glow.addColorStop(0, 'rgba(120,220,255,0.18)');
  glow.addColorStop(1, 'rgba(120,220,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
}

function drawParticles(ctx, canvas, camera, particles) {
  for (const pt of particles) {
    const p = worldToScreen(camera, canvas, pt.x, pt.y);
    if (pt.kind === 'ring') {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.strokeStyle = pt.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, pt.size * (1 - pt.life / pt.max) + 6, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---- Minimap: the whole system in 180 px, ship as a bright triangle. ----
export function drawMinimap(mapCanvas, system, ship, timeSec) {
  const ctx = mapCanvas.getContext('2d');
  const S = mapCanvas.width;
  const half = 3200;
  const toMap = (x, y) => ({ x: S / 2 + (x / half) * (S / 2 - 6), y: S / 2 + (y / half) * (S / 2 - 6) });
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(4,8,18,0.9)'; ctx.fillRect(0, 0, S, S);
  const sp = toMap(0, 0);
  ctx.fillStyle = '#ffcf5e'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2); ctx.fill();
  for (const planet of system.planets) {
    const pos = planetPosition(planet, timeSec);
    const mp = toMap(pos.x, pos.y);
    ctx.fillStyle = planet.charted ? '#8ff0b6' : planet.color;
    ctx.beginPath(); ctx.arc(mp.x, mp.y, planet.charted ? 2.5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const st of system.stations) {
    const mp = toMap(st.x, st.y);
    ctx.strokeStyle = '#9fd8c8'; ctx.lineWidth = 1.5;
    ctx.strokeRect(mp.x - 3, mp.y - 3, 6, 6);
  }
  for (const an of system.anomalies) {
    if (an.recovered) continue;
    const mp = toMap(an.x, an.y);
    ctx.fillStyle = '#ffd479';
    ctx.fillRect(mp.x - 2, mp.y - 2, 4, 4);
  }
  const mp = toMap(ship.x, ship.y);
  ctx.save();
  ctx.translate(mp.x, mp.y); ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Viewport frame.
  ctx.strokeStyle = 'rgba(140,170,220,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, S - 1, S - 1);
}
