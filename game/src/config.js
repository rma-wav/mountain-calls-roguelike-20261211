// Every tuning number, name and colour in one place. The map is a fixed 78x36
// grid of ASCII tiles, split into nine regions in a 3x3 grid; the renderer draws
// it on a 1280x800 canvas, so no rule below depends on the screen size.

export const MAP = { width: 78, height: 36 };
export const REGION = { cols: 3, rows: 3, width: 24, height: 10 };

// The nine regions, in reading order: row 0 is the foot of the mountain, row 2
// is the summit. Each has a name, a theme that shapes its terrain, and a short
// line the panel shows when the adventurer stands in it.
export const REGIONS = [
  { name: 'Trailhead Meadow', theme: 'meadow', line: 'The trail starts here, among the last wildflowers.' },
  { name: 'Pinewood Steps', theme: 'pine', line: 'Old pines lean over the path. Something rustles.' },
  { name: 'Scree Slope', theme: 'scree', line: 'Loose stone underfoot. Watch the ridgeline.' },
  { name: 'Goat Track', theme: 'scree', line: 'A narrow track, worn by hooves, not boots.' },
  { name: 'Gloam Cavern', theme: 'cavern', line: 'Darkness swallows the trail. A lantern would help.' },
  { name: 'Tarn of Echoes', theme: 'tarn', line: 'Cold water mirrors the sky. Voices, almost.' },
  { name: 'Shrine Terrace', theme: 'shrine', line: 'Prayer flags snap in the wind. The air feels watched.' },
  { name: 'Snowfield', theme: 'snow', line: 'White to the horizon. Without crampons, no step holds.' },
  { name: 'The Summit', theme: 'summit', line: 'The mountain\'s crown. The quest ends here.' },
];

// One quest per seed, exactly one. Each names its target, the gear that gates it
// and the tile the adventurer must reach or the creature that must be driven out.
export const QUESTS = [
  {
    id: 'relic',
    verb: 'Recover the Sun Relic',
    target: 'the Sun Relic, lost on the Summit',
    targetRegion: 8,
    needGear: 'rope',
    needText: 'a rope to cross the icefall',
    doneText: 'You lift the Sun Relic. It is warm as a held coal.',
  },
  {
    id: 'curse',
    verb: 'Break the Curse of the Hollow Bell',
    target: 'the shrine on the Shrine Terrace',
    targetRegion: 6,
    needGear: 'charm',
    needText: 'a rowan charm to face the shrine',
    doneText: 'The bell rings once, clear, and the curse lets go.',
  },
  {
    id: 'beast',
    verb: 'Drive out the Beast of the High Tarn',
    target: 'the beast that haunts the Summit',
    targetRegion: 8,
    needGear: 'torch',
    needText: 'a torch — the beast fears open flame',
    doneText: 'The beast turns, howls, and is gone down the far slope.',
  },
];

// Gear found in caches around the pass. Each one opens a way that is shut without it.
export const GEAR = {
  rope: { name: 'Rope', glyph: 'R', text: 'cross icefalls and the chasm gate' },
  lantern: { name: 'Lantern', glyph: 'L', text: 'see in the Gloam Cavern' },
  crampons: { name: 'Crampons', glyph: 'C', text: 'walk the Snowfield' },
  charm: { name: 'Rowan Charm', glyph: 'H', text: 'face the shrine unharmed' },
  torch: { name: 'Torch', glyph: 'T', text: 'scare wraiths, drive out the beast' },
  pick: { name: "Climber's Pick", glyph: 'P', text: '+1 damage when you strike' },
  rations: { name: 'Rations', glyph: 'F', text: 'lure beasts, or eat to mend (press E)' },
};

// The creatures of the pass. Ordinary encounters, not bosses: a crag cat, a frost
// mite, a stone wraith. The beast is the quest creature, not a random spawn.
export const FOES = {
  cat: { name: 'crag cat', glyph: 'c', hp: 4, dmg: 1, score: 10 },
  mite: { name: 'frost mite', glyph: 'm', hp: 2, dmg: 1, score: 5 },
  wraith: { name: 'stone wraith', glyph: 'W', hp: 5, dmg: 2, score: 20, fearsTorch: true },
  beast: { name: 'the Beast', glyph: 'B', hp: 10, dmg: 3, score: 100 },
};

export const PLAYER = { hp: 16, damage: 3, sight: 8 };

export const TILE = {
  wall: '#',
  floor: '.',
  scree: ',',
  snow: '*',
  ice: '^',
  stream: '~',
  pine: 'T',
  shrine: 'S',
  tablet: '!',
  cache: '+',
  relic: 'R',
  trailhead: 'E',
};

export const PALETTE = {
  backdrop: '#0b0e13',
  panel: '#12161f',
  panelEdge: '#2a3242',
  text: '#e8e4d8',
  muted: '#8b93a3',
  gold: '#f2c94c',
  trail: '#c9a86a',
  rock: '#6b7280',
  rockDark: '#3a4150',
  scree: '#7a6a4f',
  snow: '#dfe9f5',
  ice: '#7fd4e6',
  stream: '#4f9fd8',
  pine: '#5da864',
  shrine: '#e8b4d8',
  tablet: '#e8e4d8',
  cache: '#4fc3f7',
  relic: '#ffd94d',
  player: '#ffd94d',
  foe: '#e5534b',
  beast: '#ff6b4a',
  logGood: '#8fd694',
  logBad: '#ff8a7a',
  logInfo: '#9db4d4',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'mountain-calls.best';
