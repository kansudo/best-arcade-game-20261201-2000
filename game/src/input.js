// Keyboard and mouse state, tracked once per frame. Movement keys are
// read as a held set; action keys (start, restart, pulse, pause) are
// edge-triggered through consumePressed so one press fires once.
const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, movedAt: 0, inside: false };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code]) {
      held.add(MOVE_KEYS[event.code]);
      event.preventDefault();
    }
    if (event.code === 'Space') event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    if (MOVE_KEYS[event.code]) held.delete(MOVE_KEYS[event.code]);
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.movedAt = performance.now();
    mouse.inside = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.movedAt = performance.now();
    pressed.add('MouseClick');
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    held,
    mouse,
    isDown(code) { return pressed.has(code); },
    consumePressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    endFrame() { pressed.clear(); },
  };
}

// A scripted stand-in for the real input, used by the screenshot scenes
// so the demo player steers itself with the same update path as a human.
export function createScriptedInput() {
  return {
    held: new Set(),
    mouse: { x: 0, y: 0, down: false, movedAt: 0, inside: false },
    isDown() { return false; },
    consumePressed() { return false; },
    endFrame() {},
  };
}
