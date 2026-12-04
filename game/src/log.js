// Astral Drift — the expedition log and the mission objectives.
// Every discovery writes one timestamped line; the HUD shows the latest
// eight. Objectives are the win condition, tracked in one place.

export function createLog() {
  return { entries: [], timeSec: 0 };
}

export function logAdd(log, text, kind = '') {
  const mm = String(Math.floor(log.timeSec / 60)).padStart(2, '0');
  const ss = String(Math.floor(log.timeSec % 60)).padStart(2, '0');
  log.entries.push({ t: `${mm}:${ss}`, text, kind });
  if (log.entries.length > 40) log.entries.shift();
}

// Objectives, in order. Each reports its own progress text.
export function objectives(system, ship) {
  const charted = system.planets.filter((p) => p.charted).length;
  const relics = system.anomalies.filter((a) => a.recovered).length;
  const home = system.stations.find((s) => s.home);
  const homeDocked = ship.docked === home;
  const steps = [
    { done: charted === 6, text: `Chart the six worlds — ${charted} / 6` },
    { done: relics === 3, text: `Recover the lost relics — ${relics} / 3` },
    { done: homeDocked, text: 'Return to Haven Station and dock' },
  ];
  const next = steps.find((s) => !s.done);
  return { steps, next: next ? next.text : 'Expedition complete', allDone: charted === 6 && relics === 3 };
}
