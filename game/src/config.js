// Astral Drift — tuning constants and world flavour.
// One place for every number the game balances on, so the loop can be tuned
// without touching the engine or the renderer.

export const CONFIG = {
  worldSize: 6400,          // the system is a square, star at (0, 0)
  ship: {
    radius: 13,
    thrust: 170,            // acceleration, units / s^2
    reverseThrust: 90,
    turnRate: 3.4,          // radians / s
    brake: 240,             // deceleration while Shift is held
    drag: 0.10,             // passive velocity damping / s
    maxSpeed: 430,
    fuelBurn: 2.4,          // fuel / s at full thrust
    brakeBurn: 1.0,
    maxFuel: 100,
    maxHull: 100,
  },
  laser: {
    range: 460,
    cooldown: 0.22,
    speed: 900,
  },
  scan: {
    planetRange: 230,       // how close you must be to scan a planet
    planetTime: 1.2,        // seconds of holding E
    relicRange: 170,
    relicTime: 2.0,
    planetReward: 40,       // credits for charting a planet
    relicReward: 150,
  },
  star: {
    radius: 260,
    heatRadius: 560,        // warning zone
    burnRadius: 360,        // hull damage inside this
    burnDps: 5,
    scoopRate: 7,           // fuel scooped / s inside burnRadius
  },
  station: {
    dockRange: 150,
    dockSpeed: 70,          // must be slower than this to dock
    fuelPrice: 0.5,         // credits per unit of fuel
    repairPrice: 0.5,       // credits per unit of hull
    orePrice: 3,            // credits per unit of ore sold
  },
  economy: {
    startCredits: 120,
  },
  asteroid: {
    count: 110,
    oreMin: 2,
    oreMax: 6,
  },
};

// The six worlds of the Vell system. Each has a look, a flavour line for the
// log, and the ore its belt is rich in.
export const PLANETS = [
  { name: 'Vell',     kind: 'Ocean World',  color: '#3fa7e0', dark: '#1c5f8f', radius: 74, orbit: 900,  speed: 0.010, ring: false, blurb: 'endless teal seas under thin cloud' },
  { name: 'Keth',     kind: 'Desert World', color: '#e0a53f', dark: '#8f6420', radius: 58, orbit: 1400, speed: 0.007, ring: false, blurb: 'dunes of rust-red glass, old riverbeds' },
  { name: 'Iona',     kind: 'Jungle World', color: '#4fd07a', dark: '#1f7a44', radius: 66, orbit: 1900, speed: 0.005, ring: false, blurb: 'a green canopy that breathes at night' },
  { name: 'Rurik',    kind: 'Ice World',    color: '#bfe8ff', dark: '#5f93b8', radius: 52, orbit: 2350, speed: 0.004, ring: false, blurb: 'glaciers over a black hidden ocean' },
  { name: 'Sable',    kind: 'Ringed Giant', color: '#c98fd0', dark: '#6d3a78', radius: 96, orbit: 2850, speed: 0.003, ring: true,  blurb: 'violet storms circling a banded giant' },
  { name: 'Tessell',  kind: 'Volcanic World', color: '#ff7a3d', dark: '#8f2f10', radius: 60, orbit: 3200, speed: 0.0025, ring: false, blurb: 'rivers of light between basalt plains' },
];

export const RELIC_NAMES = [
  'The Star Chart of Aurel',
  'The Choir Engine',
  'The Cartographer\'s Lens',
];

export const WRECK_NAMES = ['SS Meridian', 'IKV Halcyon', 'The Pale Pilgrim'];
