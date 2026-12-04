// Astral Drift — the Vell star system.
// generateSystem builds everything the expedition can visit from one seed:
// the star, six orbiting planets, two stations, two asteroid belts and three
// wreck anomalies that hide the relics. Positions are absolute world units;
// the camera follows the ship and the renderer draws what is on screen.

import { CONFIG, PLANETS, RELIC_NAMES, WRECK_NAMES } from './config.js';
import { makeRng } from './rng.js';

export function generateSystem(seed) {
  const rng = makeRng(seed);
  const size = CONFIG.worldSize;
  const half = size / 2;

  // The star sits at the centre of the system.
  const star = { x: 0, y: 0, radius: CONFIG.star.radius, name: 'Vell Prime' };

  // Planets ride their orbits; angle advances with time in the engine.
  const planets = PLANETS.map((def, i) => ({
    ...def,
    angle: rng.angle(),
    charted: false,
    scanProgress: 0,
    id: i,
  }));

  // Haven Station orbits close to home; Outpost K-7 hangs out past the belts.
  const stations = [
    { name: 'Haven Station', x: 620, y: -420, radius: 46, home: true, angle: 0 },
    { name: 'Outpost K-7', x: -2350, y: 1900, radius: 38, home: false, angle: 0 },
  ];

  // Two asteroid belts: one between Keth and Iona, one beyond Tessell.
  const belts = [];
  for (const [inner, outer] of [[1580, 1750], [3400, 3650]]) {
    belts.push({ inner, outer });
  }
  const asteroids = [];
  for (const belt of belts) {
    const count = Math.floor(CONFIG.asteroid.count / belts.length);
    for (let i = 0; i < count; i++) {
      const a = rng.angle();
      const r = rng.range(belt.inner, belt.outer);
      const sizeRock = rng.range(9, 26);
      asteroids.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        vx: rng.range(-6, 6), vy: rng.range(-6, 6),
        radius: sizeRock,
        hp: sizeRock > 19 ? 3 : sizeRock > 13 ? 2 : 1,
        ore: rng.int(CONFIG.asteroid.oreMin, CONFIG.asteroid.oreMax),
        rot: rng.angle(), rotSpeed: rng.range(-0.6, 0.6),
        shade: rng.range(0.55, 1),
      });
    }
  }

  // Three wrecks, each hiding one relic, placed off the beaten path.
  const anomalies = WRECK_NAMES.map((name, i) => {
    const a = rng.angle();
    const r = rng.range(1100, 3100);
    return {
      name,
      relic: RELIC_NAMES[i],
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      radius: 30,
      recovered: false,
      salvageProgress: 0,
      id: i,
    };
  });

  // Background dressing: distant stars and nebula clouds, in world space so
  // the parallax renderer can layer them.
  const stars = [];
  for (let i = 0; i < 2400; i++) {
    stars.push({
      x: rng.range(-half, half), y: rng.range(-half, half),
      size: rng.range(0.8, 2.6), depth: rng.pick([0.25, 0.45, 0.7]),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  const nebulae = [];
  const nebColors = ['rgba(90,60,160,', 'rgba(20,90,140,', 'rgba(160,50,90,', 'rgba(30,110,90,'];
  for (let i = 0; i < 12; i++) {
    nebulae.push({
      x: rng.range(-half, half), y: rng.range(-half, half),
      radius: rng.range(500, 1100),
      color: rng.pick(nebColors),
      depth: rng.pick([0.12, 0.2]),
    });
  }

  return { seed, star, planets, stations, asteroids, anomalies, stars, nebulae };
}

// Current world position of a planet, from its orbit angle and elapsed time.
export function planetPosition(planet, timeSec) {
  const a = planet.angle + planet.speed * timeSec;
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit };
}
