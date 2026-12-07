// Harbour Lights Cup — every tuning number, colour and name in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 800 };

// The scoreboard strip sits at the top; the stands frame the pitch on all sides.
export const SCOREBOARD = { height: 52 };
export const STAND = { top: 40, bottom: 44, side: 46 };
export const PITCH = {
  x: STAND.side,
  y: SCOREBOARD.height + STAND.top,
  width: VIEW.width - STAND.side * 2,
  height: VIEW.height - SCOREBOARD.height - STAND.top - STAND.bottom,
};
export const GOAL = { mouth: 150, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of play; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

export const BALL = { radius: 8, friction: 0.62, maxSpeed: 980 };
export const PLAYER = { radius: 13, walkSpeed: 235, sprintSpeed: 325, accel: 1500 };

export const STAMINA = { max: 100, sprintDrain: 34, regen: 20, exhaustedAt: 8 };

/** Passes travel flat and quick; shots rise (the ball gains height) and fly harder. */
export const PASS = { speed: 560, lead: 0.35 };
export const SHOT = { speed: 660, rise: 26, minRange: 320 };

/** How close a foot must be to take the ball, and how often a tackle can bite. */
export const TACKLE = { reach: 17, cooldown: 0.65, stealChance: 0.45, firstTouchShield: 0.5 };

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#e5484d',
    shorts: '#7a1f24',
    socks: '#e5484d',
    trim: '#ffd166',
    attackX: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Tidebreakers',
    short: 'TID',
    shirt: '#1f9db4',
    shorts: '#123f52',
    socks: '#1f9db4',
    trim: '#ffffff',
    attackX: -1, // attacks the left-hand goal
  },
};

/** Five a side: one keeper, two defenders, two forwards. Spots are fractions of the pitch. */
export const FORMATION = [
  { role: 'keeper', x: 0.05, y: 0.5 },
  { role: 'defender', x: 0.28, y: 0.26 },
  { role: 'defender', x: 0.28, y: 0.74 },
  { role: 'forward', x: 0.55, y: 0.3 },
  { role: 'forward', x: 0.55, y: 0.7 },
];

export const NAMES = {
  home: ['Ash', 'Bram', 'Cinder', 'Flint', 'Ember'],
  away: ['Marlow', 'Coral', 'Brine', 'Kelpie', 'Tide'],
};

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379144',
  line: 'rgba(255,255,255,0.85)',
  lineSoft: 'rgba(255,255,255,0.35)',
  stand: '#20242e',
  standRoof: '#171a22',
  board: '#141821',
  boardEdge: '#2c3342',
  text: '#f4f6f8',
  muted: '#9aa3b2',
  gold: '#ffd166',
  ball: '#f8fafc',
  shadow: 'rgba(0,0,0,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'harbour-lights-cup.best';
