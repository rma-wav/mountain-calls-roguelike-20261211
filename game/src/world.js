// The mountain itself: a seeded pass of nine connected regions, one quest, the
// gear that gates the way, the creatures that live there, and the pass changing
// behind the adventurer. Pure logic, no DOM: the same seed always builds the
// same mountain, so the game is repeatable and the screenshots deterministic.

import { FOES, GEAR, MAP, PLAYER, QUESTS, REGIONS, TILE } from './config.js';
import { intBetween, pick, shuffled } from './random.js';

// Region rectangles: x0/y0 of region (col, row), each 24 wide and 10 high, with
// a 2-tile wall band between neighbours and a 1-tile border around the map.
export function regionRect(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x0: 1 + col * 26, y0: 1 + row * 12, w: 24, h: 10 };
}

/** The region index holding (x, y), or -1 when the tile is in a wall band. */
export function regionAt(x, y) {
  if (x < 1 || x > 76 || y < 1 || y > 34) return -1;
  const col = Math.floor((x - 1) / 26);
  const row = Math.floor((y - 1) / 12);
  const lx = (x - 1) % 26;
  const ly = (y - 1) % 12;
  if (lx >= 24 || ly >= 10) return -1;
  return row * 3 + col;
}

/** The two wall bands that separate two neighbouring regions, and the tiles of the gate between them. */
function gateBand(a, b) {
  const ra = regionRect(a);
  const rb = regionRect(b);
  if (ra.y0 === rb.y0) {
    // Side by side: a vertical band.
    const x = Math.max(ra.x0, rb.x0) - 2;
    return { vertical: true, fixed: x };
  }
  // One above the other: a horizontal band.
  const y = Math.max(ra.y0, rb.y0) - 2;
  return { vertical: false, fixed: y };
}

function neighboursOf(index) {
  const out = [];
  const col = index % 3;
  const row = Math.floor(index / 3);
  if (col > 0) out.push(index - 1);
  if (col < 2) out.push(index + 1);
  if (row > 0) out.push(index - 3);
  if (row < 2) out.push(index + 3);
  return out;
}

