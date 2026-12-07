// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The match moves between four screens: title, play,
// paused and full time. Behind the title card an autopilot plays a demo match.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, MATCH_SECONDS, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createCrowd, createState, PHASE_FULLTIME, PHASE_PAUSED, PHASE_PLAY, PHASE_TITLE, resetKickoff } from './state.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './state.js';
import { autopilotControl, decideTeam } from './ai.js';
import { pickControlled, stepMatch } from './physics.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createHud, formatClock } from './hud.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createState(createRandom(seed));
const renderer = createRenderer(canvas);
renderer.setCrowd(createCrowd(state.random));
const hud = createHud();
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function startMatch() {
  state.score.home = 0;
  state.score.away = 0;
  state.timeLeft = MATCH_SECONDS;
  state.events = [];
  state.particles = [];
  state.elapsed = 0;
  resetKickoff(state, 'home');
  state.phase = PHASE_PLAY;
  audio.unlock();
  audio.whistle('kickoff');
  announce();
}

function restartMatch() {
  startMatch();
}

function fullTime() {
  state.phase = PHASE_FULLTIME;
  audio.whistle('fulltime');
  const result = state.score.home > state.score.away
    ? `Ember Rovers ${state.score.home}–${state.score.away} Tidebreakers`
    : state.score.home < state.score.away
      ? `Tidebreakers ${state.score.away}–${state.score.home} Ember Rovers`
      : `Ember Rovers ${state.score.home}–${state.score.away} Tidebreakers (draw)`;
  state.best = result;
  saveBest(result);
  announce();
}

function announce() {
  if (!status) return;
  status.textContent = `Harbour Lights Cup: Ember Rovers ${state.score.home}, Tidebreakers ${state.score.away}, ${formatClock(state.timeLeft)} left.`;
}

function runShot(name) {
  const scene = stageShot(name, state);
  state.best = state.best ?? readBest();
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    hud.draw(ctx, state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (action) => {
    if (action === ACTION_MUTE) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      return;
    }
    if (action === ACTION_PAUSE) {
      if (state.phase === PHASE_PLAY) state.phase = PHASE_PAUSED;
      else if (state.phase === PHASE_PAUSED) state.phase = PHASE_PLAY;
      return;
    }
    if (action === ACTION_RESTART) {
      if (state.phase === PHASE_PLAY || state.phase === PHASE_PAUSED || state.phase === PHASE_FULLTIME) restartMatch();
      return;
    }
    if (action === ACTION_CONFIRM) {
      audio.unlock();
      if (state.phase === PHASE_TITLE) startMatch();
      else if (state.phase === PHASE_FULLTIME) restartMatch();
    }
  });
  state.best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastAnnouncedSecond = -1;

  function frame(now) {
    const delta = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += delta;

    if (state.phase === PHASE_TITLE) {
      // Attract mode: the autopilot plays behind the title card.
      while (accumulator >= STEP) {
        accumulator -= STEP;
        pickControlled(state);
        decideTeam(state, 'home', state.controlled);
        decideTeam(state, 'away', -1);
        const event = stepMatch(state, autopilotControl(state), STEP);
        if (event === EVENT_FULLTIME || state.timeLeft < 30) {
          state.timeLeft = MATCH_SECONDS;
          resetKickoff(state, 'home');
        }
        if (event === EVENT_GOAL) audio.cheer();
      }
      renderer.draw(state, SCREEN_TITLE);
      hud.draw(ctx, state, 'title');
      if (input.takeClick()) startMatch();
      requestAnimationFrame(frame);
      return;
    }

    if (state.phase === PHASE_PAUSED) {
      renderer.draw(state, SCREEN_PAUSED);
      hud.draw(ctx, state, 'paused');
      requestAnimationFrame(frame);
      return;
    }

    if (state.phase === PHASE_FULLTIME) {
      renderer.draw(state, SCREEN_FULLTIME);
      hud.draw(ctx, state, 'fulltime');
      if (input.takeClick()) restartMatch();
      requestAnimationFrame(frame);
      return;
    }

    // Play: read the human, let the AI place everyone else, step the match.
    const controlled = state.players[state.controlled];
    const move = input.moveVector();
    const mouse = input.mousePosition();
    const click = input.takeClick();
    const wantPass = input.takePressed('pass') || click !== null;
    const wantShoot = input.takePressed('shoot');
    // Aim a pass at the mouse; otherwise pass up the pitch toward the goal.
    if (click) {
      state.aimX = (click.x / canvas.width) * VIEW.width;
      state.aimY = (click.y / canvas.height) * VIEW.height;
    } else if (wantPass) {
      state.aimX = controlled.x + move.x * 200 + (controlled.x < VIEW.width / 2 ? 200 : 120);
      state.aimY = controlled.y + move.y * 200;
    } else {
      state.aimX = mouse.x;
      state.aimY = mouse.y;
    }

    while (accumulator >= STEP) {
      accumulator -= STEP;
      pickControlled(state);
      decideTeam(state, 'home', state.controlled);
      decideTeam(state, 'away', -1);
      const control = {
        player: state.players[state.controlled],
        tx: state.players[state.controlled].x + move.x * 120,
        ty: state.players[state.controlled].y + move.y * 120,
        sprint: input.sprinting(),
        pass: wantPass,
        shoot: wantShoot,
      };
      const event = stepMatch(state, control, STEP);
      if (event === EVENT_GOAL) {
        audio.cheer();
        audio.whistle('goal');
      } else if (event === EVENT_FULLTIME) {
        fullTime();
      }
      // A pass or shot is one action, not one per step.
      control.pass = false;
      control.shoot = false;
    }
    const second = Math.ceil(state.timeLeft);
    if (second !== lastAnnouncedSecond) {
      lastAnnouncedSecond = second;
      announce();
    }
    renderer.draw(state, SCREEN_PLAY);
    hud.draw(ctx, state, 'play');
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
