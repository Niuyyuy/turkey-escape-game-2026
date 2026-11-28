// The screenshot scenes behind ?shot=start|play|chase|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The autopilot times its moves by seconds until impact, not by pixels, so
// the same timing works as the run speeds up.
import { STEP, TURKEY } from './config.js';
import { EVENT_OVER, KIND_HAYSTACK, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const CHASE_SECONDS = 12;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;
/** Seconds before impact the autopilot jumps: the turkey is near the top of its arc then. */
const JUMP_LEAD = 0.15;
/** Seconds before a swinging knife the autopilot slides under it. */
const SLIDE_LEAD = 0.15;
/** How late the end scene's pilot jumps: too late to clear anything reliably. */
const LATE_LEAD = 0.02;

/** The nearest hazard ahead of the turkey, or null when the road is clear. */
function nearestHazard(state) {
  const front = state.turkey.x + TURKEY.width;
  let nearest = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active) continue;
    if (item.kind === 'corn' || item.kind === 'pumpkin') continue;
    if (item.x + item.width <= front) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  return nearest;
}

/**
 * What the autopilot does this step. `jumpLead` is how early it jumps; `slideOdds` is the
 * chance it bothers to slide under a knife at all (a hurried player sometimes forgets).
 * `random` is the world's seeded generator, so the scene stays repeatable.
 */
function autopilot(state, random, jumpLead, slideOdds) {
  const hazard = nearestHazard(state);
  if (hazard === null) return { jump: false, slide: false };
  const front = state.turkey.x + TURKEY.width;
  const secondsToHit = (hazard.x - front) / Math.max(1, state.speed);
  if (hazard.kind === KIND_KNIFE) {
    return { jump: false, slide: secondsToHit < SLIDE_LEAD && random() < slideOdds };
  }
  if (hazard.kind === KIND_HAYSTACK) {
    // Slide through the haystack to hide: the farmer loses the trail.
    return { jump: false, slide: secondsToHit < SLIDE_LEAD && random() < slideOdds };
  }
  return { jump: secondsToHit < jumpLead && state.turkey.onGround, slide: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Any name that is not play, chase or end is the title scene.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'chase') {
    for (let index = 0; index < CHASE_SECONDS / STEP; index += 1) {
      const move = autopilot(world.state, random, JUMP_LEAD, 1);
      if (world.step(STEP, move.jump, move.slide, false) & EVENT_OVER) break;
    }
    // A run that has already been hit twice: one life left, the farmer on its heels.
    world.state.lives = 1;
    world.state.farmerGap = 85;
    world.state.caught = false;
    world.state.escaped = false;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const jumpLead = name === 'end' ? LATE_LEAD : JUMP_LEAD;
  const slideOdds = name === 'end' ? 0.3 : 1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world.state, random, jumpLead, slideOdds);
    if (world.step(STEP, move.jump, move.slide, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
