// The match itself: players, the ball, the clock, goals, stamina and the AI. The world knows
// nothing about the screen; it takes a control object each step and returns event flags the
// caller turns into sound and banners.
import {
  AI, BALL, CELEBRATION_SECONDS, FORMATION, MATCH_SECONDS, PITCH, GOAL,
  PLAYER, STEP, TEAMS,
} from './config.js';
import { range } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_PASS = 4;
export const EVENT_FULL_TIME = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_SAVE = 32;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULL_TIME = 'fulltime';

/** A control for one team's active player, from a human or the autopilot. */
export function emptyControl() {
  return {
    mx: 0, my: 0, sprint: false,
    pass: false, passAim: null, passPoint: null,
    shoot: false, shootHeld: false, shootReleased: false,
  };
}

function teamGoalX(team) {
  // Home (team 0) defends the left goal and attacks right; away is the mirror.
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function goalCentreY() {
  return PITCH.y + PITCH.height / 2;
}

function clampToPitch(player) {
  player.x = Math.min(PITCH.x + PITCH.width - 8, Math.max(PITCH.x + 8, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - 8, Math.max(PITCH.y + 8, player.y));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function makePlayer(team, index, formation, random) {
  const spot = formation[index];
  const x = team === 0
    ? PITCH.x + spot.x * PITCH.width
    : PITCH.x + (1 - spot.x) * PITCH.width;
  const y = PITCH.y + spot.y * PITCH.height + range(random, -6, 6);
  return {
    team, index, role: spot.role, x, y, vx: 0, vy: 0,
    stamina: PLAYER.staminaMax, tackleAt: -10, shootAt: -10,
    homeX: x, homeY: y,
  };
}

export function createWorld(random) {
  const state = {
    random,
    phase: PHASE_TITLE,
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
    carrier: null, // the player holding the ball, or null while it is loose
    score: [0, 0],
    clock: MATCH_SECONDS,
    goalTimer: 0,
    lastScorer: -1,
    active: 0, // index into the home team's five players
    charge: 0, // how long the shoot key has been held, 0..1
    log: [],
    particles: [],
    excitement: 0.25, // crowd energy 0..1
    lastSaveLog: -10,
    time: 0,
  };

  function logEvent(text) {
    state.log.push(text);
    if (state.log.length > 4) state.log.shift();
  }

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(team, i, FORMATION, random));
    }
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = goalCentreY();
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const kicker = state.players[kickoffTeam * 5 + 4];
    state.carrier = kicker;
    state.ball.x = kicker.x;
    state.ball.y = kicker.y + 18;
    state.active = 4;
    state.charge = 0;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.goalTimer = 0;
    state.lastScorer = -1;
    state.log = [];
    state.particles = [];
    state.excitement = 0.25;
    state.time = 0;
    state.phase = PHASE_TITLE;
    resetPositions(0);
    logEvent('Kick-off! Azure Harbour vs Crimson Rovers');
  }

  function startMatch() {
    reset();
    state.phase = PHASE_PLAY;
    return EVENT_WHISTLE;
  }

  function burst(x, y, count, colour) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = range(random, 60, 320);
      state.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 120,
        life: range(random, 0.7, 1.4), max: 1.4, colour, size: range(random, 2, 5),
      });
    }
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.lastScorer = team;
    state.phase = PHASE_GOAL;
    state.goalTimer = CELEBRATION_SECONDS;
    state.excitement = 1;
    state.carrier = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const gx = attackGoalX(team);
    burst(gx, goalCentreY(), 90, team === 0 ? '#ffd166' : '#ef476f');
    burst(gx, goalCentreY(), 40, '#ffffff');
    logEvent(`GOAL! ${TEAMS[team].name} ${state.score[0]}-${state.score[1]}`);
    return EVENT_GOAL;
  }

  /** The best teammate to pass to from `from`, favouring `aim` (a unit vector or null). */
  function bestPassTarget(from, aim) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== from.team || mate === from) continue;
      const dx = mate.x + mate.vx * PLAYER.passLead - from.x;
      const dy = mate.y + mate.vy * PLAYER.passLead - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      let score = -d * 0.4;
      if (aim) score += ((dx * aim.x + dy * aim.y) / Math.max(d, 1)) * 320;
      // Prefer a mate with space around them.
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team === from.team) continue;
        nearestFoe = Math.min(nearestFoe, dist(mate, foe));
      }
      score += Math.min(nearestFoe, 220) * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function passBall(from, aim) {
    const target = bestPassTarget(from, aim);
    if (!target) return 0;
    const tx = target.x + target.vx * PLAYER.passLead;
    const ty = target.y + target.vy * PLAYER.passLead;
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.min(BALL.passSpeed, 380 + d * 0.9);
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.vz = 0;
    state.carrier = null;
    return EVENT_PASS;
  }

  function shootBall(from, power) {
    const gx = attackGoalX(from.team);
    // Aim for a corner: the keeper covers the middle, the posts are the target.
    const side = random() < 0.5 ? -1 : 1;
    const gy = goalCentreY() + side * (28 + random() * 38);
    const dx = gx - state.ball.x;
    const dy = gy - state.ball.y;
    const d = Math.hypot(dx, dy);
    const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power;
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.vz = BALL.loft * power;
    state.carrier = null;
    state.charge = 0;
    return EVENT_KICK;
  }

  function teamHasBall(team) {
    return state.carrier !== null && state.carrier.team === team;
  }

  function nearestTo(team, point, excludeKeeper = false) {
    let best = null;
    let bestD = Infinity;
    for (const player of state.players) {
      if (player.team !== team) continue;
      if (excludeKeeper && player.role === 'GK') continue;
      const d = dist(player, point);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    return best;
  }

  /** The autopilot's control for one team's active player (used for the away team in a real
   * match, and for both teams while staging screenshots). */
  function aiControl(team) {
    const control = emptyControl();
    const keeper = state.players[team * 5];
    const carrier = state.carrier;
    const ball = state.ball;
    const goalX = attackGoalX(team);
    const ownGoalX = teamGoalX(team);

    if (carrier !== null && carrier.team === team) {
      // Our team has the ball: the carrier is the controlled player.
      const dx = goalX - carrier.x;
      const dy = goalCentreY() - carrier.y;
      const dGoal = Math.hypot(dx, dy);
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team !== team) nearestFoe = Math.min(nearestFoe, dist(carrier, foe));
      }
      if (dGoal < AI.shootRange && state.time - carrier.shootAt > AI.shootCooldown) {
        control.shoot = true;
        control.shootHeld = true;
        carrier.shootAt = state.time;
        return control;
      }
      if (nearestFoe < AI.passWhenPressed) {
        control.pass = true;
        return control;
      }
      control.mx = dx / Math.max(dGoal, 1);
      control.my = dy / Math.max(dGoal, 1);
      control.sprint = dGoal > 200;
      return control;
    }

    // Nobody on our team has it: chase the ball with the nearest outfield player.
    const chaser = nearestTo(team, ball, true);
    if (!chaser) return control;
    const dx = ball.x - chaser.x;
    const dy = ball.y - chaser.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      control.mx = dx / d;
      control.my = dy / d;
      control.sprint = d > 160;
    }
    // If the keeper is the closest, let the keeper come out for a loose ball near goal.
    if (keeper.role === 'GK' && carrier === null && Math.abs(ball.x - ownGoalX) < AI.keeperReach && Math.abs(ball.y - goalCentreY()) < 130) {
      const kdx = ball.x - keeper.x;
      const kdy = ball.y - keeper.y;
      const kd = Math.hypot(kdx, kdy);
      if (kd > 10) {
        keeper.vx += (kdx / kd) * AI.keeperDive * STEP;
        keeper.vy += (kdy / kd) * AI.keeperDive * STEP;
      }
    }
    return control;
  }

  /** Move one player toward a point at up to `speed`, with acceleration. */
  function steer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return;
    player.vx += (dx / d) * PLAYER.accel * dt;
    player.vy += (dy / d) * PLAYER.accel * dt;
    const v = Math.hypot(player.vx, player.vy);
    if (v > speed) {
      player.vx = (player.vx / v) * speed;
      player.vy = (player.vy / v) * speed;
    }
  }

  function stepPlayer(player, dt, control, isActive) {
    const sprinting = control.sprint && player.stamina > 1 && (control.mx !== 0 || control.my !== 0);
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (isActive) {
      player.vx += control.mx * PLAYER.accel * dt;
      player.vy += control.my * PLAYER.accel * dt;
      const v = Math.hypot(player.vx, player.vy);
      if (v > speed) {
        player.vx = (player.vx / v) * speed;
        player.vy = (player.vy / v) * speed;
      }
    } else if (player.role === 'GK') {
      // The keeper shuffles along the goal line, tracking the ball, and stays home.
      const gx = teamGoalX(player.team) + (player.team === 0 ? 26 : -26);
      const ty = PITCH.y + PITCH.height / 2 + (state.ball.y - (PITCH.y + PITCH.height / 2)) * 0.35;
      steer(player, gx, ty, AI.keeperSpeed, dt);
    } else {
      // Teammates hold a shifted formation: their home spot slides toward the ball, and
      // attackers push up when their team has it, defenders drop when it does not.
      const shift = (state.ball.x - (PITCH.x + PITCH.width / 2)) * 0.28;
      const push = teamHasBall(player.team) ? 60 : -40;
      const dir = player.team === 0 ? 1 : -1;
      const tx = player.homeX + shift + push * dir * (player.role === 'FW' ? 1.4 : player.role === 'DF' ? 0.6 : 1);
      const ty = player.homeY + (state.ball.y - (PITCH.y + PITCH.height / 2)) * 0.3;
      steer(player, tx, ty, PLAYER.walkSpeed * 0.72, dt);
    }
    // Gentle drag so players stop without input.
    const decay = Math.exp(-PLAYER.drag * dt);
    player.vx *= decay;
    player.vy *= decay;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToPitch(player);
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (state.carrier !== null) {
      // The ball rides at the carrier's feet, slightly ahead of their motion.
      const carrier = state.carrier;
      const speed = Math.hypot(carrier.vx, carrier.vy);
      const fx = speed > 20 ? carrier.vx / speed : carrier.team === 0 ? 1 : -1;
      const fy = speed > 20 ? carrier.vy / speed : 0;
      ball.x = carrier.x + fx * 20;
      ball.y = carrier.y + fy * 20;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return 0;
    }
    // Airborne: gravity pulls it down, it bounces once on landing.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 120) {
          ball.vz = -ball.vz * BALL.groundBounce;
        } else {
          ball.vz = 0;
        }
      }
    }
    const decay = Math.exp(-BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.height;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.width;
    const cy = goalCentreY();
    const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;

    // Through a goal mouth: a goal, if the ball fully crosses the line.
    if (ball.x - BALL.radius < left - GOAL.depth && inMouth) return scoreGoal(1);
    if (ball.x + BALL.radius > right + GOAL.depth && inMouth) return scoreGoal(0);
    // Otherwise the walls bounce, indoor style, so play never stalls.
    if (ball.y - BALL.radius < top) {
      ball.y = top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
      return EVENT_KICK;
    }
    if (ball.y + BALL.radius > bottom) {
      ball.y = bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
      return EVENT_KICK;
    }
    if (ball.x - BALL.radius < left) {
      if (inMouth && ball.z < 26) {
        // Inside the goal mouth but above the net line: let it travel into the net.
        if (ball.x < left - GOAL.depth) return scoreGoal(1);
      } else {
        ball.x = left + BALL.radius;
        ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
        return EVENT_KICK;
      }
    }
    if (ball.x + BALL.radius > right) {
      if (inMouth && ball.z < 26) {
        if (ball.x > right + GOAL.depth) return scoreGoal(0);
      } else {
        ball.x = right - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
        return EVENT_KICK;
      }
    }
    return 0;
  }

  function tryPickup() {
    if (state.carrier !== null) return;
    const ball = state.ball;
    if (ball.z > 26) return; // too high to trap
    for (const player of state.players) {
      if (dist(player, ball) < PLAYER.radius + BALL.radius + 4) {
        state.carrier = player;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        return;
      }
    }
  }

  function tryTackles(dt) {
    if (state.carrier === null) return 0;
    const carrier = state.carrier;
    for (const foe of state.players) {
      if (foe.team === carrier.team) continue;
      if (state.time - foe.tackleAt < PLAYER.tackleCooldown) continue;
      if (dist(foe, carrier) < PLAYER.tackleRange) {
        foe.tackleAt = state.time;
        // A tackle knocks the ball loose in front of the carrier.
        const dx = carrier.x - foe.x;
        const dy = carrier.y - foe.y;
        const d = Math.max(Math.hypot(dx, dy), 1);
        state.carrier = null;
        state.ball.vx = (dx / d) * 260 + carrier.vx * 0.4;
        state.ball.vy = (dy / d) * 260 + carrier.vy * 0.4;
        state.ball.vz = 60;
        return EVENT_KICK;
      }
    }
    return 0;
  }

  function keeperSave() {
    if (state.carrier !== null) return 0;
    const ball = state.ball;
    if (ball.z > 34) return 0;
    for (const keeper of state.players) {
      if (keeper.role !== 'GK') continue;
      const goalX = teamGoalX(keeper.team);
      const movingAtGoal = keeper.team === 0 ? ball.vx < -80 : ball.vx > 80;
      if (!movingAtGoal) continue;
      if (Math.abs(ball.x - goalX) < 48 && dist(keeper, ball) < 34) {
        // Parry it away from goal, wide and high.
        const away = keeper.team === 0 ? 1 : -1;
        ball.vx = away * range(random, 320, 520);
        ball.vy = (ball.y - goalCentreY()) * 2.2 + range(random, -120, 120);
        ball.vz = range(random, 120, 240);
        if (state.time - state.lastSaveLog > 4) {
          state.lastSaveLog = state.time;
          logEvent(`${TEAMS[keeper.team].name} keeper makes the save!`);
        }
        return EVENT_SAVE;
      }
    }
    return 0;
  }

  function stepParticles(dt) {
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.vy += 300 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    state.excitement = Math.max(0.25, state.excitement - dt * 0.12);
  }

  /** Advance the match one fixed step. `home` is the human control (or null for autopilot);
   * `autopilotHome` stages both teams with the AI. Returns event flags. */
  function step(dt, home, autopilotHome = false) {
    state.time += dt;
    stepParticles(dt);
    if (state.phase === PHASE_GOAL) {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        const conceding = 1 - state.lastScorer;
        resetPositions(conceding);
        state.phase = PHASE_PLAY;
        logEvent('Kick-off!');
        return EVENT_WHISTLE;
      }
      return 0;
    }
    if (state.phase !== PHASE_PLAY) return 0;

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASE_FULL_TIME;
      state.excitement = 0.8;
      logEvent(`Full time: ${TEAMS[0].name} ${state.score[0]}-${state.score[1]} ${TEAMS[1].name}`);
      return EVENT_FULL_TIME | EVENT_WHISTLE;
    }

    // The home team's active player is the outfield player nearest the ball (or the carrier).
    let homeControl = home ?? emptyControl();
    if (autopilotHome) homeControl = aiControl(0);
    const awayControl = aiControl(1);

    // The carrier is always the controlled player for their team.
    const homeActive = state.carrier !== null && state.carrier.team === 0
      ? state.carrier
      : nearestTo(0, state.ball, true) ?? state.players[4];
    state.active = homeActive.index;
    const awayActive = state.carrier !== null && state.carrier.team === 1
      ? state.carrier
      : nearestTo(1, state.ball, true) ?? state.players[9];

    let events = 0;
    // Human / autopilot actions on the home carrier.
    if (state.carrier !== null && state.carrier.team === 0) {
      if (homeControl.pass) events |= passBall(state.carrier, homeControl.passAim ?? null);
      else if (homeControl.shoot || homeControl.shootReleased) {
        // The AI shoots at once; a human charges by holding S/K and shoots on release.
        const power = homeControl.shootReleased
          ? Math.min(1, 0.35 + state.charge)
          : range(random, 0.65, 1);
        events |= shootBall(state.carrier, power);
      } else if (homeControl.shootHeld) {
        state.charge = Math.min(1, state.charge + dt * 1.5);
      } else {
        state.charge = 0;
      }
    } else if (state.carrier !== null && state.carrier.team === 1) {
      if (awayControl.pass) events |= passBall(state.carrier, null);
      else if (awayControl.shoot) events |= shootBall(state.carrier, range(random, 0.65, 1));
    }
    // Mouse-click pass: pass toward the cursor.
    if (homeControl.passPoint !== null && state.carrier !== null && state.carrier.team === 0) {
      const from = state.carrier;
      const dx = homeControl.passPoint.x - from.x;
      const dy = homeControl.passPoint.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) events |= passBall(from, { x: dx / d, y: dy / d });
    }

    for (const player of state.players) {
      let control = emptyControl();
      let isActive = false;
      if (player === homeActive) {
        control = homeControl;
        isActive = true;
      } else if (player === awayActive) {
        control = awayControl;
        isActive = true;
      }
      stepPlayer(player, dt, control, isActive);
    }

    events |= stepBall(dt);
    if (state.phase !== PHASE_PLAY) return events;
    events |= keeperSave();
    tryPickup();
    events |= tryTackles(dt);
    return events;
  }

  reset();
  return { state, reset, startMatch, step, aiControl, scoreGoal, PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_FULL_TIME };
}

export { STEP };
