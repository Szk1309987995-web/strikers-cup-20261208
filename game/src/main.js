// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between title, play, paused, goal celebration and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, emptyControl, EVENT_FULL_TIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function handleEvents(events) {
    if (events & EVENT_WHISTLE) audio.whistle(events & EVENT_FULL_TIME);
    if (events & EVENT_KICK) audio.kick(0.8);
    if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_SAVE) audio.kick(1);
    if (events & EVENT_GOAL) audio.cheer();
  }

  function buildControl() {
    const move = input.move();
    const pointer = input.pointer();
    const control = emptyControl();
    control.mx = move.x;
    control.my = move.y;
    control.sprint = move.sprint;
    control.shootHeld = input.isDown(ACTION_SHOOT);
    control.shootReleased = input.wasReleased(ACTION_SHOOT);
    if (input.wasPressed(ACTION_CONFIRM)) {
      // Space passes toward where the player is running, or upfield by default.
      control.pass = true;
      if (move.x !== 0 || move.y !== 0) control.passAim = { x: move.x, y: move.y };
    }
    if (pointer.clicked) {
      control.passPoint = { x: pointer.x, y: pointer.y };
    }
    return control;
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    if (input.wasPressed(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      status.textContent = muted ? 'Muted (M to unmute)' : '';
    }
    if (input.wasPressed(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      audio.unlock();
    }
    if (input.wasPressed(ACTION_CONFIRM)) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        const events = world.startMatch();
        handleEvents(events);
        screen = SCREEN_PLAY;
        status.textContent = '';
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
      }
    }

    if (screen === SCREEN_PLAY) {
      const control = buildControl();
      while (accumulator >= STEP) {
        const events = world.step(STEP, control);
        handleEvents(events);
        if (world.state.phase === 'goal') screen = SCREEN_GOAL;
        else if (world.state.phase === 'fulltime') {
          screen = SCREEN_OVER;
          const points = world.state.score[0] > world.state.score[1] ? 3 : world.state.score[0] === world.state.score[1] ? 1 : 0;
          if (points > best) {
            best = points;
            saveBest(best);
          }
        }
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_GOAL) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, emptyControl());
        handleEvents(events);
        if (world.state.phase === 'play') screen = SCREEN_PLAY;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(world.state, screen, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
