// The match engine: movement, the ball, tackles, passes, shots, goals and
// restarts. It knows nothing about keys or pixels, only the state and a step.
import {
  BALL,
  GOAL,
  MATCH_SECONDS,
  PASS,
  PITCH,
  PLAYER,
  SHOT,
  STAMINA,
  STEP,
  TACKLE,
  TEAMS,
} from './config.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL,
  EVENT_NONE,
  attackGoal,
  goalkeeperOf,
  resetKickoff,
  teamOf,
} from './state.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function clampToPitch(p, margin) {
  p.x = Math.min(PITCH.x + PITCH.width - margin, Math.max(PITCH.x + margin, p.x));
  p.y = Math.min(PITCH.y + PITCH.height - margin, Math.max(PITCH.y + margin, p.y));
}

function movePlayer(state, player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  const wantSprint = sprint && player.stamina > STAMINA.exhaustedAt && d > 4;
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.sprinting = wantSprint;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  if (d < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  player.vx += ax * dt;
  player.vy += ay * dt;
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player, PLAYER.radius + 2);
}

/** The ball sticks to its carrier's feet, a step ahead of where they run. */
function dribbleBall(state) {
  const carrier = state.ball.carrier;
  if (!carrier) return;
  const lead = 14;
  const moving = Math.hypot(carrier.vx, carrier.vy) > 20;
  const angle = moving ? Math.atan2(carrier.vy, carrier.vx) : 0;
  state.ball.x = carrier.x + Math.cos(angle) * lead;
  state.ball.y = carrier.y + Math.sin(angle) * lead;
  state.ball.vx = carrier.vx;
  state.ball.vy = carrier.vy;
}

/** A foot close enough to a loose ball takes it; a tackle can strip a carrier. */
function contestBall(state, dt) {
  const ball = state.ball;
  for (const player of state.players) {
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (ball.carrier === player) continue;
    // A keeper parries a fast ball — rising or not, while it is still low:
    // it bounces back off them instead of flying in.
    if (!ball.carrier && player.role === 'keeper' && ball.z <= 26
      && d <= TACKLE.reach + BALL.radius + 12
      && state.elapsed - player.tackleAt > 0.9) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 300) {
        player.tackleAt = state.elapsed;
        const nx = -ball.vx / speed;
        const ny = -ball.vy / speed;
        ball.vx = nx * speed * 0.5 + (state.random() - 0.5) * 200;
        ball.vy = ny * speed * 0.5 + (state.random() - 0.5) * 200;
        ball.vz = 26;
        ball.lastTouch = player.team;
        ball.lastTouchPlayer = player;
        player.kickFlash = 0.2;
        state.crowdExcite = Math.min(1, state.crowdExcite + 0.35);
        continue;
      }
    }
    if (ball.z > 10) continue; // a rising ball cannot be taken
    if (d > TACKLE.reach + BALL.radius) continue;
    if (ball.carrier) {
      // A tackle: only once a short cooldown has passed, never a certainty,
      // and never in the carrier's first touch — a fresh receiver gets a beat
      // to control the ball before anyone can strip it.
      if (state.elapsed - player.tackleAt < TACKLE.cooldown) continue;
      if (state.elapsed - ball.carrier.gotBallAt < TACKLE.firstTouchShield) continue;
      player.tackleAt = state.elapsed;
      if (state.random() > TACKLE.stealChance) continue;
      ball.carrier = player;
      ball.lastTouch = player.team;
      ball.lastTouchPlayer = player;
      player.kickFlash = 0.15;
      player.gotBallAt = state.elapsed;
    } else if (Math.hypot(ball.vx, ball.vy) < 420) {
      ball.carrier = player;
      ball.lastTouch = player.team;
      ball.lastTouchPlayer = player;
      player.gotBallAt = state.elapsed;
    }
  }
}

function burst(state, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const v = speed * (0.4 + state.random() * 0.6);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: 0.7 + state.random() * 0.7,
      age: 0,
      colour,
      size: 2 + state.random() * 3,
    });
  }
}

export function celebrateGoal(state, team, scorer) {
  state.goalBanner = 2.6;
  state.goalScorer = scorer;
  state.crowdExcite = 1;
  const goal = attackGoal(team);
  burst(state, goal.x, goal.cy, '#ffd166', 90, 320);
  burst(state, goal.x, goal.cy, team.shirt, 60, 260);
  burst(state, goal.x, goal.cy, '#f4f6f8', 40, 200);
}

/** Kick the ball from `player` toward (tx, ty) with speed and optional lift. */
export function kickBall(state, player, tx, ty, speed, lift) {
  const ball = state.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.carrier = null;
  ball.lastTouch = player.team;
  ball.lastTouchPlayer = player;
  player.kickFlash = 0.18;
}

