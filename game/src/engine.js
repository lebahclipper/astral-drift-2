// Astral Drift — the game loop and its rules.
// One Game owns the system, the ship, the log and the particles. update()
// runs the simulation; the renderer only watches. States: menu → playing →
// won | lost, with pause on top.

import { CONFIG } from './config.js';
import { generateSystem, planetPosition } from './system.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createLog, logAdd, objectives } from './log.js';
import { createCamera } from './render.js';

export function createGame(seed) {
  const system = generateSystem(seed);
  const ship = createShip();
  const log = createLog();
  return {
    seed,
    system,
    ship,
    log,
    camera: createCamera(),
    state: 'menu',          // menu | playing | won | lost
    paused: false,
    timeSec: 0,
    particles: [],
    bolts: [],
    pickups: [],
    scanTarget: null,
    dockedStation: null,
    toast: null,
    toastUntil: 0,
    endReason: '',
    endStats: null,
    laserCooldown: 0,
    starWarned: false,
    startTime: 0,
  };
}

export function startGame(game) {
  game.state = 'playing';
  game.startTime = game.timeSec;
  logAdd(game.log, 'Expedition launched from Haven Station. Chart the six worlds.', 'good');
  logAdd(game.log, 'Fuel is precious — dock at a station to refuel. The star can scoop fuel, at a price.');
}

function addParticles(game, x, y, color, count, speed, size, life, kind = 'dot') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      color, size: size * (0.6 + Math.random() * 0.8),
      life: life * (0.6 + Math.random() * 0.8), max: life, kind,
    });
  }
}

