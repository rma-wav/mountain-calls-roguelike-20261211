// Boot and the one loop: the game is turn-based, so the loop only redraws when
// something changed — a key press, a creature's move, a screen change. The world
// advances one turn per step, and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { actEat, actLure, actTorch, createWorld, stepMove, stepWait } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let dirty = true;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each turn's news.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    dirty = true;
    announce(`Playing. Quest: ${world.quest.verb}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(world.outcome === 'won'
      ? `Quest complete. Score ${world.score}. Best ${best}.`
      : `You fell. Score ${world.score}. Best ${best}.`);
    dirty = true;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_OVER) window.location.reload();
      else startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      dirty = true;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      dirty = true;
      announce('Playing.');
    }
  }

  function handleTurns() {
    if (screen !== SCREEN_PLAY || world.outcome) return;
    for (const step of input.takeSteps()) {
      if (world.outcome) break;
      stepMove(world, step[0], step[1]);
      dirty = true;
    }
    for (const tactic of input.takeTactics()) {
      if (world.outcome) break;
      if (tactic === 'lure') actLure(world);
      else if (tactic === 'torch') actTorch(world);
      else if (tactic === 'eat') actEat(world);
      else if (tactic === 'wait') stepWait(world);
      dirty = true;
    }
    if (world.outcome) endGame();
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    handleTurns();
    if (dirty) {
      renderer.draw(world, screen, best);
      dirty = false;
    }
  }

  // Leaving the tab pauses a running game rather than letting the mountain wait unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      dirty = true;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or click to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
