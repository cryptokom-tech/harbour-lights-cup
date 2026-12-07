// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, steered
// by the autopilot, so the frame is what a real match looks like and the same
// seed always gives the same frame. The play scene keeps the liveliest moment
// it passes — the ball nearest a goal — and the goal scene stages the second
// after Ember score.
import { PITCH, STEP, TEAMS } from './config.js';
import { autopilotControl, decideTeam } from './ai.js';
import { celebrateGoal, pickControlled, stepMatch } from './physics.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL,
  PHASE_FULLTIME,
  PHASE_PLAY,
  PHASE_TITLE,
} from './state.js';
import { SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2.5;
const PLAY_SECONDS = 45;
const END_SECONDS = 130;
const SAMPLE = 1 / 30;

/** One autopilot step: the AI places everyone, then the match advances. */
function autoStep(state) {
  pickControlled(state);
  decideTeam(state, 'home', state.controlled);
  decideTeam(state, 'away', -1);
  const control = autopilotControl(state);
  return stepMatch(state, control, STEP);
}

/**
 * Set the match to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'goal') {
    state.phase = PHASE_PLAY;
    state.score.home = 1;
    state.score.away = 0;
    state.timeLeft = 74;
    // A goal a heartbeat ago: the ball in the net, the crowd mid-roar.
    const scorer = state.players.find((p) => p.team === 'home' && p.role === 'forward');
    state.ball.x = PITCH.x + PITCH.width - 8;
    state.ball.y = PITCH.y + PITCH.height / 2 + 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.carrier = null;
    state.ball.lastTouch = 'home';
    state.ball.lastTouchPlayer = scorer;
    state.goalScorer = scorer;
    celebrateGoal(state, TEAMS.home, scorer);
    state.goalBanner = 2.2;
    // The scorer runs to the corner in celebration; the keeper is beaten.
    scorer.x = PITCH.x + PITCH.width - 120;
    scorer.y = PITCH.y + PITCH.height / 2 + 90;
    const keeper = state.players.find((p) => p.team === 'away' && p.role === 'keeper');
    keeper.x = PITCH.x + PITCH.width - 60;
    keeper.y = PITCH.y + PITCH.height / 2 - 40;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    state.phase = PHASE_PLAY;
    let best = null;
    let bestScore = -Infinity;
    for (let t = 0; t < PLAY_SECONDS / STEP; t += 1) {
      const event = autoStep(state);
      if (event === EVENT_GOAL) break; // a goal ends the scene early: keep the frame before it
      if (t % Math.round(SAMPLE / STEP) !== 0) continue;
      // Liveliness: the ball close to a goalmouth, with a carrier if possible.
      const goalCy = PITCH.y + PITCH.height / 2;
      const nearGoal = Math.min(
        Math.hypot(state.ball.x - PITCH.x, state.ball.y - goalCy),
        Math.hypot(state.ball.x - (PITCH.x + PITCH.width), state.ball.y - goalCy),
      );
      const score = -nearGoal + (state.ball.carrier ? 40 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = JSON.parse(JSON.stringify({
          players: state.players,
          ball: state.ball,
          score: state.score,
          timeLeft: state.timeLeft,
          crowdExcite: state.crowdExcite,
          controlled: state.controlled,
        }));
      }
    }
    if (best) {
      state.players = best.players;
      state.ball = best.ball;
      state.score = best.score;
      state.timeLeft = best.timeLeft;
      state.crowdExcite = Math.max(0.35, best.crowdExcite);
      state.controlled = best.controlled;
      // The sampled frame predates any goal: no banner, no confetti, no scorer.
      state.goalBanner = 0;
      state.goalScorer = null;
      state.particles = [];
      // The snapshot copied the ball's carrier; point it at the real player.
      if (best.ball.carrier) {
        const link = state.players.find(
          (p) => p.team === best.ball.carrier.team && p.index === best.ball.carrier.index,
        );
        state.ball.carrier = link ?? null;
      }
      if (best.ball.lastTouchPlayer) {
        const link = state.players.find(
          (p) => p.team === best.ball.lastTouchPlayer.team && p.index === best.ball.lastTouchPlayer.index,
        );
        state.ball.lastTouchPlayer = link ?? null;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    state.phase = PHASE_PLAY;
    for (let t = 0; t < END_SECONDS / STEP; t += 1) {
      const event = autoStep(state);
      if (event === EVENT_FULLTIME) break;
      if (state.goalBanner > 0) {
        // Skip the celebration in fast-forward: the kick-off follows at once.
        state.goalBanner = 0;
      }
    }
    state.phase = PHASE_FULLTIME;
    state.timeLeft = 0;
    state.best = state.score.home > state.score.away
      ? `Ember Rovers ${state.score.home}–${state.score.away} Tidebreakers`
      : null;
    return { screen: SCREEN_FULLTIME };
  }
  // start: the title card over a fresh match, a few seconds in.
  state.phase = PHASE_TITLE;
  for (let index = 0; index < START_SECONDS / STEP; index += 1) autoStep(state);
  state.phase = PHASE_TITLE;
  return { screen: SCREEN_TITLE };
}
