// Keyboard input for a turn-based roguelike. Moves are one-shot key presses
// (arrow keys, WASD or vi keys), never held: each press is one turn, queued as a
// step and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Tactical keys (lure, torch, eat, wait) are queued
// the same way, and Space/Enter confirms on the title and end screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = new Map([
  ['ArrowUp', [0, -1]], ['KeyW', [0, -1]], ['KeyK', [0, -1]],
  ['ArrowDown', [0, 1]], ['KeyS', [0, 1]], ['KeyJ', [0, 1]],
  ['ArrowLeft', [-1, 0]], ['KeyA', [-1, 0]], ['KeyH', [-1, 0]],
  ['ArrowRight', [1, 0]], ['KeyD', [1, 0]], ['KeyL', [1, 0]],
  ['KeyY', [-1, -1]], ['KeyU', [1, -1]], ['KeyB', [-1, 1]], ['KeyN', [1, 1]],
]);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let steps = [];
  let tactics = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES.has(event.code)) {
      // L is vi-right on the map; lure is Shift+L, so the two never collide.
      if (event.code === 'KeyL' && event.shiftKey) tactics.push('lure');
      else steps.push(MOVES.get(event.code));
    } else if (event.code === 'KeyT') tactics.push('torch');
    else if (event.code === 'KeyE') tactics.push('eat');
    else if (event.code === 'Period') tactics.push('wait');
    else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing is held,
  // so there is nothing to let go of.
  window.addEventListener('blur', () => {
    steps = [];
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The queued steps since the last call, in order. */
    takeSteps() {
      const taken = steps;
      steps = [];
      return taken;
    },
    /** The queued tactical actions since the last call, in order. */
    takeTactics() {
      const taken = tactics;
      tactics = [];
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
