// Painting: the stands and crowd, the striped pitch with its markings, the two
// goals with nets, the players in readable kits, the ball with its shadow, and
// the goal confetti. Everything is drawn from the state, nothing is an image.
import { GOAL, PITCH, SCOREBOARD, STAND, TEAMS, VIEW } from './config.js';
import { attackGoal } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];

  function drawStands(state) {
    ctx.fillStyle = '#20242e';
    ctx.fillRect(0, SCOREBOARD.height, VIEW.width, STAND.top);
    ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, STAND.bottom);
    ctx.fillRect(0, PITCH.y, STAND.side, PITCH.height);
    ctx.fillRect(PITCH.x + PITCH.width, PITCH.y, STAND.side, PITCH.height);
    // The crowd: dots that bob gently, and jump when the crowd roars.
    const jump = state.crowdExcite;
    for (const dot of crowd) {
      const bob = Math.sin(state.elapsed * 2.4 + dot.phase) * 1.2;
      const leap = jump * Math.abs(Math.sin(state.elapsed * 9 + dot.phase)) * 7;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + bob - leap, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#171a22';
    ctx.fillRect(PITCH.x - 8, PITCH.y - 8, PITCH.width + 16, 8);
    ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.height, PITCH.width + 16, 8);
  }

  function drawPitch() {
    // Mowing stripes, then the markings: boundary, halfway line, centre circle
    // and spot, penalty boxes, arcs and corner arcs.
    const stripeW = PITCH.width / 12;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(
        Math.min(x0, x0 + dir * 168), PITCH.y + PITCH.height / 2 - 148,
        168, 296,
      );
      ctx.strokeRect(
        Math.min(x0, x0 + dir * 68), PITCH.y + PITCH.height / 2 - 84,
        68, 168,
      );
      ctx.beginPath();
      ctx.arc(x0 + dir * 112, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // The D: an arc bulging out from the penalty box toward the pitch.
      ctx.beginPath();
      if (side === 0) ctx.arc(x0 + dir * 168, PITCH.y + PITCH.height / 2, 62, -0.98, 0.98);
      else ctx.arc(x0 + dir * 168, PITCH.y + PITCH.height / 2, 62, Math.PI - 0.98, Math.PI + 0.98);
      ctx.stroke();
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoal(team) {
    // The goal the team attacks: posts, crossbar shadow and a net of fine lines.
    const goal = attackGoal(team);
    const right = team.attackX === 1;
    const netX0 = right ? goal.x : goal.x - GOAL.depth;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(netX0, goal.top, GOAL.depth, goal.bottom - goal.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (let x = netX0 + 5; x < netX0 + GOAL.depth; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, goal.top);
      ctx.lineTo(x, goal.bottom);
      ctx.stroke();
    }
    for (let y = goal.top + 6; y < goal.bottom; y += 8) {
      ctx.beginPath();
      ctx.moveTo(netX0, y);
      ctx.lineTo(netX0 + GOAL.depth, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f4f6f8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(goal.x, goal.top);
    ctx.lineTo(goal.x, goal.bottom);
    ctx.stroke();
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.arc(goal.x, goal.top, 4, 0, Math.PI * 2);
    ctx.arc(goal.x, goal.bottom, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(state, player, controlled) {
    const team = TEAMS[player.team];
    const isControlled = controlled === player;
    // Shadow, then the kit: a shirt circle, shorts, head, number and ring.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 10, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      // A marker above the controlled player, so the eye finds them at once.
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 30);
      ctx.lineTo(player.x - 7, player.y - 40);
      ctx.lineTo(player.x + 7, player.y - 40);
      ctx.closePath();
      ctx.fill();
    }
    const flash = player.kickFlash > 0 ? 1.25 : 1;
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13 * flash, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13 * flash, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 8, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f4f6f8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y - 1);
    if (player.role === 'keeper') {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText('GK', player.x, player.y - 24);
    }
    if (isControlled && player.stamina < 99) {
      // The stamina bar rides under the controlled player's feet.
      const w = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, player.x - w / 2, player.y + 18, w, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = player.stamina > 25 ? '#7ee787' : '#ff7b72';
      roundRect(ctx, player.x - w / 2, player.y + 18, (w * player.stamina) / 100, 5, 2.5);
      ctx.fill();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // The shadow stays on the grass; the ball lifts off it when a shot rises.
    const lift = ball.z;
    const scale = 1 + lift / 160;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 8 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - lift - 1, 2.2 * scale, 0, Math.PI * 2);
    ctx.arc(ball.x + 3.5, ball.y - lift + 2.5, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(31,41,55,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ball.x - 2, ball.y - lift - 1);
    ctx.lineTo(ball.x + 3.5, ball.y - lift + 2.5);
    ctx.moveTo(ball.x - 2, ball.y - lift - 1);
    ctx.lineTo(ball.x - 6, ball.y - lift + 4);
    ctx.stroke();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  return {
    setCrowd(dots) {
      crowd.length = 0;
      crowd.push(...dots);
    },
    draw(state, screen) {
      ctx.fillStyle = '#141821';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawStands(state);
      drawPitch();
      drawGoal(TEAMS.home);
      drawGoal(TEAMS.away);
      const controlled = state.players[state.controlled];
      const sorted = [...state.players].sort((a, b) => a.y - b.y);
      for (const player of sorted) drawPlayer(state, player, controlled);
      drawBall(state);
      drawParticles(state);
      void screen;
    },
  };
}
