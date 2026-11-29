// Ember Clash — input: two players on one keyboard, plus menu actions and the rematch key.
// Keys are read as a held set each frame; edge-triggered actions (punch, kick, jump, menu
// choices) are consumed once by whoever reads them, so a held key never double-fires.
export const ACTION_CONFIRM = 1;
export const ACTION_MENU = 2;
export const ACTION_RESTART = 4;
export const ACTION_MODE_TWO = 8;
export const ACTION_MODE_CPU = 16;

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  punch: ['KeyF'],
  kick: ['KeyG'],
};
const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  punch: ['Period'],
  kick: ['Slash'],
};

/** True while any of the codes in `codes` is held. */
function anyHeld(held, codes) {
  for (const code of codes) if (held.has(code)) return true;
  return false;
}

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  let click = null;

  function onKeyDown(event) {
    const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash', 'Period'];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'Escape') actions |= ACTION_MENU;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'Digit1') actions |= ACTION_MODE_TWO;
    if (event.code === 'Digit2') actions |= ACTION_MODE_CPU;
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onBlur() {
    held.clear();
    pressed.clear();
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** The held movement/attack state of one player: { left, right, jump, block, punch, kick }. */
    player(index) {
      const keys = index === 0 ? P1_KEYS : P2_KEYS;
      const state = {
        left: anyHeld(held, keys.left),
        right: anyHeld(held, keys.right),
        jump: anyHeld(held, keys.jump),
        block: anyHeld(held, keys.block),
        punch: false,
        kick: false,
      };
      for (const code of keys.punch) if (pressed.has(code)) state.punch = true;
      for (const code of keys.kick) if (pressed.has(code)) state.kick = true;
      // Edges belong to the player who reads them: consume them here so a held key
      // never fires twice and the other player never sees them.
      for (const code of [...keys.punch, ...keys.kick]) pressed.delete(code);
      return state;
    },
    /** Menu actions pressed since the last read; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A mouse click since the last read, in canvas coordinates; reading clears it. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Edge-triggered keys pressed since the last read; reading clears them. */
    takePressed() {
      const taken = pressed;
      pressed.clear();
      return taken;
    },
    held,
  };
}