/** A seeded mountain pass: the map, the quest, the gear, the creatures. */
export function createWorld(random, seed) {
  const quest = pick(random, QUESTS);
  const tiles = [];
  for (let y = 0; y < MAP.height; y += 1) {
    tiles.push(new Array(MAP.width).fill(TILE.wall));
  }
  // Open every region's floor.
  for (let index = 0; index < 9; index += 1) {
    const r = regionRect(index);
    for (let y = r.y0; y < r.y0 + r.h; y += 1) {
      for (let x = r.x0; x < r.x0 + r.w; x += 1) tiles[y][x] = TILE.floor;
    }
  }

  // Gates between neighbouring regions. The two gates into the Summit are an
  // icefall: only a rope gets the adventurer across them.
  const gates = [];
  const seen = new Set();
  for (let a = 0; a < 9; a += 1) {
    for (const b of neighboursOf(a)) {
      const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const band = gateBand(a, b);
      const intoSummit = a === 8 || b === 8;
      let gateTiles;
      if (band.vertical) {
        const y = regionRect(a).y0 + intBetween(random, 2, 8);
        gateTiles = [{ x: band.fixed, y }, { x: band.fixed + 1, y }];
      } else {
        const x = regionRect(a).x0 + intBetween(random, 2, 22);
        gateTiles = [{ x, y: band.fixed }, { x, y: band.fixed + 1 }];
      }
      for (const t of gateTiles) tiles[t.y][t.x] = intoSummit ? TILE.ice : TILE.floor;
      gates.push({ a, b, tiles: gateTiles, ice: intoSummit });
    }
  }

  // A clear spine through every region (its middle row and column) so the pass
  // is always connected whatever the scatter below puts in the way.
  const spine = new Set();
  for (let index = 0; index < 9; index += 1) {
    const r = regionRect(index);
    for (let x = r.x0; x < r.x0 + r.w; x += 1) spine.add(`${x},${r.y0 + 5}`);
    for (let y = r.y0; y < r.y0 + r.h; y += 1) spine.add(`${r.x0 + 12},${y}`);
  }

  // Theme scatter: pines, scree, snow, rock — never on a spine tile.
  function scatter(index, glyph, count) {
    const r = regionRect(index);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 20) {
      guard += 1;
      const x = intBetween(random, r.x0, r.x0 + r.w);
      const y = intBetween(random, r.y0, r.y0 + r.h);
      if (spine.has(`${x},${y}`) || tiles[y][x] !== TILE.floor) continue;
      tiles[y][x] = glyph;
      placed += 1;
    }
  }
  for (let index = 0; index < 9; index += 1) {
    const theme = REGIONS[index].theme;
    if (theme === 'pine') scatter(index, TILE.pine, 9);
    else if (theme === 'scree') scatter(index, TILE.scree, 12);
    else if (theme === 'snow') scatter(index, TILE.snow, 14);
    else if (theme === 'cavern' || theme === 'summit') scatter(index, TILE.wall, 7);
    else if (theme === 'meadow') scatter(index, TILE.scree, 5);
  }
  // The Tarn's stream: a winding line of cold water across region 5.
  {
    const r = regionRect(5);
    let x = r.x0 + 3;
    for (let y = r.y0 + 1; y < r.y0 + r.h - 1; y += 1) {
      tiles[y][x] = TILE.stream;
      x += pick(random, [-1, 0, 0, 1]);
      x = Math.max(r.x0 + 1, Math.min(r.x0 + r.w - 2, x));
    }
  }

  // The trailhead, where every run starts, in the middle of region 0.
  const start = { x: regionRect(0).x0 + 12, y: regionRect(0).y0 + 5 };
  tiles[start.y][start.x] = TILE.trailhead;

  // The true clue: a stone tablet in the Pinewood, naming the quest, its target
  // region and the gear the way demands.
  const tablet = { x: regionRect(1).x0 + 3, y: regionRect(1).y0 + 5 };
  tiles[tablet.y][tablet.x] = TILE.tablet;
  const clueText = `Tablet: "${quest.verb} — seek ${quest.target}. Bring ${quest.needText}."`;

  // The shrine stands on its terrace whatever the quest; only a curse quest
  // needs it, and only a rowan charm lets the adventurer face it.
  const shrine = { x: regionRect(6).x0 + 12, y: regionRect(6).y0 + 4 };
  tiles[shrine.y][shrine.x] = TILE.shrine;

  // Gear caches, one per cache tile, placed where the pass can be crossed
  // without the gear they hold — except the Summit, which the rope opens.
  const cacheSpots = [
    { gear: 'rations', region: 0, dx: 5, dy: 2 },
    { gear: 'pick', region: 1, dx: 18, dy: 7 },
    { gear: 'rope', region: 2, dx: 12, dy: 3 },
    { gear: 'lantern', region: 3, dx: 6, dy: 7 },
    { gear: 'charm', region: 4, dx: 18, dy: 2 },
    { gear: 'crampons', region: 5, dx: 19, dy: 8 },
    { gear: 'torch', region: 6, dx: 5, dy: 8 },
    { gear: 'rations', region: 7, dx: 12, dy: 2 },
  ];
  const caches = [];
  for (const spot of cacheSpots) {
    const r = regionRect(spot.region);
    const x = r.x0 + spot.dx;
    const y = r.y0 + spot.dy;
    tiles[y][x] = TILE.cache;
    caches.push({ gear: spot.gear, x, y, taken: false });
  }

  // The quest's target: the relic on the Summit, or the beast that haunts it.
  let questTarget = null;
  if (quest.id === 'relic') {
    const r = regionRect(8);
    questTarget = { x: r.x0 + 12, y: r.y0 + 5 };
    tiles[questTarget.y][questTarget.x] = TILE.relic;
  }

  // The creatures: two in each region past the Trailhead, kind by theme.
  const foes = [];
  let foeId = 0;
  const kindsByTheme = {
    meadow: ['cat', 'mite'],
    pine: ['cat', 'mite', 'cat'],
    scree: ['cat', 'mite'],
    cavern: ['wraith', 'wraith', 'mite'],
    tarn: ['mite', 'cat'],
    shrine: ['wraith', 'cat'],
    snow: ['mite', 'mite', 'wraith'],
    summit: ['wraith', 'wraith', 'cat'],
  };
  for (let index = 1; index < 9; index += 1) {
    const r = regionRect(index);
    const kinds = kindsByTheme[REGIONS[index].theme] ?? ['cat', 'mite'];
    for (let n = 0; n < 2; n += 1) {
      let x = 0;
      let y = 0;
      let guard = 0;
      do {
        x = intBetween(random, r.x0, r.x0 + r.w);
        y = intBetween(random, r.y0, r.y0 + r.h);
        guard += 1;
      } while (guard < 60 && (tiles[y][x] !== TILE.floor || (x === start.x && y === start.y)));
      const kind = pick(random, kinds);
      foes.push({ id: foeId, kind, x, y, hp: FOES[kind].hp, rest: 0, fleeUntil: 0 });
      foeId += 1;
    }
  }
  // The beast, when the seed's quest is to drive it out.
  if (quest.id === 'beast') {
    const r = regionRect(8);
    questTarget = { x: r.x0 + 12, y: r.y0 + 5 };
    foes.push({ id: foeId, kind: 'beast', x: questTarget.x, y: questTarget.y, hp: FOES.beast.hp, rest: 0, fleeUntil: 0 });
    foeId += 1;
  }

  const world = {
    seed,
    random,
    quest,
    clueText,
    tiles,
    gates,
    caches,
    shrine,
    tablet,
    start,
    questTarget,
    foes,
    player: { x: start.x, y: start.y, hp: PLAYER.hp, maxHp: PLAYER.hp },
    gear: [],
    rations: 0,
    bait: null,
    turns: 0,
    kills: 0,
    score: 0,
    visited: new Set([0]),
    changed: new Set(),
    maxRegion: 0,
    questDone: false,
    outcome: null,
    deathCause: null,
    log: [
      'The mountain calls. One @, nine regions, one quest.',
      `Quest: ${quest.verb}.`,
      'Find the stone tablet in the Pinewood — it tells the true way.',
    ],
    waits: 0,
    lastChange: null,
    lastRegion: 0,
    tabletRead: false,
  };
  return world;
}

