// Astral Drift — the survey ship SS Lumen.
// Position, velocity, fuel and hull live here; the engine owns the rules
// (collisions, docking, scanning) and the renderer owns the drawing.

import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 700, y: -560,          // starts just outside Haven Station
    vx: 0, vy: 0,
    angle: -Math.PI / 2,      // nose up
    radius: CONFIG.ship.radius,
    fuel: CONFIG.ship.maxFuel,
    hull: CONFIG.ship.maxHull,
    ore: 0,
    credits: CONFIG.economy.startCredits,
    relics: 0,
    thrusting: false,
    braking: false,
    docked: null,             // station object when docked, else null
    dead: false,
  };
}

// Newtonian drift with a little drag so the ship is steerable, not slippery.
export function stepShip(ship, input, dt) {
  const s = CONFIG.ship;
  ship.thrusting = false;
  ship.braking = false;
  if (ship.docked || ship.dead) return;

  if (input.turn !== 0) ship.angle += input.turn * s.turnRate * dt;

  if (input.thrust > 0) {
    const a = input.thrust > 0.5 ? s.thrust : s.reverseThrust;
    const dir = input.thrust > 0.5 ? 1 : -1;
    ship.vx += Math.cos(ship.angle) * a * dir * dt;
    ship.vy += Math.sin(ship.angle) * a * dir * dt;
    ship.fuel = Math.max(0, ship.fuel - s.fuelBurn * dt * (dir > 0 ? 1 : 0.6));
    ship.thrusting = dir > 0;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, s.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
    ship.fuel = Math.max(0, ship.fuel - s.brakeBurn * dt);
    ship.braking = true;
  }

  // Gentle drag + speed cap, then integrate.
  const damp = Math.exp(-s.drag * dt);
  ship.vx *= damp; ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > s.maxSpeed) {
    ship.vx = (ship.vx / speed) * s.maxSpeed;
    ship.vy = (ship.vy / speed) * s.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The system has an edge: the void pushes you back.
  const half = CONFIG.worldSize / 2;
  if (Math.abs(ship.x) > half) { ship.x = Math.sign(ship.x) * half; ship.vx *= -0.4; }
  if (Math.abs(ship.y) > half) { ship.y = Math.sign(ship.y) * half; ship.vy *= -0.4; }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
