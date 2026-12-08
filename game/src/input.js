// Keyboard and mouse state, read fresh every frame. The world never sees keys, only this
// small control object: a move vector, and the actions pressed this frame.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_SPRINT = 'sprint';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  k: ACTION_SHOOT,
  K: ACTION_SHOOT,
  s: ACTION_SHOOT,
  S: ACTION_SHOOT,
};

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  A: [-1, 0],
  D: [1, 0],
  // No S here: S is the shoot key, and Down on the keyboard is the arrow key.
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const released = new Set();
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  function isGameKey(event) {
    return event.key in MOVE_KEYS || event.key in KEY_ACTIONS || event.key === 'Shift';
  }

  function onKeyDown(event) {
    if (!isGameKey(event)) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(KEY_ACTIONS[event.key] ?? event.key);
    down.add(event.key);
  }

  function onKeyUp(event) {
    down.delete(event.key);
    if (event.key in KEY_ACTIONS) released.add(KEY_ACTIONS[event.key]);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function onMouseMove(event) {
    mouse = { ...canvasPoint(event), clicked: mouse.clicked, down: mouse.down };
  }

  function onMouseDown(event) {
    const point = canvasPoint(event);
    mouse = { ...point, clicked: true, down: true };
  }

  function onMouseUp() {
    mouse = { ...mouse, down: false };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** The move vector (-1..1 each way) and sprint state held this frame. */
    move() {
      let x = 0;
      let y = 0;
      for (const key of down) {
        const vector = MOVE_KEYS[key];
        if (vector) {
          x += vector[0];
          y += vector[1];
        }
      }
      const length = Math.hypot(x, y);
      const sprint = down.has('Shift');
      return {
        x: length > 0 ? x / length : 0,
        y: length > 0 ? y / length : 0,
        sprint,
      };
    },
    /** True once for the frame the action's key went down. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** True once for the frame the action's key went up (shoot releases on key-up). */
    wasReleased(action) {
      return released.has(action);
    },
    /** True while the action's key is held (shoot charges while held). */
    isDown(action) {
      if (action === ACTION_SHOOT) return down.has('s') || down.has('S') || down.has('k') || down.has('K');
      if (action === ACTION_SPRINT) return down.has('Shift');
      return false;
    },
    /** The mouse position in logical pitch coordinates, and whether it was clicked. */
    pointer() {
      return mouse;
    },
    /** Forget this frame's presses, releases and clicks; called at the end of every frame. */
    endFrame() {
      pressed.clear();
      released.clear();
      mouse = { ...mouse, clicked: false };
    },
  };
}