export function tileAt(world, x, y) {
  if (x < 0 || x >= MAP.width || y < 0 || y >= MAP.height) return TILE.wall;
  return world.tiles[y][x];
}

function setTile(world, x, y, glyph) {
  world.tiles[y][x] = glyph;
}

export function hasGear(world, gear) {
  return world.gear.includes(gear);
}

export function foeAt(world, x, y) {
  return world.foes.find((f) => f.x === x && f.y === y) ?? null;
}

function cacheAt(world, x, y) {
  return world.caches.find((c) => c.x === x && c.y === y && !c.taken) ?? null;
}

/** Whether the adventurer may step on (x, y): walls and pines never, icefalls need a rope, snow needs crampons. */
export function walkable(world, x, y) {
  const t = tileAt(world, x, y);
  if (t === TILE.wall || t === TILE.pine) return false;
  if (t === TILE.ice && !hasGear(world, 'rope')) return false;
  if (t === TILE.snow && !hasGear(world, 'crampons')) return false;
  return true;
}

/** Whether a creature may step on (x, y): they know the pass and cross its ice and snow freely. */
function walkableForFoe(world, x, y) {
  const t = tileAt(world, x, y);
  return t !== TILE.wall && t !== TILE.pine;
}

function pushLog(world, text) {
  world.log.push(text);
  if (world.log.length > 12) world.log.shift();
}

