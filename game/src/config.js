// Every tuning number, crop and colour in one place. The playfield is a fixed
// 1280x480 logical area (the screenshot size), scaled to fit the window, so no
// rule below depends on the screen size. A candidate theme changes THEME, CROPS
// and the garden's name here and nowhere else.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A day lasts this long in real seconds of play; crops grow at the day's end. */
export const DAY_SECONDS = 24;

/** Days in each season; four seasons make one game (28 days). */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const GAME_NAME = 'Sunny Acres';
export const GAME_TAGLINE = 'Till it. Plant it. Water it. Watch it grow.';

export const TOOLS = { HOE: 'hoe', SEED: 'seed', CAN: 'can', HARVEST: 'harvest' };

/** Garden beds: rows of plots. Each plot is one tile the player works. */
export const BEDS = { rows: 4, cols: 6, x: 28, y: 66, plotW: 138, plotH: 76, gapX: 8, gapY: 8 };

/** Crops: days to mature, seed price, sell value, and the colours that draw them. */
export const CROPS = [
  { id: 'tomato', name: 'Tomato', days: 3, seedCost: 4, sell: 12, leaf: '#2f7d32', fruit: '#e53935', fruit2: '#ff7043', shape: 'round' },
  { id: 'carrot', name: 'Carrot', days: 2, seedCost: 3, sell: 9, leaf: '#43a047', fruit: '#fb8c00', fruit2: '#ffb74d', shape: 'root' },
  { id: 'lettuce', name: 'Lettuce', days: 2, seedCost: 2, sell: 7, leaf: '#7cb342', fruit: '#aed581', fruit2: '#c5e1a5', shape: 'leaf' },
  { id: 'sunflower', name: 'Sunflower', days: 4, seedCost: 5, sell: 16, leaf: '#33691e', fruit: '#fdd835', fruit2: '#8d6e63', shape: 'tall' },
  { id: 'pumpkin', name: 'Pumpkin', days: 5, seedCost: 6, sell: 20, leaf: '#558b2f', fruit: '#ef6c00', fruit2: '#ff9800', shape: 'big' },
  { id: 'berry', name: 'Berry', days: 3, seedCost: 5, sell: 14, leaf: '#5e35b1', fruit: '#8e24aa', fruit2: '#ab47bc', shape: 'bush' },
];

/** Season growth multipliers: winter is slow, summer is fast. */
export const SEASON_GROWTH = [1, 1.25, 1, 0.5];

export const ECONOMY = { startCoins: 40, startSeeds: 3, goalCoins: 400 };

export const PALETTE = {
  backdrop: '#2b2118',
  skyTop: '#8ec9ee',
  skyBottom: '#dff3fd',
  sun: '#ffd94d',
  cloud: '#ffffff',
  grass: '#79b657',
  grassDark: '#5d9c42',
  fence: '#8d6e63',
  soil: '#6d4c41',
  soilTilled: '#4e342e',
  soilWet: '#3e2723',
  soilDry: '#8d6e63',
  bedEdge: '#a1887f',
  panel: '#fff8e1',
  panelEdge: '#d7ccc8',
  text: '#3e2723',
  muted: '#795548',
  accent: '#2e7d32',
  gold: '#f9a825',
  water: '#29b6f6',
  hud: '#fffde7',
  shirt: '#1565c0',
};

/** Grass and sky per season: spring, summer, autumn, winter. */
export const THEME_GRASS = ['#79b657', '#5da244', '#c08a3e', '#b9c4c9'];
export const THEME_SKY = [['#8ec9ee', '#dff3fd'], ['#6db9f2', '#e3f4ff'], ['#e8a56b', '#fdeecf'], ['#a8c4d6', '#e8f0f4']];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-acres.best';
