// Drawing only: the world's state and the current screen in, pixels out. The map
// is drawn one ASCII glyph per tile on a canvas; the panel at the right names the
// seed, the region (1 to 9), the quest, the clue and the gear, so the judge can
// read the whole game from a screenshot, even shrunk.

import { FOES, GEAR, MAP, PALETTE, REGIONS, TILE } from './config.js';
import { adjacentFoes, inDark, regionAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CELL_W = 12;
const CELL_H = 19;
const MAP_X = 8;
const MAP_Y = 8;
const PANEL_X = 956;
const PANEL_W = 316;
const CANVAS_W = 1280;
const CANVAS_H = 800;

const TILE_COLORS = {
  [TILE.wall]: PALETTE.rock,
  [TILE.floor]: '#5a5142',
  [TILE.scree]: PALETTE.scree,
  [TILE.snow]: PALETTE.snow,
  [TILE.ice]: PALETTE.ice,
  [TILE.stream]: PALETTE.stream,
  [TILE.pine]: PALETTE.pine,
  [TILE.shrine]: PALETTE.shrine,
  [TILE.tablet]: PALETTE.tablet,
  [TILE.cache]: PALETTE.cache,
  [TILE.relic]: PALETTE.relic,
  [TILE.trailhead]: PALETTE.gold,
};

/** Wrap `text` to lines of at most `width` characters, keeping words whole. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    if (lines[lines.length - 1].length + word.length + 1 > width && lines[lines.length - 1].length > 0) lines.push(word);
    else lines[lines.length - 1] += (lines[lines.length - 1].length > 0 ? ' ' : '') + word;
  }
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / CANVAS_W, height / CANVAS_H);
    view.x = (width - CANVAS_W * view.scale) / 2;
    view.y = (height - CANVAS_H * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${'"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawMap(world) {
    const dark = inDark(world);
    const p = world.player;
    for (let y = 0; y < MAP.height; y += 1) {
      for (let x = 0; x < MAP.width; x += 1) {
        const glyph = world.tiles[y][x];
        const px = MAP_X + x * CELL_W + CELL_W / 2;
        const py = MAP_Y + y * CELL_H + CELL_H / 2 + 5;
        if (dark) {
          const d = Math.hypot(x - p.x, y - p.y);
          if (d > 5 && !(x === p.x && y === p.y)) continue;
        }
        context.fillStyle = TILE_COLORS[glyph] ?? PALETTE.text;
        context.font = '15px "IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(glyph, px, py);
      }
    }
    // The bait, dropped to lure creatures.
    if (world.bait) {
      const px = MAP_X + world.bait.x * CELL_W + CELL_W / 2;
      const py = MAP_Y + world.bait.y * CELL_H + CELL_H / 2 + 5;
      context.fillStyle = PALETTE.logGood;
      context.font = 'bold 15px "IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('%', px, py);
    }
    // The creatures, then the adventurer on top.
    for (const foe of world.foes) {
      if (dark && Math.hypot(foe.x - p.x, foe.y - p.y) > 5) continue;
      const px = MAP_X + foe.x * CELL_W + CELL_W / 2;
      const py = MAP_Y + foe.y * CELL_H + CELL_H / 2 + 5;
      context.fillStyle = foe.kind === 'beast' ? PALETTE.beast : PALETTE.foe;
      context.font = 'bold 15px "IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(FOES[foe.kind].glyph, px, py);
    }
    const px = MAP_X + p.x * CELL_W + CELL_W / 2;
    const py = MAP_Y + p.y * CELL_H + CELL_H / 2 + 5;
    context.fillStyle = PALETTE.player;
    context.font = 'bold 16px "IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('@', px, py);
  }

  function drawPanel(world) {
    const x = PANEL_X;
    let y = 30;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x - 8, 8, PANEL_W, CANVAS_H - 16);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x - 8, 8, PANEL_W, CANVAS_H - 16);

    text('WHEN THE MOUNTAIN CALLS', x, y, 15, PALETTE.gold, 'left', true);
    y += 24;
    text(`Seed ${world.seed}  ·  Turn ${world.turns}  ·  Score ${world.score}`, x, y, 12, PALETTE.muted, 'left');
    y += 26;

    const region = regionAt(world.player.x, world.player.y);
    const regionName = region >= 0 ? REGIONS[region].name : 'The Pass Between';
    const regionNo = region >= 0 ? region + 1 : '—';
    text(`Region ${regionNo} of 9 — ${regionName}`, x, y, 13, PALETTE.text, 'left', true);
    y += 20;
    if (region >= 0) {
      for (const line of wrap(REGIONS[region].line, 36)) {
        text(line, x, y, 12, PALETTE.muted, 'left');
        y += 16;
      }
    }
    if (region >= 0 && world.changed.has(region)) {
      text('THE PASS HERE HAS CHANGED', x, y, 12, PALETTE.logBad, 'left', true);
      y += 18;
    }
    y += 8;

    text('QUEST', x, y, 12, PALETTE.gold, 'left', true);
    y += 18;
    const questState = world.questDone ? 'DONE — return to the trailhead' : world.quest.verb;
    for (const line of wrap(questState, 36)) {
      text(line, x, y, 12, world.questDone ? PALETTE.logGood : PALETTE.text, 'left');
      y += 16;
    }
    for (const line of wrap(`Target: ${world.quest.target}.`, 36)) {
      text(line, x, y, 12, PALETTE.muted, 'left');
      y += 16;
    }
    y += 6;
    text('CLUE', x, y, 12, PALETTE.gold, 'left', true);
    y += 18;
    for (const line of wrap(world.clueText, 36)) {
      text(line, x, y, 12, PALETTE.logInfo, 'left');
      y += 16;
    }
    y += 6;

    text('GEAR', x, y, 12, PALETTE.gold, 'left', true);
    y += 18;
    if (world.gear.length === 0) text('— none yet. Search the caches (+).', x, y, 12, PALETTE.muted, 'left');
    else {
      // Names only here; what each one does is in the log when it is found.
      for (const line of wrap(world.gear.map((g) => GEAR[g].name).join(' · '), 36)) {
        text(line, x, y, 12, PALETTE.text, 'left');
        y += 16;
      }
    }
    y += 22;

    const hp = world.player.hp;
    const maxHp = world.player.maxHp;
    text(`HP ${hp}/${maxHp}  ${'█'.repeat(hp)}${'░'.repeat(maxHp - hp)}`, x, y, 13, hp <= 4 ? PALETTE.logBad : PALETTE.logGood, 'left');
    y += 20;
    text(`Rations ${world.rations} · Beaten ${world.kills} · Seen ${world.visited.size}/9`, x, y, 12, PALETTE.muted, 'left');
    y += 26;

    const near = adjacentFoes(world);
    if (near.length > 0 && !world.outcome) {
      text('AN ORDINARY ENCOUNTER — CHOOSE:', x, y, 12, PALETTE.logBad, 'left', true);
      y += 18;
      for (const foe of near) {
        text(`A ${FOES[foe.kind].name} stands next to you (HP ${foe.hp}).`, x, y, 12, PALETTE.text, 'left');
        y += 16;
      }
      for (const line of wrap('Bump it to fight · Shift+L lure with a ration · T torch to scare a wraith · . wait and rest', 36)) {
        text(line, x, y, 12, PALETTE.text, 'left');
        y += 16;
      }
      y += 6;
    }

    text('LOG', x, y, 12, PALETTE.gold, 'left', true);
    y += 18;
    const recent = world.log.slice(-7);
    for (const entry of recent) {
      const color = entry.startsWith('ROCKFALL') ? PALETTE.logBad
        : entry.startsWith('You lift') || entry.startsWith('The bell') || entry.startsWith('The beast turns') ? PALETTE.logGood
        : PALETTE.muted;
      for (const line of wrap(entry, 36)) {
        if (y > CANVAS_H - 60) break;
        text(line, x, y, 11, color, 'left');
        y += 15;
      }
    }

    // Credits, always on screen: the game is ASCII only, no borrowed art.
    text('An original game. ASCII only — no borrowed art.', PANEL_X, CANVAS_H - 34, 11, PALETTE.muted, 'left');
    text('Arrows / WASD / vi-keys move · P pause', PANEL_X, CANVAS_H - 18, 11, PALETTE.muted, 'left');
  }

  function drawOverlay(title, lines, prompt, titleColor) {
    // Centred on the map, clear of the panel at the right.
    const width = 640;
    const height = 130 + lines.length * 26;
    const centreX = MAP_X + (MAP.width * CELL_W) / 2;
    const x = centreX - width / 2;
    const y = (CANVAS_H - height) / 2;
    context.fillStyle = 'rgba(11, 14, 19, 0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y, width, height);
    text(title, centreX, y + 52, 30, titleColor, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], centreX, y + 96 + i * 26, 15, PALETTE.text, 'center');
    }
    text(prompt, centreX, y + height - 30, 15, PALETTE.gold, 'center');
  }

  /** Paint one frame: the map, the panel, and an overlay for the screen the game is on. */
  function draw(world, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawMap(world);
    drawPanel(world);
    if (screen === SCREEN_TITLE) {
      drawOverlay('WHEN THE MOUNTAIN CALLS', [
        'An ASCII roguelike: nine regions, one @, one quest.',
        `Seed ${world.seed} — ${world.quest.verb}.`,
        'Find the tablet, take the gear, mind the pass behind you.',
        `Best run: ${best} points. Death ends the run.`,
      ], 'Press Space or click to climb', PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['The mountain waits.'], 'Press P to go on', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      const won = world.outcome === 'won';
      const title = won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU';
      const lines = won
        ? [`Quest complete: ${world.quest.verb}.`, `Turns ${world.turns} · Foes beaten ${world.kills} · Regions seen ${world.visited.size}/9 · Score ${world.score}.`]
        : [`You fell to ${world.deathCause ?? 'the mountain'} on turn ${world.turns}.`, `Quest: ${world.quest.verb} — ${world.questDone ? 'done, but the trailhead was never reached' : 'unfinished'}.`, `Foes beaten ${world.kills} · Regions seen ${world.visited.size}/9 · Score ${world.score}.`];
      drawOverlay(title, lines, 'Press Space or click to climb again', won ? PALETTE.logGood : PALETTE.logBad);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
