// Every number that tunes Turkey Run lives here. The playfield is a fixed 1280 by 720
// logical area; the renderer scales it to the window, so no rule below depends on the
// size of the screen it is shown on. Distances are in metres, speeds in pixels a second.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** The turkey runs at a fixed spot on the screen while the world scrolls past it. */
export const TURKEY = {
  x: 330,
  width: 86,
  height: 64,
  /** Height of the turkey while it slides low under a swinging knife. */
  slideHeight: 38,
  jumpSpeed: 1300,
  gravity: 2900,
  /** Seconds of flashing after a hit, during which nothing else can hurt it. */
  invulnerable: 1.6,
  /** How long a slide lasts once started. */
  slideTime: 0.55,
};

export const LIVES = 3;

/** How far the turkey has to run to reach the woods and escape. */
export const ESCAPE_DISTANCE = 1000;

/** Points the turkey banks for every metre run, before corn and bonuses. */
export const POINTS_PER_METRE = 0.5;

/** Bonus for clearing a hazard by a whisker, and for a run of corn with no hit. */
export const NEAR_MISS_POINTS = 5;
export const STREAK_EVERY = 5;
export const STREAK_POINTS = 10;

/** Points and farmer ground won by sliding through a haystack unseen. */
export const HIDE_POINTS = 15;
export const HIDE_GAP_WON = 50;

/** The farmer starts this far behind the turkey and closes in on every hit. */
export const FARMER = {
  startGap: 250,
  minGap: 70,
  /** Gap lost when the turkey is hit. */
  hitLoss: 85,
  /** Gap the turkey wins back each clean second of running. */
  recovery: 12,
  /** Below this gap the farmer is close enough to warn about. */
  closeGap: 130,
  /** Above this gap the farmer has lost the trail and starts searching. */
  lostGap: 220,
};

/** Scroll speed grows with distance, from the farmyard to the kitchen yard. */
export const SPEED = { start: 330, perMetre: 0.32, max: 640 };

/** Stages of the run, by distance in metres. Each stage paints its own sky, hills and
 *  ground, so the farmyard, the garden and the kitchen yard read as different places. */
export const STAGES = [
  {
    from: 0,
    name: 'FARMYARD',
    colour: '#b4762a',
    sky: ['#f7b267', '#f4845f', '#e85d3d'],
    hillFar: '#a86f3c',
    hillNear: '#8a5a2e',
    ground: '#7a5230',
    path: '#c99a5b',
    grass: '#7d9b3f',
  },
  {
    from: 300,
    name: 'GARDEN',
    colour: '#5d7a2e',
    sky: ['#a8d8a0', '#7fb069', '#4d7c4d'],
    hillFar: '#5d7a3e',
    hillNear: '#47632e',
    ground: '#5d6e33',
    path: '#a8874f',
    grass: '#8fae4e',
  },
  {
    from: 600,
    name: 'KITCHEN YARD',
    colour: '#8a4a2b',
    sky: ['#e8a56b', '#c96f4a', '#8a4a3a'],
    hillFar: '#7a4a30',
    hillNear: '#5d3822',
    ground: '#6b4630',
    path: '#b08a5a',
    grass: '#6e7a35',
  },
];

/** Metres over which the palette melts from one stage into the next. */
export const STAGE_BLEND_METRES = 40;

/** Obstacles: what spawns, how big it is, and how the turkey gets past it. */
export const HAZARDS = {
  bale: { width: 74, height: 66, pass: 'jump' },
  fence: { width: 26, height: 88, pass: 'jump' },
  puddle: { width: 120, height: 18, pass: 'jump' },
  oven: { width: 90, height: 100, pass: 'jump' },
  knife: { width: 30, height: 150, pass: 'slide' },
  scarecrow: { width: 60, height: 130, pass: 'jump' },
  haystack: { width: 92, height: 72, pass: 'slide' },
};

export const CORN = { size: 26, points: 10, arc: 5 };

/** Seconds between obstacle spawns, shrinking as the run gets faster. */
export const SPAWN = {
  first: 1.15,
  start: 1.35,
  fastest: 0.7,
  perMetre: 0.00045,
  /** No hazard spawns while another sits this close to the right edge: the turkey
   *  always gets a fair landing strip between two obstacles. */
  minGapPx: 430,
  /** Chance a haystack hide-spot rolls in beside a hazard. */
  haystackChance: 0.16,
};

/** How many moving things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  skyTop: '#f7b267',
  skyMid: '#f4845f',
  skyLow: '#e85d3d',
  sun: '#ffd97a',
  cloud: '#ffe8c9',
  hillFar: '#a86f3c',
  hillNear: '#8a5a2e',
  barn: '#a63d2f',
  barnRoof: '#7c2d22',
  ground: '#7a5230',
  path: '#c99a5b',
  grass: '#7d9b3f',
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c'],
  turkeyHead: '#e8e0d0',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5f8a',
  farmerHat: '#d9b36a',
  farmerSkin: '#e8b98a',
  hay: '#e0aa4e',
  hayBand: '#b07f2e',
  fenceWood: '#8a6a42',
  ovenBody: '#3a3a40',
  ovenGlow: '#ff7a2a',
  knifeBlade: '#d7dce3',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5d8a3a',
  pumpkin: '#e8722a',
  panel: '#241a12',
  text: '#fff6e8',
  muted: '#f2c9a0',
  heart: '#e5534b',
  heartEmpty: '#5a4030',
  warning: '#ffcf3d',
  danger: '#ff5340',
  woods: '#2e5d33',
  woodsDark: '#1e4226',
  sunflower: '#f2c94c',
  sunflowerCentre: '#6e4a22',
  houseWall: '#e8d9b0',
  houseRoof: '#8a3a2a',
  windowLit: '#ffd97a',
  smoke: 'rgba(232, 224, 208, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
