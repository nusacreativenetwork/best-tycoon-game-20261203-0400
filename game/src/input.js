// Keyboard and pointer input: the loop reads it once a frame, so a click
// or a key is never handled twice. Pointer positions arrive in logical
// 1280x800 coordinates, whatever the window's size.

export const ACTION_CONFIRM = 1;
export const ACTION_END_DAY = 2;
export const ACTION_LEDGER = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_HELP = 32;

/** Build keys 1-5 arrive as digits, not actions. */
export function createInput(canvas) {
  let actions = 0;
  let digit = 0;
  const clicks = [];
  const pointer = { x: -1, y: -1, down: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (800 / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    pointer.x = p.x;
    pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    clicks.push({ x: p.x, y: p.y });
  });
  canvas.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.x = -1;
    pointer.y = -1;
    pointer.down = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'n' || key === 'N') actions |= ACTION_END_DAY;
    else if (key === 'l' || key === 'L') actions |= ACTION_LEDGER;
    else if (key === 'p' || key === 'P' || key === 'Escape') actions |= ACTION_PAUSE;
    else if (key === 'r' || key === 'R') actions |= ACTION_RESTART;
    else if (key === 'h' || key === 'H') actions |= ACTION_HELP;
    else if (key >= '1' && key <= '5') digit = Number(key);
  });

  return {
    pointer,
    /** Actions pressed since the last read; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A build digit pressed since the last read (0 when none). */
    takeDigit() {
      const taken = digit;
      digit = 0;
      return taken;
    },
    /** Clicks since the last read; reading clears them. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
