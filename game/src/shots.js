// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world for a fixed number of turns, steered by
// an autopilot that walks the same paths a careful player would — tablet, gear,
// quest, then the trailhead home — so every frame is what a short game really
// looks like, and the same seed always gives the same frame.

import { FOES } from './config.js';
import { actEat, actLure, actTorch, adjacentFoes, findPath, foeAt, hasGear, regionAt, stepMove, stepWait, walkable } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * The autopilot's errands, recomputed every turn from what is still undone:
 * the clue, the gear the quest needs, the other gear, the quest itself, then
 * home — but home only once the quest is done. A way shut for now (no rope
 * yet, a creature in the gate) is tried again later, never dropped for good.
 */
function candidates(world) {
  const list = [];
  if (!world.tabletRead) list.push({ x: world.tablet.x, y: world.tablet.y, what: 'clue' });
  const need = world.caches.find((c) => c.gear === world.quest.needGear && !c.taken);
  if (need) list.push({ x: need.x, y: need.y, what: `gear:${need.gear}` });
  for (const gear of ['rope', 'pick', 'lantern', 'crampons', 'torch', 'charm']) {
    const cache = world.caches.find((c) => c.gear === gear && !c.taken);
    if (cache) list.push({ x: cache.x, y: cache.y, what: `gear:${gear}` });
  }
  for (const cache of world.caches.filter((c) => c.gear === 'rations' && !c.taken)) {
    list.push({ x: cache.x, y: cache.y, what: 'gear:rations' });
  }
  if (!world.questDone) {
    if (world.quest.id === 'relic' && world.questTarget) {
      list.push({ x: world.questTarget.x, y: world.questTarget.y, what: 'relic' });
    } else if (world.quest.id === 'curse') {
      list.push({ x: world.shrine.x, y: world.shrine.y, what: 'shrine' });
    } else if (world.quest.id === 'beast') {
      // Hunt the beast where it stands now, not where its lair was: it moves.
      const beast = world.foes.find((f) => f.kind === 'beast');
      if (beast) list.push({ x: beast.x, y: beast.y, what: 'beast' });
    }
  }
  if (world.questDone) list.push({ x: world.start.x, y: world.start.y, what: 'home' });
  return list;
}

/**
 * One autopilot turn toward the nearest reachable errand. It fights a creature
 * that blocks the path, lures when hurt and outnumbered, eats when hurt and
 * safe, and waits to mend when nothing is near — the same choices the panel
 * offers a player. Returns false when there is nothing left to do.
 */
function autopilotTurn(world, memory) {
  if (world.outcome) return false;
  const p = world.player;
  const near = adjacentFoes(world);
  if (near.length > 0) {
    // Hurt and outnumbered: lure them away with a ration.
    if (p.hp <= 8 && world.rations > 0 && near.length >= 2) {
      actLure(world);
      return true;
    }
    // Hurt: mend first, while the way is still open.
    if (p.hp <= 8 && world.rations > 0) {
      actEat(world);
      return true;
    }
    // A wraith next to you fears the torch: scare it off.
    const wraith = near.find((f) => f.kind === 'wraith');
    if (wraith && hasGear(world, 'torch')) {
      actTorch(world);
      return true;
    }
    // A bump is a strike: clear the creature in the way.
    const foe = near[0];
    stepMove(world, foe.x - p.x, foe.y - p.y);
    return true;
  }
  if (p.hp <= 8 && world.rations > 0) {
    actEat(world);
    return true;
  }
  // Walk the nearest reachable errand.
  for (const errand of candidates(world)) {
    if (p.x === errand.x && p.y === errand.y) continue;
    const path = findPath(world, errand.x, errand.y);
    if (!path || path.length === 0) continue;
    stepMove(world, path[0].dx, path[0].dy);
    memory.waits = 0;
    return true;
  }
  // Nothing is reachable right now: wait for the creatures to move on. If
  // waiting does not open a way, step aside at random to unstick the climb.
  memory.waits += 1;
  if (memory.waits > 5) {
    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    for (const d of dirs) {
      if (!walkable(world, world.player.x + d.x, world.player.y + d.y)) continue;
      if (foeAt(world, world.player.x + d.x, world.player.y + d.y)) continue;
      stepMove(world, d.x, d.y);
      memory.waits = 0;
      return true;
    }
  }
  stepWait(world);
  return true;
}

/** Run the autopilot until `stop` says so, or the run ends, or `limit` turns pass. */
function runAutopilot(world, limit, stop) {
  const memory = { waits: 0 };
  for (let turn = 0; turn < limit; turn += 1) {
    if (world.outcome) break;
    if (stop && stop(world)) break;
    if (!autopilotTurn(world, memory)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - start: the title over the fresh pass, seed 1.
 * - play: mid-climb, next to a creature, the tactical choice on screen.
 * - return: the quest done, the pass changed behind the adventurer.
 * - end: the run's end, with its outcome.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    runAutopilot(world, 400, (w) => adjacentFoes(w).length > 0 && w.turns > 10);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'return') {
    runAutopilot(world, 1200, (w) => w.questDone && w.lastChange !== null && regionAt(w.player.x, w.player.y) < w.maxRegion);
    // If the pass never changed on the way home (a short climb), keep walking
    // until the adventurer is back in a lower region after the quest.
    if (!world.questDone || world.lastChange === null) {
      runAutopilot(world, 600, (w) => w.questDone && regionAt(w.player.x, w.player.y) <= 2);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runAutopilot(world, 2500, () => false);
    return { screen: SCREEN_OVER, best: world.score };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
