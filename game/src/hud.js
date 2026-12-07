// The furniture around the pitch: the scoreboard strip with the clock, the
// goal banner, the dead-ball note, and the title, pause and full-time cards.
import { FONT, MATCH_SECONDS, PITCH, SCOREBOARD, TEAMS, VIEW } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#141821';
  ctx.fillRect(0, 0, VIEW.width, SCOREBOARD.height);
  ctx.fillStyle = '#2c3342';
  ctx.fillRect(0, SCOREBOARD.height - 2, VIEW.width, 2);
  ctx.textBaseline = 'middle';
  // Home on the left, the clock in the middle, away on the right.
  ctx.textAlign = 'right';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText(TEAMS.home.name.toUpperCase(), VIEW.width / 2 - 150, 27);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home} — ${state.score.away}`, VIEW.width / 2, 27);
  ctx.textAlign = 'left';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText(TEAMS.away.name.toUpperCase(), VIEW.width / 2 + 150, 27);
  // The clock: white normally, red and pulsing in the last ten seconds.
  const urgent = state.timeLeft <= 10 && state.phase === 'play';
  ctx.textAlign = 'right';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = urgent ? '#ff7b72' : '#f4f6f8';
  ctx.fillText(formatClock(state.timeLeft), VIEW.width - 24, 27);
  ctx.textAlign = 'left';
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#9aa3b2';
  const half = state.timeLeft > MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`HARBOUR LIGHTS CUP · ${half}`, 24, 27);
}

function drawHint(ctx, state) {
  ctx.textAlign = 'left';
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(244,246,248,0.75)';
  const controlled = state.players[state.controlled];
  const hint = state.ball.carrier === controlled
    ? 'SPACE shoot · X / click pass · SHIFT sprint · P pause'
    : 'WASD / arrows run · SHIFT sprint · get to the ball · P pause';
  ctx.fillText(hint, 24, VIEW.height - 14);
  ctx.textAlign = 'right';
  ctx.fillText(state.muted ? 'M unmute' : 'M mute', VIEW.width - 24, VIEW.height - 14);
}

function drawGoalBanner(ctx, state) {
  if (state.goalBanner <= 0) return;
  const scorer = state.goalScorer;
  const team = scorer ? TEAMS[scorer.team] : TEAMS.home;
  const pop = Math.min(1, (2.6 - state.goalBanner) * 4);
  ctx.save();
  ctx.globalAlpha = Math.min(1, pop * 1.4);
  ctx.translate(VIEW.width / 2, 190);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText('GOAL!', 4, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#f4f6f8';
  const line = scorer
    ? `${scorer.name} scores for ${team.name} — ${state.score.home}–${state.score.away}`
    : `${team.name} — ${state.score.home}–${state.score.away}`;
  ctx.fillText(line, 0, 52);
  ctx.restore();
}

function drawDeadBallNote(ctx, state) {
  if (state.deadBall <= 0 || !state.deadBallKind) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 20px ${FONT}`;
  const team = TEAMS[state.deadBallTeam];
  ctx.fillStyle = 'rgba(20,24,33,0.85)';
  const label = `${state.deadBallKind.toUpperCase()} — ${team.name}`;
  const w = ctx.measureText(label).width + 36;
  roundRect(ctx, VIEW.width / 2 - w / 2, 120, w, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#f4f6f8';
  ctx.fillText(label, VIEW.width / 2, 141);
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(10,13,20,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function card(ctx, title, lines, footnote) {
  const w = 640;
  const h = 120 + lines.length * 34 + (footnote ? 44 : 0);
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  ctx.fillStyle = 'rgba(20,24,33,0.94)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#2c3342';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `19px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 108 + i * 34);
  });
  if (footnote) {
    ctx.fillStyle = '#9aa3b2';
    ctx.font = `15px ${FONT}`;
    ctx.fillText(footnote, VIEW.width / 2, y + h - 30);
  }
}

export function createHud() {
  return {
    draw(ctx, state, screen) {
      drawScoreboard(ctx, state);
      if (screen === 'play') {
        drawHint(ctx, state);
        drawGoalBanner(ctx, state);
        drawDeadBallNote(ctx, state);
        return;
      }
      if (screen === 'title') {
        dimScreen(ctx);
        card(
          ctx,
          'HARBOUR LIGHTS CUP',
          [
            'Ember Rovers vs Tidebreakers — five a side, two minutes, one cup.',
            'Run with WASD or arrows. SPACE shoots, X or a click passes,',
            'SHIFT sprints on stamina. Score more than the Tidebreakers.',
          ],
          'Click or press Enter to kick off',
        );
        return;
      }
      if (screen === 'paused') {
        dimScreen(ctx);
        card(ctx, 'PAUSED', ['Take a breath. The harbour lights are waiting.'], 'P or Esc to carry on · R to restart');
        return;
      }
      if (screen === 'fulltime') {
        dimScreen(ctx);
        const home = state.score.home;
        const away = state.score.away;
        const result = home > away
          ? 'EMBER ROVERS LIFT THE CUP!'
          : home < away
            ? 'TIDEBREAKERS TAKE IT — RUN IT BACK.'
            : 'ALL SQUARE AT FULL TIME.';
        card(
          ctx,
          'FULL TIME',
          [
            `${TEAMS.home.name} ${home} — ${away} ${TEAMS.away.name}`,
            result,
            state.best ? `Best result: ${state.best}` : '',
          ].filter(Boolean),
          'Press R or click to play again',
        );
      }
    },
  };
}
