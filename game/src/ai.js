// The brains: every player the human does not steer decides where to run, when
// to pass and when to shoot. The same decisions steer the human side when the
// game stages a screenshot (the autopilot), so a staged frame plays by the
// same rules as a played one.
import { PITCH, SHOT, TEAMS } from './config.js';
import { attackGoal, goalkeeperOf, teamOf } from './state.js';
import { dist, passBall, shootBall } from './physics.js';

/** The nearest opponent to the ball, and how far away they are. */
function nearestOpponent(state, teamKey) {
  const other = teamKey === 'home' ? 'away' : 'home';
  let best = null;
  let bestD = Infinity;
  for (const p of teamOf(state, other)) {
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}

/** Where a keeper stands: on the line between the ball and their own goal. */
function keeperTarget(state, keeper) {
  const own = attackGoal(TEAMS[keeper.team === 'home' ? 'away' : 'home']);
  const gx = keeper.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const ballDist = dist(state.ball.x, state.ball.y, gx, own.cy);
  // A carrier close in: come off the line and cut the angle down.
  if (state.ball.carrier && ballDist < 260) {
    const t = 0.6;
    return {
      x: gx + (state.ball.x - gx) * 0.22,
      y: own.cy + (state.ball.y - own.cy) * t,
    };
  }
  const t = 0.45;
  const x = gx + (state.ball.x - gx) * 0.08;
  const y = own.cy + (state.ball.y - own.cy) * t;
  return { x, y };
}

function decideKeeper(state, keeper) {
  const ball = state.ball;
  const target = keeperTarget(state, keeper);
  // A fast ball heading for the goal: charge it and smother it.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ownGoalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const closing = keeper.team === 'home' ? ball.vx < -120 : ball.vx > 120;
  if (ball.carrier === null && ballSpeed > 200 && closing
    && Math.abs(ball.x - ownGoalX) < 280 && Math.abs(ball.y - target.y) < 130) {
    keeper.tx = ball.x;
    keeper.ty = ball.y;
    keeper.sprint = true;
    return;
  }
  keeper.tx = target.x;
  keeper.ty = target.y;
  keeper.sprint = false;
  // A keeper with the ball at their feet plays it out to a defender.
  if (ball.carrier === keeper && state.elapsed - keeper.passAt > 0.6) {
    state.aimX = keeper.x + (keeper.team === 'home' ? 200 : -200);
    state.aimY = keeper.y + (keeper.team === 'home' ? -80 : 80);
    passBall(state, keeper);
    keeper.passAt = state.elapsed;
  }
}

/** A defender's spot: goal-side of the ball, or spread wide when we have it. */
function decideDefender(state, player) {
  const ball = state.ball;
  const own = attackGoal(TEAMS[player.team === 'home' ? 'away' : 'home']);
  const mates = teamOf(state, player.team);
  const isClosest = mates
    .filter((m) => m.role === 'defender')
    .every((m) => dist(m.x, m.y, ball.x, ball.y) >= dist(player.x, player.y, ball.x, ball.y));
  if (ball.carrier && ball.lastTouch !== player.team) {
    const ownGoalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
    const carrierNearGoal = dist(ball.x, ball.y, ownGoalX, PITCH.y + PITCH.height / 2) < 260;
    if (isClosest || carrierNearGoal) {
      player.tx = ball.x;
      player.ty = ball.y;
      player.sprint = dist(player.x, player.y, ball.x, ball.y) > 130;
      return;
    }
    // The other defender drops goal-side, between ball and goal.
    player.tx = ball.x + (own.x - ball.x) * 0.25;
    player.ty = player.homeY + (ball.y - player.homeY) * 0.25;
    player.sprint = false;
    return;
  }
  if (ball.carrier && ball.lastTouch === player.team) {
    // We have it: spread wide and offer a passing lane up the wing.
    player.tx = PITCH.x + PITCH.width * (player.team === 'home' ? 0.3 : 0.7);
    player.ty = player.index === 1 ? PITCH.y + 110 : PITCH.y + PITCH.height - 110;
    player.sprint = false;
    return;
  }
  player.tx = player.homeX + (ball.x - player.homeX) * 0.2;
  player.ty = player.homeY + (ball.y - player.homeY) * 0.2;
  player.sprint = false;
}

/** A forward's spot: make a run past the defence, or press when we lose it. */
function decideForward(state, player) {
  const ball = state.ball;
  const goal = attackGoal(TEAMS[player.team]);
  const mates = teamOf(state, player.team);
  if (ball.carrier === player) return; // the carrier is steered, not placed
  if (ball.carrier && ball.lastTouch !== player.team) {
    // Lost it: the nearer forward presses the carrier, the other cuts the lane.
    const otherForward = mates.find((m) => m.role === 'forward' && m !== player);
    const iPress = !otherForward
      || dist(player.x, player.y, ball.x, ball.y) <= dist(otherForward.x, otherForward.y, ball.x, ball.y);
    if (iPress && ball.carrier) {
      player.tx = ball.x;
      player.ty = ball.y;
      player.sprint = dist(player.x, player.y, ball.x, ball.y) > 110;
    } else {
      player.tx = PITCH.x + PITCH.width / 2;
      player.ty = ball.y;
      player.sprint = false;
    }
    return;
  }
  // We have it: run into space ahead of the ball, toward the goal.
  if (!ball.carrier) return; // loose ball: the chaser is already on it
  const ahead = goal.x > PITCH.x + PITCH.width / 2 ? 1 : -1;
  player.tx = Math.min(Math.max(ball.x + ahead * 190, PITCH.x + 60), PITCH.x + PITCH.width - 60);
  player.ty = player.index === 3
    ? Math.max(PITCH.y + 90, ball.y - 150)
    : Math.min(PITCH.y + PITCH.height - 90, ball.y + 150);
  player.sprint = dist(player.x, player.y, player.tx, player.ty) > 160;
}

/** What the ball carrier does with it: shoot in range, pass when pressed. */
function decideCarrier(state, player) {
  const ball = state.ball;
  const goal = attackGoal(TEAMS[player.team]);
  const goalDist = dist(player.x, player.y, goal.x, goal.cy);
  const pressed = nearestOpponent(state, player.team);
  const inRange = goalDist < SHOT.minRange + 30
    && Math.abs(player.y - goal.cy) < 160;
  if (inRange && state.elapsed - player.shootAt > 2.2) {
    shootBall(state, player);
    player.shootAt = state.elapsed;
    return;
  }
  if (pressed.distance < 46 && state.elapsed - player.passAt > 0.9) {
    // Pass away from the press, toward the goal-side of the pitch.
    state.aimX = goal.x;
    state.aimY = goal.cy + (player.y < goal.cy ? -120 : 120);
    if (passBall(state, player)) player.passAt = state.elapsed;
    return;
  }
  if (player.role === 'keeper') return;
  // Dribble: run at the goal, bending away from the nearest opponent.
  const foe = pressed.player;
  const awayX = foe ? player.x - foe.x : 0;
  const awayY = foe ? player.y - foe.y : 0;
  const toward = goal.x > player.x ? 1 : -1;
  player.tx = player.x + toward * 120 + awayX * 0.4;
  player.ty = player.y + awayY * 0.4 + (goal.cy - player.y) * 0.25;
  player.sprint = pressed.distance < 90;
}

/** Set every non-controlled player's target for this step. */
export function decideTeam(state, teamKey, controlledIndex) {
  const ball = state.ball;
  // A loose ball is contested: the nearest outfielder of each team chases it.
  // (Possession branches below key off the carrier, so a loose ball never
  // reads as "we have it" for anyone.)
  if (!ball.carrier) {
    const chasers = teamOf(state, teamKey)
      .filter((p) => p.role !== 'keeper')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const chaser = chasers[0];
    if (chaser && state.players.indexOf(chaser) !== controlledIndex) {
      chaser.tx = ball.x;
      chaser.ty = ball.y;
      chaser.sprint = dist(chaser.x, chaser.y, ball.x, ball.y) > 120;
      chaser.chasingLoose = true;
    }
  }
  for (const player of teamOf(state, teamKey)) {
    if (state.players.indexOf(player) === controlledIndex) continue;
    if (player.chasingLoose) {
      player.chasingLoose = false;
      continue;
    }
    if (state.ball.carrier === player) {
      decideCarrier(state, player);
      continue;
    }
    if (player.role === 'keeper') decideKeeper(state, player);
    else if (player.role === 'defender') decideDefender(state, player);
    else decideForward(state, player);
  }
}

/**
 * The autopilot: steers the controlled player the way a decent human would —
 * chase the ball, pass to a free mate, shoot when the goal is open. Used for
 * the screenshot scenes and for the title screen's demo.
 */
export function autopilotControl(state) {
  const player = state.players[state.controlled];
  const ball = state.ball;
  const goal = attackGoal(TEAMS.home);
  const control = { player, tx: player.x, ty: player.y, sprint: false, pass: false, shoot: false };
  if (ball.carrier === player) {
    const goalDist = dist(player.x, player.y, goal.x, goal.cy);
    const pressed = nearestOpponent(state, 'home');
    if (goalDist < SHOT.minRange + 10 && Math.abs(player.y - goal.cy) < 180) {
      control.shoot = true;
      return control;
    }
    if (pressed.distance < 55) {
      state.aimX = goal.x;
      state.aimY = goal.cy;
      control.pass = true;
      return control;
    }
    const foe = pressed.player;
    control.tx = player.x + 130 + (foe ? (player.x - foe.x) * 0.3 : 0);
    control.ty = player.y + (goal.cy - player.y) * 0.3 + (foe ? (player.y - foe.y) * 0.3 : 0);
    control.sprint = pressed.distance < 100;
    return control;
  }
  // No one has it, or they have it: get goal-side and chase.
  const targetX = ball.x + (ball.x > PITCH.x + PITCH.width / 2 ? -30 : 30);
  control.tx = targetX;
  control.ty = ball.y;
  control.sprint = dist(player.x, player.y, ball.x, ball.y) > 140;
  return control;
}