/** Pass to the teammate best placed in the direction of (tx, ty). */
export function passBall(state, player) {
  const mates = teamOf(state, player.team).filter(
    (m) => m !== player && m.role !== 'keeper',
  );
  if (mates.length === 0) return false;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const d = dist(player.x, player.y, mate.x, mate.y);
    const leadX = mate.x + mate.vx * PASS.lead;
    const leadY = mate.y + mate.vy * PASS.lead;
    const aim = Math.atan2(leadY - player.y, leadX - player.x);
    const want = Math.atan2(state.aimY - player.y, state.aimX - player.x);
    let diff = Math.abs(aim - want);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const score = -diff * 3 - d / 400 + (mate.role === 'forward' ? 0.4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  kickBall(
    state,
    player,
    best.x + best.vx * PASS.lead,
    best.y + best.vy * PASS.lead,
    PASS.speed,
    0,
  );
  return true;
}

/** Shoot at the goal the player's team attacks; the ball rises as it flies. */
export function shootBall(state, player) {
  const team = TEAMS[player.team];
  const goal = attackGoal(team);
  const d0 = dist(player.x, player.y, goal.x, goal.cy);
  // A long shot is a wilder one: the spread grows with the distance.
  const spread = (state.random() - 0.5) * (24 + d0 * 0.09);
  const targetY = goal.cy + spread;
  const d = dist(player.x, player.y, goal.x, targetY);
  const power = Math.min(1, d / 500) * 0.4 + 0.6;
  kickBall(state, player, goal.x, targetY, SHOT.speed * power, SHOT.rise * power);
  state.crowdExcite = Math.min(1, state.crowdExcite + 0.25);
  return true;
}

function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.carrier) {
    dribbleBall(state);
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot rises and falls back under gravity; the shadow stays below.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 340 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // The woodwork: a post is a hard little circle the ball bounces off.
  const goal = { top: PITCH.y + PITCH.height / 2 - GOAL.mouth / 2, bottom: PITCH.y + PITCH.height / 2 + GOAL.mouth / 2 };
  for (const px of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const py of [goal.top, goal.bottom]) {
      const d = dist(ball.x, ball.y, px, py);
      if (d < BALL.radius + 5 && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
          state.crowdExcite = Math.min(1, state.crowdExcite + 0.3);
        }
      }
    }
  }
}

/** A goal, a throw-in, a corner or a goal kick — whatever the ball's exit means. */
function checkBoundaries(state) {
  const ball = state.ball;
  if (ball.carrier) return EVENT_NONE;
  const cy = PITCH.y + PITCH.height / 2;
  const inMouth = ball.y > cy - GOAL.mouth / 2 && ball.y < cy + GOAL.mouth / 2;
  // Crossing a goal line inside the mouth is a goal — but only once the ball
  // is properly over the line, not while it is still on it.
  if (ball.x < PITCH.x - 4 && inMouth) return finishGoal(state, 'away');
  if (ball.x > PITCH.x + PITCH.width + 4 && inMouth) return finishGoal(state, 'home');
  // Touchline: a throw-in to the team that did not touch it last.
  if (ball.y < PITCH.y + 2 || ball.y > PITCH.y + PITCH.height - 2) {
    startDeadBall(state, 'throw-in', ball.x, Math.min(Math.max(ball.y, PITCH.y + 6), PITCH.y + PITCH.height - 6));
    return EVENT_NONE;
  }
  // Goal line outside the mouth: a corner for the attackers, else a goal kick.
  // (Inside the mouth the ball is still crossing, so this waits for it.)
  if (!inMouth && (ball.x < PITCH.x + 2 || ball.x > PITCH.x + PITCH.width - 2)) {
    const attackingLeft = ball.x < PITCH.x + PITCH.width / 2;
    const last = ball.lastTouch;
    const cornerFor = attackingLeft ? 'away' : 'home';
    if (last === cornerFor) startDeadBall(state, 'goal kick', ball.x, ball.y);
    else startDeadBall(state, 'corner', ball.x, ball.y);
    return EVENT_NONE;
  }
  return EVENT_NONE;
}

function finishGoal(state, scoringTeamKey) {
  const team = TEAMS[scoringTeamKey];
  state.score[scoringTeamKey] += 1;
  const scorer = state.ball.lastTouchPlayer
    ?? state.players.find((p) => p.team === scoringTeamKey && p.role === 'forward');
  state.ball.x = PITCH.x + PITCH.width / 2;
  state.ball.y = PITCH.y + PITCH.height / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.carrier = null;
  // The team that conceded kicks off again.
  state.concededTeam = scoringTeamKey === 'home' ? 'away' : 'home';
  celebrateGoal(state, team, scorer);
  state.events.push({ type: EVENT_GOAL, team: scoringTeamKey });
  return EVENT_GOAL;
}

