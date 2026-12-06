// Expedition logbook: records discoveries, telemetry timestamps, and mission objectives.

export function createLogbook() {
  const entries = [];
  let elapsedSeconds = 0;

  function formatMissionTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `T+${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  return {
    entries,
    tick(dt) {
      elapsedSeconds += dt;
    },
    setElapsed(sec) {
      elapsedSeconds = sec;
    },
    add(type, title, detail) {
      entries.unshift({
        type,
        title,
        detail,
        time: formatMissionTime(elapsedSeconds),
      });
      if (entries.length > 24) entries.pop();
    },
    clear() {
      entries.length = 0;
      elapsedSeconds = 0;
    },
  };
}