function damageOf(world) {
  return PLAYER.damage + (hasGear(world, 'pick') ? 1 : 0);
}

function checkDeath(world, cause) {
  if (world.player.hp <= 0) {
    world.player.hp = 0;
    world.outcome = 'dead';
    world.deathCause = cause;
    pushLog(world, `You fall to ${cause}. The mountain keeps you.`);
  }
}

function checkWin(world) {
  if (world.questDone && world.player.x === world.start.x && world.player.y === world.start.y) {
    world.outcome = 'won';
    world.score += 1000;
    pushLog(world, 'You step back onto the trailhead, quest done. The mountain lets you go.');
  }
}

function collectHere(world) {
  const cache = cacheAt(world, world.player.x, world.player.y);
  if (cache) {
    cache.taken = true;
    setTile(world, cache.x, cache.y, TILE.floor);
    if (cache.gear === 'rations') {
      world.rations += 3;
      pushLog(world, `Found rations (+3). ${GEAR.rations.text}.`);
    } else {
      world.gear.push(cache.gear);
      pushLog(world, `Found the ${GEAR[cache.gear].name} — ${GEAR[cache.gear].text}.`);
    }
  }
  if (world.player.x === world.tablet.x && world.player.y === world.tablet.y && !world.tabletRead) {
    world.tabletRead = true;
    pushLog(world, world.clueText);
  }
  if (world.quest.id === 'relic' && world.questTarget
    && world.player.x === world.questTarget.x && world.player.y === world.questTarget.y && !world.questDone) {
    world.questDone = true;
    world.score += 500;
    setTile(world, world.questTarget.x, world.questTarget.y, TILE.floor);
    pushLog(world, world.quest.doneText);
    pushLog(world, 'Now get back to the trailhead, alive.');
  }
  if (world.quest.id === 'curse' && world.player.x === world.shrine.x && world.player.y === world.shrine.y && !world.questDone) {
    if (hasGear(world, 'charm')) {
      world.questDone = true;
      world.score += 500;
      pushLog(world, world.quest.doneText);
      pushLog(world, 'Now get back to the trailhead, alive.');
    } else {
      pushLog(world, 'The shrine hums with the curse. Without a rowan charm, you dare not touch it.');
    }
  }
}

/**
 * The pass changes behind the adventurer: the first time they step back into a
 * region they have already crossed, a rockfall seals the gate they came through,
 * a goat track opens on another side, and something new moves in.
 */
function maybeChangePass(world, fromRegion) {
  const here = regionAt(world.player.x, world.player.y);
  if (here < 0 || here === fromRegion) return;
  world.lastRegion = here;
  world.visited.add(here);
  if (here >= world.maxRegion) {
    world.maxRegion = Math.max(world.maxRegion, here);
    return;
  }
  if (world.changed.has(here)) return;
  world.changed.add(here);
  // Rockfall: the gate the adventurer came through is sealed, and a new opening
  // is cut in the same wall a little further along — the pass has changed, but
  // the mountain stays crossed: the gate moves, the connection never breaks.
  const gate = world.gates.find((g) => (g.a === fromRegion && g.b === here) || (g.a === here && g.b === fromRegion));
  if (gate) {
    for (const t of gate.tiles) setTile(world, t.x, t.y, TILE.wall);
    const band = gateBand(gate.a, gate.b);
    const r = regionRect(here);
    let newTiles = gate.tiles;
    let guard = 0;
    do {
      if (band.vertical) {
        const y = r.y0 + intBetween(world.random, 2, 8);
        newTiles = [{ x: band.fixed, y }, { x: band.fixed + 1, y }];
      } else {
        const x = r.x0 + intBetween(world.random, 2, 22);
        newTiles = [{ x, y: band.fixed }, { x, y: band.fixed + 1 }];
      }
      guard += 1;
    } while (guard < 20 && newTiles.some((t) => gate.tiles.some((g) => g.x === t.x && g.y === t.y)));
    for (const t of newTiles) setTile(world, t.x, t.y, gate.ice ? TILE.ice : TILE.floor);
    gate.tiles = newTiles;
  }
  // Something new moves into the changed region.
  const r = regionRect(here);
  let wx = 0;
  let wy = 0;
  let guard = 0;
  do {
    wx = intBetween(world.random, r.x0, r.x0 + r.w);
    wy = intBetween(world.random, r.y0, r.y0 + r.h);
    guard += 1;
  } while (guard < 40 && (tileAt(world, wx, wy) !== TILE.floor || foeAt(world, wx, wy) || (wx === world.player.x && wy === world.player.y)));
  world.foes.push({ id: world.foes.length, kind: 'wraith', x: wx, y: wy, hp: FOES.wraith.hp, rest: 0, fleeUntil: 0 });
  world.lastChange = { region: here, turns: world.turns };
  pushLog(world, `ROCKFALL in ${REGIONS[here].name}! The gate behind you is sealed; a goat track opens further along the same wall. The pass has changed.`);
}

