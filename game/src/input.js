// Keyboard and mouse: arrows or WASD to run, Space to shoot, X or a click to
// pass toward the click, Shift to sprint, P to pause, M to mute, R to restart.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Space: 'shoot',
  KeyX: 'pass',
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  Enter: ACTION_CONFIRM,
};

export function createInput(canvas, onAction) {
  const held = new Set();
  const pressed = new Set(); // edge-triggered keys, consumed once per frame
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action || event.repeat) return;
    event.preventDefault();
    if (['up', 'down', 'left', 'right', 'sprint'].includes(action)) held.add(action);
    if (action === 'shoot' || action === 'pass') pressed.add(action);
    if ([ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE].includes(action)) {
      onAction(action);
    }
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** The run direction this frame, from the held movement keys. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    sprinting() {
      return held.has('sprint');
    },
    /** True once for each press of Space / X, then cleared by the loop. */
    takePressed(name) {
      const had = pressed.has(name);
      pressed.delete(name);
      return had;
    },
    /** The mouse position in canvas pixels, and whether it clicked this frame. */
    takeClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked ? { x: mouse.x, y: mouse.y } : null;
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
