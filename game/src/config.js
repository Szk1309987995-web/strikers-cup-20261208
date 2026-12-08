// Every tuning number and colour for Striker's Cup, in one place. The match is played on a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 96, y: 118, width: 1088, height: 484 };
export const GOAL = { mouth: 150, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match, in seconds: 2:00 on the clock, counting down. */
export const MATCH_SECONDS = 120;

/** Seconds the goal celebration lasts before the conceding team kicks off again. */
export const CELEBRATION_SECONDS = 3;

export const BALL = {
  radius: 9,
  friction: 0.35, // per-second velocity decay while rolling free
  wallBounce: 0.62,
  passSpeed: 620,
  shotMin: 520,
  shotMax: 1150,
  loft: 210, // upward speed of a fully charged shot
  gravity: 980,
  groundBounce: 0.45,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 250,
  sprintSpeed: 385,
  accel: 2600,
  drag: 6.5, // per-second velocity decay when no input
  staminaMax: 100,
  staminaDrain: 34, // per second of sprinting
  staminaRegen: 16, // per second while not sprinting
  tackleRange: 34,
  tackleCooldown: 0.9,
  passLead: 0.45, // seconds the receiver's motion is led by when passing
};

export const AI = {
  pressRange: 320, // how close a defender must be to chase the carrier
  shootRange: 260, // how close to goal the AI tries a shot
  shootCooldown: 1.1,
  passWhenPressed: 46, // an opponent this close makes the AI pass instead of dribbling
  keeperReach: 190, // ball this close to the goal line wakes the keeper
  keeperSpeed: 330,
  keeperDive: 520,
};

export const TEAMS = [
  {
    name: 'Azure Harbour',
    short: 'AZH',
    shirt: '#2f7fe0',
    shorts: '#f2f6fb',
    trim: '#bcd8ff',
    keeper: '#f2c531',
  },
  {
    name: 'Crimson Rovers',
    short: 'CRO',
    shirt: '#d93a3a',
    shorts: '#1d2733',
    trim: '#ffb3b3',
    keeper: '#37c978',
  },
];

/** Formation spots for a team, as fractions of the pitch, facing right (home attacks right). */
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.24 },
  { role: 'DF', x: 0.22, y: 0.76 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  stand: '#17324a',
  standEdge: '#0f2233',
  crowdA: '#ffd166',
  crowdB: '#ef476f',
  crowdC: '#8ecae6',
  crowdD: '#f8f9fa',
  board: '#0d1b2a',
  boardEdge: '#274b6d',
  text: '#f8f9fa',
  muted: '#a8c0d4',
  accent: '#ffd166',
  ball: '#ffffff',
  ballPatch: '#1d2733',
  shadow: 'rgba(0,0,0,0.28)',
};

export const BEST_KEY = 'strikers-cup-best';