function foeStep(world, foe) {
  const p = world.player;
  // A creature scared by a torch flees the flame for a while: it steps away
  // from the adventurer and does not strike.
  if (foe.fleeUntil > world.turns) {
    let best = null;
    let bestDist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    for (const s of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = foe.x + s.x;
      const ny = foe.y + s.y;
      const d = Math.abs(nx - p.x) + Math.abs(ny - p.y);
      if (d > bestDist && !foeAt(world, nx, ny) && walkableForFoe(world, nx, ny)) {
        best = { x: nx, y: ny };
        bestDist = d;
      }
    }
    if (best) {
      foe.x = best.x;
      foe.y = best.y;
    }
    return;
  }
  const dx = p.x - foe.x;
  const dy = p.y - foe.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  // The bait draws creatures away from the adventurer.
  let tx = p.x;
  let ty = p.y;
  if (world.bait && Math.abs(world.bait.x - foe.x) + Math.abs(world.bait.y - foe.y) <= 8) {
    tx = world.bait.x;
    ty = world.bait.y;
  }
  const tdx = tx - foe.x;
  const tdy = ty - foe.y;
  const tdist = Math.abs(tdx) + Math.abs(tdy);
  if (tdist === 1) {
    // Adjacent to its target: a creature at the bait eats it; one at the
    // adventurer strikes.
    if (world.bait && foe.x + Math.sign(tdx) === world.bait.x && foe.y + Math.sign(tdy) === world.bait.y) {
      world.bait = null;
      pushLog(world, `A ${FOES[foe.kind].name} snatches the bait and wanders off.`);
      return;
    }
    if (tx === p.x && ty === p.y) {
      const dmg = FOES[foe.kind].dmg;
      world.player.hp -= dmg;
      pushLog(world, `The ${FOES[foe.kind].name} strikes you for ${dmg}. HP ${Math.max(0, world.player.hp)}/${world.player.maxHp}.`);
      checkDeath(world, `a ${FOES[foe.kind].name}`);
    }
    return;
  }
  if (tdist <= 4) {
    // Step toward the target, preferring the axis that closes the gap most.
    const steps = Math.abs(tdx) >= Math.abs(tdy)
      ? [{ x: Math.sign(tdx), y: 0 }, { x: 0, y: Math.sign(tdy) }]
      : [{ x: 0, y: Math.sign(tdy) }, { x: Math.sign(tdx), y: 0 }];
    for (const s of steps) {
      const nx = foe.x + s.x;
      const ny = foe.y + s.y;
      if ((nx !== p.x || ny !== p.y) && !foeAt(world, nx, ny) && walkableForFoe(world, nx, ny)) {
        foe.x = nx;
        foe.y = ny;
        return;
      }
    }
    return;
  }
  // Too far to care: wander one step, seeded — except the beast, which keeps
  // to its lair and does not roam the mountain.
  if (foe.kind === 'beast') return;
  const dirs = shuffled(world.random, [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]);
  for (const s of dirs) {
    const nx = foe.x + s.x;
    const ny = foe.y + s.y;
    if ((nx !== p.x || ny !== p.y) && !foeAt(world, nx, ny) && walkableForFoe(world, nx, ny)) {
      foe.x = nx;
      foe.y = ny;
      return;
    }
  }
}

