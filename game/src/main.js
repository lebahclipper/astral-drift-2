// Astral Drift — bootstrap, HUD wiring and screenshot scenes.
// The canvas fills the window; the DOM carries the HUD, the log, the menus.
// ?shot=start|play|discover|win&seed=N stages a real game state for
// screenshots. ?selftest=1 drives the game by script and reports the result
// into #selftest, so a headless run can prove the loop works.

import { createGame, startGame, updateGame } from './engine.js';
import { createInput } from './controls.js';
import { drawWorld, drawMinimap } from './render.js';
import { objectives } from './log.js';
import { planetPosition } from './system.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 1);

const game = createGame(SEED);
const input = createInput(canvas);

const el = (id) => document.getElementById(id);
const hud = {
  root: el('hud'), fuelFill: el('fuelFill'), fuelText: el('fuelText'),
  hullFill: el('hullFill'), hullText: el('hullText'),
  credits: el('creditsText'), ore: el('oreText'), relic: el('relicText'),
  chart: el('chartText'), objective: el('objective'), logList: el('logList'),
  hint: el('hint'), toast: el('toast'), dock: el('dockPanel'), dockTitle: el('dockTitle'),
  menu: el('menu'), end: el('endScreen'), endTitle: el('endTitle'),
  endKicker: el('endKicker'), endStory: el('endStory'), endStats: el('endStats'),
  paused: el('paused'),
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

let lastLogCount = -1;
function syncHud() {
  const ship = game.ship;
  hud.fuelFill.style.width = `${ship.fuel}%`;
  hud.fuelText.textContent = String(Math.round(ship.fuel));
  hud.hullFill.style.width = `${ship.hull}%`;
  hud.hullFill.classList.toggle('low', ship.hull < 30);
  hud.hullText.textContent = String(Math.round(ship.hull));
  hud.credits.textContent = String(Math.round(ship.credits));
  hud.ore.textContent = String(ship.ore);
  hud.relic.textContent = `${ship.relics} / 3`;
  const charted = game.system.planets.filter((p) => p.charted).length;
  hud.chart.textContent = `${charted} / 6`;
  hud.objective.textContent = '◆ ' + objectives(game.system, ship).next;

  if (game.log.entries.length !== lastLogCount) {
    lastLogCount = game.log.entries.length;
    hud.logList.innerHTML = game.log.entries.slice(-8).map(
      (e) => `<li class="${e.kind}"><span class="t">${e.t}</span>${escapeHtml(e.text)}</li>`,
    ).join('');
  }
  hud.toast.textContent = game.toast || '';
  hud.toast.classList.toggle('hidden', !game.toast);

  // Context hint: what can I do right here, right now?
  let hint = '';
  if (game.state === 'playing' && !game.paused) {
    if (ship.docked) {
      hud.dockTitle.textContent = ship.docked.name.toUpperCase();
      hud.dock.classList.remove('hidden');
      hint = '';
    } else {
      hud.dock.classList.add('hidden');
      const near = nearestInteractable();
      if (near) hint = near;
      else if (ship.fuel < 20) hint = '⚠ Low fuel — head for a station (□ on the map) or scoop near the star';
      else hint = 'W/S thrust · A/D steer · Click to mine · E to scan';
    }
  } else {
    hud.dock.classList.add('hidden');
  }
  hud.hint.textContent = hint;
}

function nearestInteractable() {
  const ship = game.ship;
  for (const planet of game.system.planets) {
    if (planet.charted) continue;
    const pos = planetPosition(planet, game.timeSec);
    const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
    if (d < 230 + planet.radius) return `Hold E to scan ${planet.name} — ${planet.kind}`;
  }
  for (const an of game.system.anomalies) {
    if (an.recovered) continue;
    const d = Math.hypot(ship.x - an.x, ship.y - an.y);
    if (d < 170) return `Hold E to salvage the wreck of ${an.name}`;
  }
  for (const st of game.system.stations) {
    const d = Math.hypot(ship.x - st.x, ship.y - st.y);
    if (d < 150) return `Slow down to dock at ${st.name}`;
  }
  return '';
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showEnd() {
  hud.menu.classList.add('hidden');
  hud.root.classList.add('hidden');
  hud.end.classList.remove('hidden');
  const won = game.state === 'won';
  hud.endKicker.textContent = won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST';
  hud.endTitle.textContent = won ? 'HOME AGAIN' : 'LOST IN THE DARK';
  hud.endStory.textContent = game.endReason;
  hud.endStats.innerHTML = game.endStats.map(
    (s) => `<div class="stat"><b>${s.value}</b><span>${s.label}</span></div>`,
  ).join('');
}

el('launchBtn').addEventListener('click', () => {
  hud.menu.classList.add('hidden');
  hud.root.classList.remove('hidden');
  startGame(game);
});
el('againBtn').addEventListener('click', () => location.reload());

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' && game.state === 'playing') {
    game.paused = !game.paused;
    hud.paused.classList.toggle('hidden', !game.paused);
  }
  if (e.code === 'KeyR' && (game.state === 'won' || game.state === 'lost')) location.reload();
  if (e.code === 'Enter' && game.state === 'menu') el('launchBtn').click();
});