function showToast(game, text) {
  game.toast = text;
  game.toastUntil = game.timeSec + 2.6;
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function updateGame(game, input, dt) {
  const { system, ship, log } = game;
  game.timeSec += dt;
  log.timeSec = game.timeSec;
  if (game.state !== 'playing' || game.paused) return;

  // --- Ship movement ---
  stepShip(ship, input, dt);
  input.updateAim(game.camera);
  game.camera.x += (ship.x - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (ship.y - game.camera.y) * Math.min(1, dt * 5);

  // Engine exhaust while thrusting.
  if (ship.thrusting && Math.random() < 0.7) {
    const bx = ship.x - Math.cos(ship.angle) * 14;
    const by = ship.y - Math.sin(ship.angle) * 14;
    addParticles(game, bx, by, '#ffb347', 1, 40, 2.5, 0.5);
  }

  // --- The star: heat warning, hull burn, fuel scooping ---
  const dStar = dist(ship.x, ship.y, 0, 0);
  if (dStar < CONFIG.star.heatRadius && !game.starWarned) {
    game.starWarned = true;
    logAdd(log, 'WARNING — entering the star\'s heat zone. Hull will burn; fuel can be scooped.', 'warn');
  }
  if (dStar > CONFIG.star.heatRadius + 200) game.starWarned = false;
  if (dStar < CONFIG.star.burnRadius) {
    ship.hull = Math.max(0, ship.hull - CONFIG.star.burnDps * dt);
    ship.fuel = Math.min(CONFIG.ship.maxFuel, ship.fuel + CONFIG.star.scoopRate * dt);
    if (Math.random() < dt * 2) addParticles(game, ship.x, ship.y, '#ff8a2a', 1, 30, 2, 0.4);
  }

  // --- Planets: collision bounce + scanning ---
  let nearestPlanet = null;
  let nearestPlanetD = Infinity;
  for (const planet of system.planets) {
    const pos = planetPosition(planet, game.timeSec);
    const d = dist(ship.x, ship.y, pos.x, pos.y);
    if (d < planet.radius + ship.radius + 4) {
      // Soft bounce off the atmosphere.
      const nx = (ship.x - pos.x) / d, ny = (ship.y - pos.y) / d;
      ship.x = pos.x + nx * (planet.radius + ship.radius + 4);
      ship.y = pos.y + ny * (planet.radius + ship.radius + 4);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx; ship.vy -= 1.6 * into * ny;
        ship.hull = Math.max(0, ship.hull - Math.min(8, -into * 0.06));
        if (-into > 60) logAdd(log, `Atmospheric scrape on ${planet.name} — hull ${Math.round(ship.hull)}.`, 'warn');
      }
    }
    if (d < nearestPlanetD) { nearestPlanet = planet; nearestPlanetD = d; }
  }
  if (nearestPlanet && nearestPlanetD < CONFIG.scan.planetRange + nearestPlanet.radius && !nearestPlanet.charted) {
    if (input.interact) {
      nearestPlanet.scanProgress += dt / CONFIG.scan.planetTime;
      game.scanTarget = {
        x: planetPosition(nearestPlanet, game.timeSec).x,
        y: planetPosition(nearestPlanet, game.timeSec).y,
        radius: nearestPlanet.radius, progress: nearestPlanet.scanProgress,
        label: `SCANNING ${nearestPlanet.name.toUpperCase()}`,
      };
      if (nearestPlanet.scanProgress >= 1) {
        nearestPlanet.charted = true;
        ship.credits += CONFIG.scan.planetReward;
        addParticles(game, ship.x, ship.y, '#8ff0b6', 14, 90, 3, 0.9, 'ring');
        logAdd(log, `${nearestPlanet.name} charted — ${nearestPlanet.kind}, ${nearestPlanet.blurb}. +${CONFIG.scan.planetReward} cr survey data.`, 'good');
        showToast(game, `${nearestPlanet.name.toUpperCase()} CHARTED`);
        game.scanTarget = null;
      }
    } else {
      nearestPlanet.scanProgress = Math.max(0, nearestPlanet.scanProgress - dt * 0.5);
      game.scanTarget = null;
    }
  } else if (game.scanTarget && game.scanTarget.label.startsWith('SCANNING')) {
    game.scanTarget = null;
  }

  // --- Wreck anomalies: salvage the relics ---
  let nearestWreck = null;
  let nearestWreckD = Infinity;
  for (const an of system.anomalies) {
    if (an.recovered) continue;
    const d = dist(ship.x, ship.y, an.x, an.y);
    if (d < nearestWreckD) { nearestWreck = an; nearestWreckD = d; }
  }
  if (nearestWreck && nearestWreckD < CONFIG.scan.relicRange) {
    if (input.interact) {
      nearestWreck.salvageProgress += dt / CONFIG.scan.relicTime;
      game.scanTarget = {
        x: nearestWreck.x, y: nearestWreck.y, radius: nearestWreck.radius,
        progress: nearestWreck.salvageProgress, label: `SALVAGING ${nearestWreck.name.toUpperCase()}`,
      };
      if (nearestWreck.salvageProgress >= 1) {
        nearestWreck.recovered = true;
        ship.relics += 1;
        ship.credits += CONFIG.scan.relicReward;
        addParticles(game, nearestWreck.x, nearestWreck.y, '#ffd479', 22, 110, 3, 1.1, 'ring');
        logAdd(log, `Relic recovered from ${nearestWreck.name}: ${nearestWreck.relic}. +${CONFIG.scan.relicReward} cr.`, 'good');
        showToast(game, 'RELIC RECOVERED');
        game.scanTarget = null;
      }
    } else {
      nearestWreck.salvageProgress = Math.max(0, nearestWreck.salvageProgress - dt * 0.5);
      if (game.scanTarget && game.scanTarget.label.startsWith('SALVAGING')) game.scanTarget = null;
    }
  }

  // --- Asteroids: drift, collide, get mined ---
  for (const a of system.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.rotSpeed * dt;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.radius + ship.radius) {
      const nx = (ship.x - a.x) / (d || 1), ny = (ship.y - a.y) / (d || 1);
      ship.x = a.x + nx * (a.radius + ship.radius + 1);
      ship.y = a.y + ny * (a.radius + ship.radius + 1);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.4 * into * nx; ship.vy -= 1.4 * into * ny;
        const dmg = Math.min(10, -into * 0.08);
        ship.hull = Math.max(0, ship.hull - dmg);
        addParticles(game, ship.x, ship.y, '#ff8080', 6, 80, 2.5, 0.5);
        if (dmg > 3) logAdd(log, `Hull strike on an asteroid — hull ${Math.round(ship.hull)}.`, 'warn');
      }
    }
  }

  // --- Mining laser ---
  game.laserCooldown -= dt;
  if (input.consumeFirePressed() && game.laserCooldown <= 0 && !ship.docked) {
    const dx = input.mouseWorldX - ship.x, dy = input.mouseWorldY - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    game.bolts.push({
      x: ship.x + (dx / len) * 18, y: ship.y + (dy / len) * 18,
      vx: (dx / len) * CONFIG.laser.speed, vy: (dy / len) * CONFIG.laser.speed,
      life: CONFIG.laser.range / CONFIG.laser.speed,
    });
    game.laserCooldown = CONFIG.laser.cooldown;
  }
  for (let i = game.bolts.length - 1; i >= 0; i--) {
    const b = game.bolts[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let dead = b.life <= 0;
    if (!dead) {
      for (let j = system.asteroids.length - 1; j >= 0; j--) {
        const a = system.asteroids[j];
        if (dist(b.x, b.y, a.x, a.y) < a.radius + 4) {
          a.hp -= 1;
          addParticles(game, b.x, b.y, '#ffd479', 5, 70, 2, 0.4);
          if (a.hp <= 0) {
            system.asteroids.splice(j, 1);
            const n = Math.min(a.ore, 3);
            for (let k = 0; k < n; k++) {
              game.pickups.push({
                x: a.x + (Math.random() - 0.5) * 30, y: a.y + (Math.random() - 0.5) * 30,
                vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
                value: Math.ceil(a.ore / n), seed: Math.random() * 10,
              });
            }
            addParticles(game, a.x, a.y, '#c8a06a', 16, 120, 3, 0.8);
            logAdd(log, `Asteroid cracked — ${a.ore} ore adrift. Fly through it to collect.`);
          }
          dead = true;
          break;
        }
      }
    }
    if (dead) game.bolts.splice(i, 1);
  }

  // --- Ore pickups ---
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i];
    pk.x += pk.vx * dt; pk.y += pk.vy * dt;
    if (dist(ship.x, ship.y, pk.x, pk.y) < ship.radius + 12) {
      ship.ore += pk.value;
      addParticles(game, pk.x, pk.y, '#ffd479', 4, 50, 2, 0.4);
      game.pickups.splice(i, 1);
    }
  }

  // --- Stations: docking, services, win ---
  let docked = null;
  for (const st of system.stations) {
    const d = dist(ship.x, ship.y, st.x, st.y);
    if (d < CONFIG.station.dockRange && shipSpeed(ship) < CONFIG.station.dockSpeed) docked = st;
  }
  if (docked && !ship.docked) {
    ship.docked = docked;
    ship.vx = 0; ship.vy = 0;
    logAdd(log, `Docked at ${docked.name}.`, 'good');
    if (docked.home) {
      const obj = objectives(system, ship);
      if (obj.allDone && ship.relics === 3) return winGame(game, docked);
    }
  }
  if (!docked && ship.docked) {
    logAdd(log, `Undocked from ${ship.docked.name}.`);
    ship.docked = null;
  }
  if (ship.docked) {
    const st = ship.docked;
    if (input.isDown('KeyF') && ship.fuel < CONFIG.ship.maxFuel && ship.credits > 0) {
      const rate = 26;
      const want = Math.min(rate * dt, CONFIG.ship.maxFuel - ship.fuel);
      const afford = Math.min(want, ship.credits / CONFIG.station.fuelPrice);
      ship.fuel += afford;
      ship.credits -= afford * CONFIG.station.fuelPrice;
    }
    if (input.isDown('KeyR') && ship.hull < CONFIG.ship.maxHull && ship.credits > 0) {
      const rate = 22;
      const want = Math.min(rate * dt, CONFIG.ship.maxHull - ship.hull);
      const afford = Math.min(want, ship.credits / CONFIG.station.repairPrice);
      ship.hull += afford;
      ship.credits -= afford * CONFIG.station.repairPrice;
    }
    if (input.isDown('KeyX') && ship.ore > 0) {
      ship.credits += ship.ore * CONFIG.station.orePrice;
      logAdd(log, `Sold ${ship.ore} ore at ${st.name} for ${ship.ore * CONFIG.station.orePrice} cr.`, 'good');
      ship.ore = 0;
    }
  }

  // --- Particles age ---
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-1.5 * dt); pt.vy *= Math.exp(-1.5 * dt);
    pt.life -= dt;
    if (pt.life <= 0) game.particles.splice(i, 1);
  }

  // --- Lose conditions ---
  if (ship.hull <= 0) return loseGame(game, 'The SS Lumen broke apart. The expedition ends among the stars.');
  if (ship.fuel <= 0 && !ship.docked && shipSpeed(ship) < 5) {
    return loseGame(game, 'Out of fuel, adrift in the dark. No station in reach.');
  }
  if (game.toast && game.timeSec > game.toastUntil) game.toast = null;
}

