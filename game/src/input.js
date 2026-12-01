// Keyboard and pointer input. Held keys are not needed here: every press is a
// one-shot action (tool, seed, day, pause) or a click position, queued as bit
// flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DAY = 4;
export const ACTION_TOOL_HOE = 8;
export const ACTION_TOOL_SEED = 16;
export const ACTION_TOOL_CAN = 32;
export const ACTION_TOOL_HARVEST = 64;
export const ACTION_SEED_NEXT = 128;
export const ACTION_SELL = 256;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DAY = new Set(['KeyN']);
const SELL = new Set(['KeyB']);

export function createInput(target) {
  let actions = 0;
  // A queue, not a single slot: fast clicks between two frames must all land,
  // or a player tilling a row loses most of their clicks.
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DAY;
    } else if (SELL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'Digit1') actions |= ACTION_TOOL_HOE;
    else if (event.code === 'Digit2') actions |= ACTION_TOOL_SEED;
    else if (event.code === 'Digit3') actions |= ACTION_TOOL_CAN;
    else if (event.code === 'Digit4') actions |= ACTION_TOOL_HARVEST;
    else if (event.code === 'Tab') {
      if (!event.repeat) actions |= ACTION_SEED_NEXT;
    } else return;
    event.preventDefault();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: (event.clientX - rect.left) * (target.width / rect.width), y: (event.clientY - rect.top) * (target.height / rect.height) });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Every click since the last call, in canvas pixels, oldest first. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