// ---- Screenshot scenes: real game states, staged deterministically. ----
function stageScene(scene) {
  const ship = game.ship;
  if (scene === 'start') {
    // Menu over a slow drift through the system.
    game.camera.x = -800; game.camera.y = 400;
    return;
  }
  hud.menu.classList.add('hidden');
  hud.root.classList.remove('hidden');
  startGame(game);
  if (scene === 'play') {
    // Mid-expedition: two planets charted, ore aboard, log alive, ship
    // cruising past Keth with the belt ahead.
    const keth = game.system.planets[1];
    const pos = planetPosition(keth, 0);
    ship.x = pos.x - 260; ship.y = pos.y + 140;
    ship.vx = 25; ship.vy = -8;
    ship.angle = -0.6;
    ship.ore = 14;
    ship.credits = 236;
    game.system.planets[0].charted = true;
    game.system.planets[2].charted = true;
    game.log.entries.push(
      { t: '02:14', text: 'Vell charted — Ocean World, endless teal seas under thin cloud. +40 cr survey data.', kind: 'good' },
      { t: '03:41', text: 'Iona charted — Jungle World, a green canopy that breathes at night. +40 cr survey data.', kind: 'good' },
      { t: '04:05', text: 'Asteroid cracked — 5 ore adrift. Fly through it to collect.', kind: '' },
      { t: '04:52', text: 'Keth ahead — a desert world. Old riverbeds below the dunes.', kind: '' },
    );
  }
  if (scene === 'discover') {
    // Salvaging a wreck: scan ring mid-progress, log full of finds.
    const wreck = game.system.anomalies[0];
    ship.x = wreck.x + 120; ship.y = wreck.y + 60;
    ship.vx = 0; ship.vy = 0;
    ship.credits = 412;
    ship.ore = 9;
    game.system.planets[0].charted = true;
    game.system.planets[2].charted = true;
    game.system.planets[4].charted = true;
    wreck.salvageProgress = 0.55;
    game.scanTarget = { x: wreck.x, y: wreck.y, radius: wreck.radius, progress: 0.55, label: `SALVAGING ${wreck.name.toUpperCase()}` };
    game.log.entries.push(
      { t: '06:12', text: 'Vell charted — Ocean World, endless teal seas under thin cloud. +40 cr survey data.', kind: 'good' },
      { t: '08:03', text: 'Iona charted — Jungle World, a green canopy that breathes at night. +40 cr survey data.', kind: 'good' },
      { t: '09:47', text: 'Sable charted — Ringed Giant, violet storms circling a banded giant. +40 cr survey data.', kind: 'good' },
      { t: '11:20', text: 'Distress beacon — the wreck of SS Meridian. Something is still aboard.', kind: 'warn' },
    );
  }
  if (scene === 'win') {
    game.state = 'won';
    game.endReason = 'All six worlds charted, all three relics home. The Vell system is yours.';
    game.endStats = [
      { value: '18:42', label: 'TIME' },
      { value: '864', label: 'CREDITS' },
      { value: '11', label: 'ORE' },
      { value: '1241', label: 'SCORE' },
    ];
    game.system.planets.forEach((p) => { p.charted = true; });
    game.system.anomalies.forEach((a) => { a.recovered = true; });
    ship.credits = 864; ship.ore = 11; ship.relics = 3;
    ship.x = 620; ship.y = -420;
    showEnd();
  }
}

