// Keyboard and mouse input controller for Vespera Drift.

export function createInput(canvas, callbacks) {
  const state = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    brake: false,
  };

  function handleKey(e, pressed) {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') state.up = pressed;
    if (code === 'KeyS' || code === 'ArrowDown') state.down = pressed;
    if (code === 'KeyA' || code === 'ArrowLeft') state.left = pressed;
    if (code === 'KeyD' || code === 'ArrowRight') state.right = pressed;
    if (code === 'ShiftLeft' || code === 'ShiftRight') state.boost = pressed;
    if (code === 'KeyX') state.brake = pressed;

    if (pressed && !e.repeat) {
      if (code === 'Space') {
        e.preventDefault();
        callbacks.onScan();
      } else if (code === 'KeyE') {
        e.preventDefault();
        callbacks.onInteract();
      } else if (code === 'Escape') {
        callbacks.onEscape();
      }
    }
  }

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    callbacks.onCanvasClick(sx, sy);
  });

  return state;
}