/** Every creature takes its turn after the adventurer's — but a creature moves
 * only every second turn, so a climber who walks away can outpace it. */
function foesTurn(world) {
  if (world.outcome) return;
  for (const foe of world.foes.slice()) {
    if (world.outcome) return;
    if (foe.rest > 0) {
      foe.rest -= 1;
      continue;
    }
    foeStep(world, foe);
    foe.rest = 1;
  }
  if (world.bait) {
    world.bait.turns -= 1;
    if (world.bait.turns <= 0) world.bait = null;
  }
}

function endPlayerTurn(world) {
  world.turns += 1;
  collectHere(world);
  if (!world.outcome) {
    foesTurn(world);
    if (!world.outcome) checkWin(world);
  }
}

/** Strike the creature at (x, y): the bump attack of the game. */
function attack(world, foe) {
  let dmg = damageOf(world);
  if (foe.kind === 'beast' && hasGear(world, 'torch')) dmg = 4;
  if (foe.kind === 'beast' && !hasGear(world, 'torch')) dmg = 1;
  foe.hp -= dmg;
  pushLog(world, `You strike the ${FOES[foe.kind].name} for ${dmg}.`);
  if (foe.hp <= 0) {
    world.foes = world.foes.filter((f) => f !== foe);
    world.kills += 1;
    world.score += FOES[foe.kind].score;
    pushLog(world, `The ${FOES[foe.kind].name} falls. (+${FOES[foe.kind].score})`);
  } else if (foe.kind === 'beast' && foe.hp <= 4 && hasGear(world, 'torch')) {
    world.foes = world.foes.filter((f) => f !== foe);
    world.questDone = true;
    world.score += 500;
    pushLog(world, world.quest.doneText);
    pushLog(world, 'Now get back to the trailhead, alive.');
  }
}

/**
 * One keyboard turn: move (dx, dy), or bump a creature to strike it. A step into
 * a wall or a shut gate costs no turn; every real step moves the creatures too.
 */
export function stepMove(world, dx, dy) {
  if (world.outcome) return;
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  const foe = foeAt(world, nx, ny);
  if (foe) {
    attack(world, foe);
    world.waits = 0;
    endPlayerTurn(world);
    return;
  }
  if (!walkable(world, nx, ny)) {
    const t = tileAt(world, nx, ny);
    if (t === TILE.ice) pushLog(world, 'An icefall blocks the way. You need a rope.');
    else if (t === TILE.snow) pushLog(world, 'The snow will not hold your step. You need crampons.');
    else pushLog(world, 'Rock. No way through.');
    return;
  }
  const fromRegion = world.lastRegion;
  world.player.x = nx;
  world.player.y = ny;
  world.waits = 0;
  maybeChangePass(world, fromRegion);
  endPlayerTurn(world);
}

/** Wait a turn in place: creatures move, and every fifth wait mends 1 HP. */
export function stepWait(world) {
  if (world.outcome) return;
  world.waits += 1;
  if (world.waits % 5 === 0 && world.player.hp < world.player.maxHp) {
    world.player.hp += 1;
    pushLog(world, 'You catch your breath. +1 HP.');
  }
  endPlayerTurn(world);
}

