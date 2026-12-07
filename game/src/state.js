// The match state: two teams of five, the ball, the clock, the score and the crowd.
// Nothing here draws or listens; it only holds what a moment of the match is.
import { BALL, FORMATION, GOAL, MATCH_SECONDS, NAMES, PITCH, STAMINA, TEAMS } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_PAUSED = 'paused';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;

/** Where a player stands for kick-off, mirrored for the team attacking left. */
export function formationSpot(team, index) {
  const spot = FORMATION[index];
  const x = team.attackX === 1 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + PITCH.width * x,
    y: PITCH.y + PITCH.height * spot.y,
  };
}

export function createPlayer(team, index) {
  const spot = formationSpot(team, index);
  return {
    team: team.key,
    index,
    role: FORMATION[index].role,
    name: NAMES[team.key][index],
    number: index + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    stamina: STAMINA.max,
    sprinting: false,
    tackleAt: -10,
    shootAt: -10,
    passAt: -10,
    gotBallAt: -10,
    kickFlash: 0,
  };
}

export function createCrowd(random) {
  // One dot per seat in the stands, each with a team colour, a home seat and a
  // bounce phase, so the crowd can jump as one when a goal goes in.
  const dots = [];
  const rows = [
    { x0: PITCH.x, x1: PITCH.x + PITCH.width, y0: PITCH.y - 34, y1: PITCH.y - 8, step: 13 },
    { x0: PITCH.x, x1: PITCH.x + PITCH.width, y0: PITCH.y + PITCH.height + 8, y1: PITCH.y + PITCH.height + 38, step: 13 },
    { x0: PITCH.x - 40, x1: PITCH.x - 8, y0: PITCH.y, y1: PITCH.y + PITCH.height, step: 13 },
    { x0: PITCH.x + PITCH.width + 8, x1: PITCH.x + PITCH.width + 40, y0: PITCH.y, y1: PITCH.y + PITCH.height, step: 13 },
  ];
  const colours = ['#e5484d', '#ffd166', '#f4f6f8', '#1f9db4', '#ff8c42', '#7ec8e3'];
  for (const row of rows) {
    for (let x = row.x0 + 4; x < row.x1; x += row.step) {
      for (let y = row.y0 + 4; y < row.y1; y += row.step) {
        dots.push({
          x: x + (random() - 0.5) * 5,
          y: y + (random() - 0.5) * 5,
          colour: colours[Math.floor(random() * colours.length)],
          phase: random() * Math.PI * 2,
          size: 2.4 + random() * 1.8,
        });
      }
    }
  }
  return dots;
}

export function createState(random) {
  return {
    random,
    phase: PHASE_TITLE,
    timeLeft: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: [
      ...[0, 1, 2, 3, 4].map((i) => createPlayer(TEAMS.home, i)),
      ...[0, 1, 2, 3, 4].map((i) => createPlayer(TEAMS.away, i)),
    ],
    ball: {
      x: PITCH.x + PITCH.width / 2,
      y: PITCH.y + PITCH.height / 2,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      lastTouch: null,
      carrier: null,
    },
    controlled: 3, // index into players[] of the Ember outfielder you steer
    kickoffTeam: 'home',
    goalBanner: 0, // seconds left showing GOAL!
    goalScorer: null,
    deadBall: 0, // seconds of the throw-in / goal-kick pause
    deadBallKind: null,
    deadBallSpot: null,
    deadBallTeam: null,
    crowdExcite: 0, // 0 calm .. 1 roaring
    particles: [],
    message: '',
    messageAt: 0,
    elapsed: 0,
    best: null,
    muted: false,
    events: [],
  };
}

/** Put everyone back on their spots for a kick-off; `teamKey` kicks off. */
export function resetKickoff(state, teamKey) {
  for (const player of state.players) {
    const team = TEAMS[player.team];
    const spot = formationSpot(team, player.index);
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.homeX = spot.x;
    player.homeY = spot.y;
  }
  // The kick-off taker stands beside the ball, the other forward a step behind.
  const taker = state.players.find((p) => p.team === teamKey && p.role === 'forward');
  if (taker) {
    taker.x = PITCH.x + PITCH.width / 2 - (teamKey === 'home' ? 26 : -26);
    taker.y = PITCH.y + PITCH.height / 2 + 12;
  }
  state.ball.x = PITCH.x + PITCH.width / 2;
  state.ball.y = PITCH.y + PITCH.height / 2;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.carrier = null;
  state.ball.lastTouch = null;
  state.kickoffTeam = teamKey;
  state.goalBanner = 0;
  state.goalScorer = null;
  state.deadBall = 0;
  state.deadBallKind = null;
  state.controlled = state.players.findIndex(
    (p) => p.team === teamKey && p.role === 'forward',
  );
}

/** The goal a team attacks: its centre, and which x counts as crossing the line. */
export function attackGoal(team) {
  const right = team.attackX === 1;
  return {
    x: right ? PITCH.x + PITCH.width : PITCH.x,
    cx: PITCH.x + PITCH.width / 2,
    cy: PITCH.y + PITCH.height / 2,
    top: PITCH.y + PITCH.height / 2 - GOAL.mouth / 2,
    bottom: PITCH.y + PITCH.height / 2 + GOAL.mouth / 2,
  };
}

export function teamOf(state, teamKey) {
  return state.players.filter((p) => p.team === teamKey);
}

export function goalkeeperOf(state, teamKey) {
  return state.players.find((p) => p.team === teamKey && p.role === 'keeper');
}
