// Everything the eye sees: the stadium, the pitch and its markings, the players, the ball
// with its shadow, the scoreboard, the stamina bar, the event log and the title, pause,
// goal and full-time panels. The renderer only reads state; it never changes it.
import { FIELD, GOAL, PALETTE, PITCH, TEAMS } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

/** A crowd of dots in the stands, placed once from a fixed seed so it never flickers. */
function makeCrowd(random) {
  const dots = [];
  const colours = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
  for (let i = 0; i < 900; i += 1) {
    const side = Math.floor(random() * 4);
    let x;
    let y;
    if (side === 0) {
      x = range(random, 16, FIELD.width - 16);
      y = range(random, 14, PITCH.y - 26);
    } else if (side === 1) {
      x = range(random, 16, FIELD.width - 16);
      y = range(random, PITCH.y + PITCH.height + 26, FIELD.height - 14);
    } else if (side === 2) {
      x = range(random, 14, PITCH.x - 22);
      y = range(random, PITCH.y - 10, PITCH.y + PITCH.height + 10);
    } else {
      x = range(random, PITCH.x + PITCH.width + 22, FIELD.width - 14);
      y = range(random, PITCH.y - 10, PITCH.y + PITCH.height + 10);
    }
    dots.push({ x, y, colour: colours[Math.floor(random() * colours.length)], phase: random() * Math.PI * 2 });
  }
  return dots;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = makeCrowd(createRandom(20261208));
  const W = FIELD.width;
  const H = FIELD.height;
  const BALL_RADIUS = 9;

  function fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.width = Math.floor(W * scale * window.devicePixelRatio);
    canvas.height = Math.floor(H * scale * window.devicePixelRatio);
    canvas.style.width = `${Math.floor(W * scale)}px`;
    canvas.style.height = `${Math.floor(H * scale)}px`;
    ctx.setTransform((canvas.width / W), 0, 0, (canvas.height / H), 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, colour, align = 'center', weight = 'bold') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, W, H);
    const jump = state.excitement;
    const t = state.time;
    for (const dot of crowd) {
      const bounce = Math.abs(Math.sin(t * 5 + dot.phase)) * 7 * jump;
      ctx.fillStyle = dot.colour;
      ctx.fillRect(dot.x - 2, dot.y - 2 - bounce, 4, 4);
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = PALETTE.boardEdge;
    ctx.fillRect(PITCH.x - 14, PITCH.y - 16, PITCH.width + 28, 10);
    ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.height + 6, PITCH.width + 28, 10);
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(PITCH.x - 14, PITCH.y - 15, PITCH.width + 28, 8);
    ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.height + 7, PITCH.width + 28, 8);
    text('STRIKER\'S CUP  •  AZURE HARBOUR  •  CRIMSON ROVERS', W / 2, PITCH.y - 11, 9, PALETTE.muted);
    text('MAKE.FUN  •  PLAY THE BEAUTIFUL GAME', W / 2, PITCH.y + PITCH.height + 11, 9, PALETTE.muted);
  }

  function drawPitch() {
    // Mown stripes.
    const stripes = 11;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    const cx = PITCH.x + PITCH.width / 2;
    const cy = PITCH.y + PITCH.height / 2;
    ctx.beginPath();
    ctx.moveTo(cx, PITCH.y);
    ctx.lineTo(cx, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), cy - 130, 150, 260);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), cy - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(gx + dir * 106, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx, cy - GOAL.mouth / 2, 40, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
      ctx.stroke();
    }
    // Goals: white posts and a net.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const nx = side === 0 ? gx - GOAL.depth : gx;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(nx, gx), cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = cy - GOAL.mouth / 2 + (i * GOAL.mouth) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.min(nx, gx), y);
        ctx.lineTo(Math.max(nx, gx), y);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, cy - GOAL.mouth / 2 - 3, 6, 6);
      ctx.fillRect(gx - 3, cy + GOAL.mouth / 2 - 3, 6, 6);
      ctx.fillStyle = PALETTE.line;
      ctx.fillRect(gx - 2, cy - GOAL.mouth / 2, 4, GOAL.mouth);
    }
  }

  function drawPlayer(player, isActive, state) {
    const team = TEAMS[player.team];
    const shirt = player.role === 'GK' ? team.keeper : team.shirt;
    // Shadow and a ring for the controlled player.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isActive) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 32);
      ctx.lineTo(player.x - 6, player.y - 24);
      ctx.lineTo(player.x + 6, player.y - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Body: a circle with a darker band, plus a head.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 14, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(player.x, player.y - 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2733';
    ctx.beginPath();
    ctx.arc(player.x, player.y - 6, 6.5, Math.PI, Math.PI * 2);
    ctx.fill();
    if (player.role === 'GK') {
      text('GK', player.x, player.y + 2, 9, '#ffffff');
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z;
    const scale = 1 + lift / 320;
    // Shadow stays on the grass and shrinks as the ball rises.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, 10 * (1 - Math.min(0.5, lift / 500)), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function clockText(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${minutes}:${String(secs).padStart(2, '0')}`;
  }

  function drawHUD(state, screen) {
    // Scoreboard.
    const bw = 560;
    const bx = (W - bw) / 2;
    ctx.fillStyle = 'rgba(13,27,42,0.92)';
    roundRect(bx, 10, bw, 46, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    roundRect(bx, 10, bw, 46, 10);
    ctx.stroke();
    text(TEAMS[0].name, bx + 14, 33, 17, TEAMS[0].shirt === '#2f7fe0' ? '#7db4f2' : TEAMS[0].shirt, 'left');
    text(TEAMS[1].name, bx + bw - 14, 33, 17, '#ff9d9d', 'right');
    text(`${state.score[0]}  -  ${state.score[1]}`, W / 2, 33, 22, PALETTE.text);
    text(clockText(state.clock), W / 2, 66, 15, state.clock < 30 ? '#ff6b6b' : PALETTE.muted);
    // Stamina bar for the active player.
    const homeActive = state.players[state.active];
    const stamina = homeActive ? homeActive.stamina : 100;
    ctx.fillStyle = 'rgba(13,27,42,0.85)';
    roundRect(16, H - 44, 220, 30, 8);
    ctx.fill();
    text('SPRINT', 26, H - 29, 11, PALETTE.muted, 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(84, H - 36, 140, 14, 7);
    ctx.fill();
    ctx.fillStyle = stamina > 30 ? '#51cf66' : '#ff922b';
    if (stamina > 0) {
      roundRect(84, H - 36, 140 * (stamina / 100), 14, 7);
      ctx.fill();
    }
    // Shot power while charging.
    if (state.charge > 0) {
      ctx.fillStyle = 'rgba(13,27,42,0.85)';
      roundRect(W / 2 - 110, H - 44, 220, 30, 8);
      ctx.fill();
      text('SHOT', W / 2 - 100, H - 29, 11, PALETTE.muted, 'left');
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      roundRect(W / 2 - 52, H - 36, 140, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      roundRect(W / 2 - 52, H - 36, 140 * state.charge, 14, 7);
      ctx.fill();
    }
    // Event log, bottom right.
    state.log.forEach((line, i) => {
      ctx.globalAlpha = i === state.log.length - 1 ? 1 : 0.55;
      text(line, W - 18, H - 58 + i * 18 - (state.log.length - 1) * 18, 13, PALETTE.text, 'right', 'normal');
    });
    ctx.globalAlpha = 1;
    if (screen === SCREEN_PLAY) {
      text('Arrows / W A D move  •  Space pass  •  S/K shoot (hold to charge)  •  Shift sprint  •  Click to pass  •  P pause  •  M mute', W / 2, H - 12, 11, PALETTE.muted, 'center', 'normal');
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,20,32,0.88)';
    roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 16);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(W / 2 - 330, 150, 660, 330);
    text('⚽  STRIKER\'S CUP', W / 2, 205, 46, PALETTE.accent);
    text('Azure Harbour  vs  Crimson Rovers', W / 2, 255, 20, PALETTE.text);
    text('Top-down 2D soccer  •  2:00 match  •  5-a-side', W / 2, 288, 15, PALETTE.muted, 'center', 'normal');
    text('Move  Arrows or W A D      Pass  Space or click', W / 2, 330, 15, PALETTE.text, 'center', 'normal');
    text('Shoot  S or K (hold to charge)      Sprint  Shift', W / 2, 356, 15, PALETTE.text, 'center', 'normal');
    text('Pause  P      Mute  M', W / 2, 382, 15, PALETTE.text, 'center', 'normal');
    text('Press  Enter  or  Space  to kick off', W / 2, 432, 18, '#ffffff');
    if (best > 0) text(`Best result: ${best}`, W / 2, 462, 13, PALETTE.muted, 'center', 'normal');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,16,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 220, H / 2 - 90, 440, 180);
    text('PAUSED', W / 2, H / 2 - 40, 38, PALETTE.text);
    text('P or Esc to resume  •  Enter to restart', W / 2, H / 2 + 12, 15, PALETTE.muted, 'center', 'normal');
    text('M to mute', W / 2, H / 2 + 40, 15, PALETTE.muted, 'center', 'normal');
  }

  function drawGoal(state) {
    const team = TEAMS[state.lastScorer];
    ctx.fillStyle = 'rgba(8,16,26,0.35)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 300, H / 2 - 110, 600, 170);
    text('GOAL!', W / 2, H / 2 - 48, 64, PALETTE.accent);
    text(`${team.name}  ${state.score[0]} - ${state.score[1]}`, W / 2, H / 2 + 18, 24, PALETTE.text);
    text('The crowd goes wild!', W / 2, H / 2 + 52, 15, PALETTE.muted, 'center', 'normal');
  }

  function drawOver(state, best) {
    const home = state.score[0];
    const away = state.score[1];
    const result = home > away ? `${TEAMS[0].name} win!` : away > home ? `${TEAMS[1].name} win!` : 'It ends all square!';
    panel(W / 2 - 300, 170, 600, 300);
    text('FULL TIME', W / 2, 225, 44, PALETTE.accent);
    text(`${TEAMS[0].name}  ${home} - ${away}  ${TEAMS[1].name}`, W / 2, 285, 26, PALETTE.text);
    text(result, W / 2, 330, 20, PALETTE.text);
    text(`Best result: ${best}`, W / 2, 368, 15, PALETTE.muted, 'center', 'normal');
    text('Press  Enter  or  Space  for a rematch', W / 2, 420, 18, '#ffffff');
  }

  return {
    draw(state, screen, best) {
      drawStands(state);
      drawPitch();
      const active = state.players[state.active];
      for (const player of state.players) {
        drawPlayer(player, player === active && screen === SCREEN_PLAY, state);
      }
      drawBall(state);
      drawParticles(state);
      drawHUD(state, screen);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_GOAL) drawGoal(state);
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
