// input.js — keyboard and mouse state, one object the game polls each frame.
// Driving keys: arrows or WASD. Space/Shift drifts, E or Enter uses the held
// item, P/Esc pauses, M mutes, R restarts from pause/results. Mouse clicks are
// reported as canvas-space points for the menu buttons.

export const keys = { up: false, down: false, left: false, right: false, drift: false };
export const mouse = { x: 0, y: 0, clicked: false, down: false };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};

export function installInput(canvas, onAction) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) { keys[mapped] = true; event.preventDefault(); }
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Enter') onAction('item');
    if (event.code === 'KeyP' || event.code === 'Escape') onAction('pause');
    if (event.code === 'KeyM') onAction('mute');
    if (event.code === 'KeyR') onAction('restart');
    if (event.code === 'Space') onAction('confirm');
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) { keys[mapped] = false; event.preventDefault(); }
  });
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('pointermove', toCanvas);
  canvas.addEventListener('pointerdown', (event) => {
    toCanvas(event);
    mouse.down = true;
    mouse.clicked = true;
    onAction('click');
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  window.addEventListener('blur', () => {
    for (const name of Object.keys(keys)) keys[name] = false;
  });
}

// Called once per frame after menus have read the click.
export function consumeClick() {
  const was = mouse.clicked;
  mouse.clicked = false;
  return was;
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
