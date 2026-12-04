// Astral Drift — keyboard and mouse input.
// One shared `input` object: the engine reads it every frame, the renderer
// reads the mouse for the laser aim. Keys are tracked by `code` so WASD and
// arrows both work, and the page never scrolls while you fly.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    thrust: 0,      // 1 forward, -0.6 reverse, 0 none
    turn: 0,        // -1 left, 1 right
    brake: false,
    interact: false,  // E held
    fire: false,      // mouse held
    firePressed: false, // edge: one shot per click
    mouseX: 0, mouseY: 0,
    mouseWorldX: 0, mouseWorldY: 0,
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code);
    refresh();
  };
  const up = (e) => { input.keys.delete(e.code); refresh(); };
  const refresh = () => {
    const k = input.keys;
    input.thrust = (k.has('KeyW') || k.has('ArrowUp')) ? 1 : (k.has('KeyS') || k.has('ArrowDown')) ? -0.6 : 0;
    input.turn = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    input.brake = k.has('ShiftLeft') || k.has('ShiftRight');
    input.interact = k.has('KeyE');
  };

  const mouse = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  };
  const mouseDown = (e) => {
    if (e.button !== 0) return;
    mouse(e);
    input.fire = true;
    input.firePressed = true;
  };
  const mouseUp = () => { input.fire = false; };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', mouse);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  window.addEventListener('blur', () => { input.keys.clear(); input.fire = false; refresh(); });

  // Called by the engine each frame: aim point in world coordinates.
  input.updateAim = (camera) => {
    const scale = canvas.width / canvas.clientWidth;
    input.mouseWorldX = camera.x + (input.mouseX - canvas.clientWidth / 2) * scale / camera.zoom;
    input.mouseWorldY = camera.y + (input.mouseY - canvas.clientHeight / 2) * scale / camera.zoom;
  };
  input.consumeFirePressed = () => {
    const p = input.firePressed;
    input.firePressed = false;
    return p;
  };
  input.isDown = (code) => input.keys.has(code);
  return input;
}