function winGame(game, station) {
  const elapsed = game.timeSec - game.startTime;
  const score = Math.round(game.ship.credits + game.ship.ore * 3 + Math.max(0, 600 - elapsed));
  game.state = 'won';
  game.endReason = 'All six worlds charted, all three relics home. The Vell system is yours.';
  game.endStats = [
    { value: `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`, label: 'TIME' },
    { value: String(Math.round(game.ship.credits)), label: 'CREDITS' },
    { value: String(game.ship.ore), label: 'ORE' },
    { value: String(score), label: 'SCORE' },
  ];
  logAdd(game.log, 'EXPEDITION COMPLETE — the SS Lumen is home. The Vell system is charted.', 'good');
}

function loseGame(game, reason) {
  game.state = 'lost';
  game.ship.dead = true;
  game.endReason = reason;
  const elapsed = game.timeSec - game.startTime;
  game.endStats = [
    { value: `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`, label: 'SURVIVED' },
    { value: `${game.system.planets.filter((p) => p.charted).length} / 6`, label: 'CHARTED' },
    { value: `${game.ship.relics} / 3`, label: 'RELICS' },
    { value: String(Math.round(game.ship.credits)), label: 'CREDITS' },
  ];
  addParticles(game, game.ship.x, game.ship.y, '#ff8080', 40, 200, 4, 1.4);
  addParticles(game, game.ship.x, game.ship.y, '#ffd479', 24, 120, 3, 1.1);
  logAdd(game.log, reason, 'bad');
}