// ---- Self-test: scripted play, result into #selftest for headless runs. ----
function runSelfTest() {
  const out = { steps: [], pass: true };
  const fail = (step, why) => { out.steps.push(`${step}: FAIL (${why})`); out.pass = false; };
  const ok = (step) => out.steps.push(`${step}: ok`);
  try {
    startGame(game);
    hud.menu.classList.add('hidden');
    hud.root.classList.remove('hidden');
    const fake = { thrust: 1, turn: 0, brake: false, interact: false, fire: false, firePressed: false, mouseWorldX: 0, mouseWorldY: 0, updateAim() {}, consumeFirePressed: () => false, isDown: () => false };
    // 1. Thrust burns fuel and moves the ship.
    const f0 = game.ship.fuel, x0 = game.ship.x;
    for (let i = 0; i < 120; i++) updateGame(game, fake, 1 / 60);
    if (game.ship.fuel < f0) ok('thrust burns fuel'); else fail('thrust burns fuel', `fuel ${f0} -> ${game.ship.fuel}`);
    if (Math.abs(game.ship.x - x0) > 5 || Math.abs(game.ship.y - -560) > 5) ok('ship moves'); else fail('ship moves', 'no displacement');
    // 2. Teleport next to a planet and scan it.
    const planet = game.system.planets[0];
    const pos = planetPosition(planet, game.timeSec);
    game.ship.x = pos.x + planet.radius + 60; game.ship.y = pos.y;
    game.ship.vx = 0; game.ship.vy = 0;
    fake.interact = true;
    for (let i = 0; i < 120; i++) updateGame(game, fake, 1 / 60);
    if (planet.charted) ok('planet scan charts world'); else fail('planet scan', `progress ${planet.scanProgress}`);
    if (game.ship.credits > 120) ok('scan pays credits'); else fail('scan pays', `credits ${game.ship.credits}`);
    fake.interact = false;
    // 3. Fire the laser at an asteroid and break it.
    const rock = game.system.asteroids[0];
    game.ship.x = rock.x - 200; game.ship.y = rock.y;
    game.ship.vx = 0; game.ship.vy = 0;
    fake.mouseWorldX = rock.x; fake.mouseWorldY = rock.y;
    const rocksBefore = game.system.asteroids.length;
    for (let s = 0; s < 12; s++) {
      fake.firePressed = true;
      fake.consumeFirePressed = () => { const p = fake.firePressed; fake.firePressed = false; return p; };
      updateGame(game, fake, 1 / 60);
      for (let i = 0; i < 30; i++) updateGame(game, fake, 1 / 60);
      if (game.system.asteroids.length < rocksBefore) break;
    }
    if (game.system.asteroids.length < rocksBefore) ok('laser breaks asteroid'); else fail('laser breaks asteroid', 'rock survived');
    // 4. Log has entries and the game is still playing.
    if (game.log.entries.length >= 3) ok('log records discoveries'); else fail('log', `${game.log.entries.length} entries`);
    if (game.state === 'playing') ok('state stays playing'); else fail('state', game.state);
  } catch (err) {
    fail('exception', String(err && err.message || err));
  }
  const elTest = document.getElementById('selftest');
  elTest.textContent = JSON.stringify(out);
  document.title = out.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  return out;
}

// ---- Main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state === 'playing' && !game.paused) updateGame(game, input, dt);
  else game.timeSec += dt;
  // The discover scene keeps its salvage ring on screen: the wreck is the
  // shot's subject, so re-stage the ring after the engine's own pass.
  if (shot === 'discover' && game.state === 'playing') {
    const wreck = game.system.anomalies[0];
    game.scanTarget = { x: wreck.x, y: wreck.y, radius: wreck.radius, progress: 0.55, label: `SALVAGING ${wreck.name.toUpperCase()}` };
  }
  drawWorld(ctx, canvas, game.camera, game, game.timeSec);
  if (game.state !== 'menu') {
    drawMinimap(minimap, game.system, game.ship, game.timeSec);
    syncHud();
  }
  if ((game.state === 'won' || game.state === 'lost') && hud.end.classList.contains('hidden')) showEnd();
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageScene(shot);
if (params.get('selftest') === '1') {
  // Let one frame render, then run the scripted test synchronously.
  requestAnimationFrame(() => { runSelfTest(); });
}
requestAnimationFrame(frame);
