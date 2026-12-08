// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world with both teams on autopilot, so the frame is what a real match
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL, PHASE_FULL_TIME, PHASE_PLAY } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 40;
const GOAL_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  // Stage with the match running, whatever the screen drawn over it is: the title scene
  // then shows players already in motion behind the panel.
  world.state.phase = PHASE_PLAY;
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // Title over a live pitch: a few seconds of autopilot so players are in motion.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      world.step(STEP, null, true);
      if (world.state.phase === PHASE_FULL_TIME) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, null, true);
      if (events & EVENT_GOAL) {
        // A few frames into the celebration, with the banner up and confetti flying.
        for (let j = 0; j < 18; j += 1) world.step(STEP, null, true);
        return { screen: SCREEN_GOAL, best: 0 };
      }
      if (world.state.phase === PHASE_FULL_TIME) break;
    }
    // No goal in two minutes of autopilot: still show the play screen.
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // End: run the whole match to full time. The clock is fast-forwarded in staging so the
  // simulation itself only needs to cover the real match length.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    world.step(STEP, null, true);
    if (world.state.phase === PHASE_FULL_TIME) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score[0] > world.state.score[1] ? 3 : 1 };
}