function startDeadBall(state, kind, x, y) {
  const ball = state.ball;
  const other = ball.lastTouch === 'home' ? 'away' : 'home';
  state.deadBall = 1.1;
  state.deadBallKind = kind;
  state.deadBallSpot = { x, y };
  state.deadBallTeam = kind === 'goal kick'
    ? (ball.x < PITCH.x + PITCH.width / 2 ? 'home' : 'away')
    : other;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.x = Math.min(Math.max(x, PITCH.x + 10), PITCH.x + PITCH.width - 10);
  ball.y = Math.min(Math.max(y, PITCH.y + 10), PITCH.y + PITCH.height - 10);
}

function resumeDeadBall(state) {
  const kind = state.deadBallKind;
  const spot = state.deadBallSpot;
  const team = state.deadBallTeam;
  state.deadBall = 0;
  state.deadBallKind = null;
  if (!spot || !team) return;
  const taker = teamOf(state, team).find((p) => p.role !== 'keeper')
    ?? teamOf(state, team)[0];
  if (kind === 'goal kick') {
    const keeper = goalkeeperOf(state, team);
    state.ball.x = keeper.x + (team === 'home' ? 30 : -30);
    state.ball.y = keeper.y;
    state.ball.carrier = keeper;
    keeper.gotBallAt = state.elapsed;
    state.ball.lastTouch = team;
    return;
  }
  if (kind === 'corner') {
    const cornerX = spot.x < PITCH.x + PITCH.width / 2 ? PITCH.x + 12 : PITCH.x + PITCH.width - 12;
    const cornerY = spot.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
    taker.x = cornerX;
    taker.y = cornerY;
    state.ball.x = cornerX;
    state.ball.y = cornerY;
    state.ball.carrier = taker;
    taker.gotBallAt = state.elapsed;
    state.ball.lastTouch = team;
    return;
  }
  // Throw-in: the taker stands at the line and takes the ball.
  taker.x = Math.min(Math.max(spot.x, PITCH.x + 20), PITCH.x + PITCH.width - 20);
  taker.y = spot.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 16 : PITCH.y + PITCH.height - 16;
  state.ball.x = taker.x;
  state.ball.y = taker.y + (spot.y < PITCH.y + PITCH.height / 2 ? 14 : -14);
  state.ball.carrier = taker;
  state.ball.lastTouch = team;
}

function stepPlayers(state, dt, control) {
  for (const player of state.players) {
    if (player.kickFlash > 0) player.kickFlash -= dt;
    // The human steers the controlled player; everyone else follows the target
    // the AI set on them this step (player.tx/ty/sprint).
    if (player === control.player) {
      movePlayer(state, player, control.tx, control.ty, dt, control.sprint);
    } else if (typeof player.tx === 'number') {
      movePlayer(state, player, player.tx, player.ty, dt, !!player.sprint);
    }
  }
}

function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
}

/**
 * One fixed step of the match. `control` is the human's steering for the
 * controlled player (target + sprint + queued pass/shoot); the AI module fills
 * in everyone else's targets before this runs. Returns an event flag.
 */
export function stepMatch(state, control, dt = STEP) {
  state.elapsed += dt;
  // A goal celebration freezes play: the clock stops, the crowd roars, then
  // the team that conceded kicks off again.
  if (state.goalBanner > 0) {
    state.goalBanner -= dt;
    stepParticles(state, dt);
    state.crowdExcite = Math.max(0.6, state.crowdExcite - dt * 0.05);
    if (state.goalBanner <= 0) resetKickoff(state, state.concededTeam ?? 'away');
    return EVENT_NONE;
  }
  if (state.deadBall > 0) {
    state.deadBall -= dt;
    if (state.deadBall <= 0) resumeDeadBall(state);
    stepParticles(state, dt);
    return EVENT_NONE;
  }
  if (state.phase !== 'play' && state.phase !== 'title') return EVENT_NONE;

  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.events.push({ type: EVENT_FULLTIME });
    return EVENT_FULLTIME;
  }

  // A queued pass or shot from the human (or the autopilot) fires once.
  const controlled = state.players[state.controlled];
  if (control && controlled && state.ball.carrier === controlled) {
    if (control.pass) {
      passBall(state, controlled);
      controlled.passAt = state.elapsed;
    } else if (control.shoot) {
      shootBall(state, controlled);
      controlled.shootAt = state.elapsed;
    }
  }

  stepPlayers(state, dt, control ?? { player: null, tx: 0, ty: 0, sprint: false });
  stepBall(state, dt);
  contestBall(state, dt);
  stepParticles(state, dt);
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.12);
  return checkBoundaries(state);
}

/** Keep the controlled player the Ember outfielder nearest the ball. */
export function pickControlled(state) {
  const outfield = teamOf(state, 'home').filter((p) => p.role !== 'keeper');
  let best = outfield[0];
  let bestD = Infinity;
  for (const p of outfield) {
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  const current = state.players[state.controlled];
  if (current && current.team === 'home' && current.role !== 'keeper') {
    const curD = dist(current.x, current.y, state.ball.x, state.ball.y);
    if (curD < bestD + 90) return; // hysteresis: don't flicker between players
  }
  state.controlled = state.players.indexOf(best);
}

export { MATCH_SECONDS };
