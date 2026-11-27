// Keyboard and pointer input for a runner. Jump is a one-shot press — the turkey jumps
// once per press, so holding the key down does not keep jumping and the player has to
// time it. Slide is a held state read every frame. Starting, restarting and pausing are
// one-shot presses too, queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A click or tap jumps when
// the game is running and confirms on the menus.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let jumpQueued = false;
  let slideHeld = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      if (!event.repeat) jumpQueued = true;
      if (CONFIRM.has(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    } else if (SLIDE.has(event.code)) {
      slideHeld = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SLIDE.has(event.code)) slideHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    slideHeld = false;
  });
  target.addEventListener('pointerdown', () => {
    jumpQueued = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /**
     * True once for each jump press (a key press or a tap), then false until the next
     * one. The loop reads it once per step, so a press is spent by the first step that
     * takes it and never fires twice.
     */
    takeJump() {
      const queued = jumpQueued;
      jumpQueued = false;
      return queued;
    },
    /** True while the slide key is held down. */
    sliding() {
      return slideHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