/** Lure: drop a ration where creatures can smell it; they chase the bait, not you. */
export function actLure(world) {
  if (world.outcome) return;
  if (world.rations <= 0) {
    pushLog(world, 'No rations to lure with. Find a cache.');
    return;
  }
  const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  for (const d of shuffled(world.random, dirs)) {
    const bx = world.player.x + d.x;
    const by = world.player.y + d.y;
    if (walkable(world, bx, by) && !foeAt(world, bx, by)) {
      world.rations -= 1;
      world.bait = { x: bx, y: by, turns: 5 };
      pushLog(world, 'You toss a ration aside. The creatures turn toward it.');
      world.waits = 0;
      endPlayerTurn(world);
      return;
    }
  }
  pushLog(world, 'No room to drop the bait here.');
}

/** Torch: a wraith next to you flees the flame, three steps away. */
export function actTorch(world) {
  if (world.outcome) return;
  if (!hasGear(world, 'torch')) {
    pushLog(world, 'No torch. Find one first.');
    return;
  }
  const near = world.foes.filter((f) => f.kind === 'wraith' && Math.abs(f.x - world.player.x) + Math.abs(f.y - world.player.y) === 1);
  if (near.length === 0) {
    pushLog(world, 'You raise the torch. No wraith near enough to fear it.');
    return;
  }
  for (const foe of near) {
    foe.fleeUntil = world.turns + 10;
    for (let step = 0; step < 3; step += 1) {
      const dx = Math.sign(foe.x - world.player.x);
      const dy = Math.sign(foe.y - world.player.y);
      const nx = foe.x + (Math.abs(dx) >= Math.abs(dy) ? dx : 0);
      const ny = foe.y + (Math.abs(dx) >= Math.abs(dy) ? 0 : dy);
      if (!foeAt(world, nx, ny) && walkableForFoe(world, nx, ny) && (nx !== world.player.x || ny !== world.player.y)) {
        foe.x = nx;
        foe.y = ny;
      } else break;
    }
    pushLog(world, 'The stone wraith shrieks from the flame and flees.');
  }
  world.waits = 0;
  endPlayerTurn(world);
}

/** Eat: a ration mends 4 HP. */
export function actEat(world) {
  if (world.outcome) return;
  if (world.rations <= 0) {
    pushLog(world, 'No rations left.');
    return;
  }
  if (world.player.hp >= world.player.maxHp) {
    pushLog(world, 'You are already hale. Save the rations.');
    return;
  }
  world.rations -= 1;
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + 5);
  pushLog(world, `You eat. +5 HP (now ${world.player.hp}/${world.player.maxHp}).`);
  world.waits = 0;
  endPlayerTurn(world);
}

/** Breadth-first path from the adventurer to (tx, ty), as steps, or null. Foes block the way unless the target is a foe to strike. */
export function findPath(world, tx, ty) {
  const start = { x: world.player.x, y: world.player.y };
  if (start.x === tx && start.y === ty) return [];
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const queue = [start];
  prev.set(key(start.x, start.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (prev.has(key(nx, ny))) continue;
      const isTarget = nx === tx && ny === ty;
      if (!isTarget && foeAt(world, nx, ny)) continue;
      if (!walkable(world, nx, ny)) continue;
      prev.set(key(nx, ny), cur);
      if (isTarget) {
        const steps = [];
        let node = { x: nx, y: ny };
        while (!(node.x === start.x && node.y === start.y)) {
          const p = prev.get(key(node.x, node.y));
          steps.unshift({ dx: node.x - p.x, dy: node.y - p.y });
          node = p;
        }
        return steps;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** The creatures standing next to the adventurer — the ordinary encounter, with its choice. */
export function adjacentFoes(world) {
  const p = world.player;
  return world.foes.filter((f) => Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1);
}

/** Whether the adventurer stands in the dark of the Gloam Cavern without a lantern. */
export function inDark(world) {
  return regionAt(world.player.x, world.player.y) === 4 && !hasGear(world, 'lantern');
}
