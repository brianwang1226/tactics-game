// Ember Wardens — every tuning number and colour in one place. The playfield
// is a fixed 1280x800 logical area; the renderer scales it to the window, so
// no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

// Board: 12 columns x 8 rows, tile 62px, origin (24, 96).
export const BOARD = { cols: 12, rows: 8, tile: 62, x: 24, y: 96 };
export const PANEL = { x: 800, y: 96, w: 456, h: 496 };
export const TOPBAR = { h: 84 };

export const PALETTE = {
  backdrop: '#17131f',
  panel: '#221c30',
  panelEdge: '#4a3f63',
  text: '#f2ead8',
  muted: '#a89ec0',
  gold: '#f2c94c',
  hp: '#e5534b',
  hpBack: '#3a2028',
  good: '#7fd08a',
  bad: '#e5534b',
  blue: '#6fb3e8',
  moveTile: 'rgba(111, 179, 232, 0.45)',
  attackTile: 'rgba(229, 83, 75, 0.45)',
  grass: '#3d5a34',
  grassAlt: '#385230',
  forest: '#24402a',
  water: '#274b63',
  stone: '#4a4652',
  lantern: '#6b5a1e',
  gridLine: 'rgba(242, 234, 216, 0.14)',
  player: '#3f7fb8',
  playerEdge: '#9fd0f5',
  enemy: '#7a2e3d',
  enemyEdge: '#e5534b',
  boss: '#5e1f3d',
  selected: '#f2c94c',
  banner: 'rgba(20, 14, 28, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Player wardens: name, class, glyph, colour, stats. */
export const WARDENS = [
  { id: 'bram', name: 'Bram', cls: 'Vanguard', glyph: 'B', color: '#4a7fb8', hp: 30, move: 4, range: 1, dmg: 8, speed: 5 },
  { id: 'wren', name: 'Wren', cls: 'Ranger', glyph: 'W', color: '#5fae6e', hp: 20, move: 5, range: 4, dmg: 6, speed: 7 },
  { id: 'ash', name: 'Ash', cls: 'Ember Mage', glyph: 'A', color: '#d97b2f', hp: 18, move: 3, range: 3, dmg: 7, speed: 6 },
  { id: 'luma', name: 'Luma', cls: 'Cleric', glyph: 'L', color: '#c9a7e8', hp: 22, move: 4, range: 2, dmg: 4, speed: 8, heal: 8 },
];

/** Enemy kinds: glyph, colour, stats. Flying units ignore terrain cost. */
export const ENEMIES = {
  hound: { name: 'Gloam Hound', glyph: 'H', color: '#8a4a5a', hp: 12, move: 5, range: 1, dmg: 5, speed: 6 },
  brute: { name: 'Gloam Brute', glyph: 'G', color: '#6e2f45', hp: 26, move: 3, range: 1, dmg: 8, speed: 3 },
  spitter: { name: 'Gloam Spitter', glyph: 'S', color: '#7a5a8a', hp: 14, move: 3, range: 3, dmg: 5, speed: 4 },
  wisp: { name: 'Gloam Wisp', glyph: 'W', color: '#5a6a9a', hp: 10, move: 6, range: 2, dmg: 4, speed: 9, flying: true },
  king: { name: 'The Hollow King', glyph: 'K', color: '#3d1430', hp: 55, move: 3, range: 2, dmg: 10, speed: 4, boss: true },
};

// Map legend: '.' grass, 'T' forest (+1 defence, move cost 2), 'W' water
// (impassable, flying only), 'S' stone (impassable), 'L' lantern (allies
// standing beside one heal 2 at the start of each round).
export const MISSIONS = [
  {
    name: 'Mission 1 — The Crossing',
    sub: 'Drive the Gloam from the river crossing.',
    map: [
      '............',
      '..T......T..',
      '....WW......',
      '....WW..L...',
      '............',
      '..L....T....',
      '......S.....',
      '............',
    ],
    players: [[1, 6], [2, 6], [1, 7], [2, 7]],
    enemies: [
      ['hound', 8, 1], ['hound', 10, 2], ['spitter', 9, 0], ['brute', 6, 1],
    ],
  },
  {
    name: 'Mission 2 — The Hollow Wood',
    sub: 'The forest is thick with Gloam. Clear it.',
    map: [
      '..T....T....',
      '.TT..W..T...',
      '....WWW.....',
      '..T....L.T..',
      '......T.....',
      '.L..T....T..',
      '....WW...S..',
      '..T.........',
    ],
    players: [[1, 6], [2, 6], [1, 7], [2, 7]],
    enemies: [
      ['wisp', 9, 1], ['hound', 7, 0], ['spitter', 10, 3],
      ['brute', 5, 2], ['hound', 11, 5], ['spitter', 8, 6],
    ],
  },
  {
    name: 'Mission 3 — The Hollow King',
    sub: 'End the Gloam: defeat the Hollow King.',
    map: [
      '.....L......',
      '..T......T..',
      '....WW......',
      '....WW..T...',
      '..T.........',
      '......S..L..',
      '..T....T....',
      '............',
    ],
    players: [[1, 6], [2, 6], [1, 7], [2, 7]],
    enemies: [
      ['king', 6, 1], ['brute', 4, 1], ['brute', 8, 1],
      ['spitter', 5, 0], ['wisp', 9, 3], ['hound', 3, 3],
    ],
  },
];

export const BEST_KEY = 'ember-wardens.best';
