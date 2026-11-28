// The game's rules and state, with no drawing and no browser in it: the turkey, the
// farmer chasing behind it, the hazards and corn it meets on the run, spawning, jumping
// and sliding, collisions, score, lives and the three stages from farmyard to kitchen
// yard. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import {
  CORN,
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  HAZARDS,
  HIDE_GAP_WON,
  HIDE_POINTS,
  LIVES,
  NEAR_MISS_POINTS,
  POINTS_PER_METRE,
  POOL_SIZE,
  SPAWN,
  SPEED,
  STAGES,
  STEP,
  STREAK_EVERY,
  STREAK_POINTS,
  TURKEY,
} from './config.js';

export const KIND_BALE = 'bale';
export const KIND_FENCE = 'fence';
export const KIND_PUDDLE = 'puddle';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_SCARECROW = 'scarecrow';
export const KIND_CORN = 'corn';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_HAYSTACK = 'haystack';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_JUMP = 16;
export const EVENT_SLIDE = 32;
export const EVENT_BONUS = 64;
export const EVENT_STAGE = 128;

const METRES_PER_PIXEL = 1 / 50;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Which hazards the current stage throws at the turkey. */
function stageHazards(stage) {
  if (stage === 0) return [KIND_BALE, KIND_FENCE, KIND_BALE, KIND_FENCE, KIND_PUDDLE];
  if (stage === 1) return [KIND_BALE, KIND_FENCE, KIND_SCARECROW, KIND_PUDDLE, KIND_BALE];
  return [KIND_OVEN, KIND_KNIFE, KIND_BALE, KIND_FENCE, KIND_KNIFE];
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    vy: 0,
    onGround: true,
    sliding: false,
    slideTimer: 0,
    invulnerable: 0,
    runPhase: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_BALE, x: 0, y: 0, width: 0, height: 0, phase: 0, scored: false });
  }
  const state = {
    turkey,
    items,
    score: 0,
    cornPoints: 0,
    /** Points from near misses, corn streaks and hiding, kept apart from corn. */
    bonusPoints: 0,
    /** Corn picked up since the last hit; every fifth earns a streak bonus. */
    cornStreak: 0,
    lives: LIVES,
    distance: 0,
    speed: SPEED.start,
    stage: 0,
    /** Seconds since the stage changed; the banner and palette melt use it. */
    stageTime: 0,
    farmerGap: FARMER.startGap,
    elapsed: 0,
    spawnTimer: SPAWN.first,
    slowTimer: 0,
    escaped: false,
    caught: false,
    /** A short-lived message for the renderer: near miss, streak, hidden, stage. */
    notice: '',
    noticeTimer: 0,
  };

  /** Show a floating message for a couple of seconds. */
  function flash(message) {
    state.notice = message;
    state.noticeTimer = 2;
  }

  function reset() {
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.sliding = false;
    turkey.slideTimer = 0;
    turkey.invulnerable = 0;
    turkey.runPhase = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.cornPoints = 0;
    state.bonusPoints = 0;
    state.cornStreak = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.speed = SPEED.start;
    state.stage = 0;
    state.stageTime = 0;
    state.farmerGap = FARMER.startGap;
    state.elapsed = 0;
    state.spawnTimer = SPAWN.first;
    state.slowTimer = 0;
    state.escaped = false;
    state.caught = false;
    state.notice = '';
    state.noticeTimer = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnHazard() {
    const item = freeItem();
    if (item === null) return;
    const kinds = stageHazards(state.stage);
    const kind = kinds[Math.floor(random() * kinds.length)];
    const dims = HAZARDS[kind];
    item.active = true;
    item.kind = kind;
    item.width = dims.width;
    item.height = dims.height;
    item.x = FIELD.width + 40;
    item.y = FIELD.groundY - dims.height;
    item.phase = random() * Math.PI * 2;
    item.scored = false;
    // A corn arc over the hazard rewards the jump that clears it.
    if (random() < 0.45) spawnCornArc(item.x + dims.width / 2 - 40, FIELD.groundY - 190);
  }

  function spawnCornArc(centreX, topY) {
    for (let index = 0; index < CORN.arc; index += 1) {
      const item = freeItem();
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.width = CORN.size;
      item.height = CORN.size;
      item.x = centreX + index * 34;
      item.y = topY + Math.abs(index - 2) * 22;
      item.phase = 0;
      item.scored = false;
    }
  }

  function spawnHaystack() {
    const item = freeItem();
    if (item === null) return;
    const dims = HAZARDS.haystack;
    item.active = true;
    item.kind = KIND_HAYSTACK;
    item.width = dims.width;
    item.height = dims.height;
    // Offset from the hazard's spawn point: a haystack must never land on top of
    // the hazard it rolled in with, and the turkey meets them one at a time.
    item.x = FIELD.width + 40 + 260;
    item.y = FIELD.groundY - dims.height;
    item.phase = random() * Math.PI * 2;
    item.scored = false;
  }

  /**
   * True when the right edge is clear enough to spawn: no hazard sits within
   * SPAWN.minGapPx of where the new one would appear, so two obstacles can never
   * land on top of each other and the turkey always has a landing strip.
   */
  function clearToSpawn() {
    for (const item of items) {
      if (!item.active) continue;
      if (item.kind === KIND_CORN || item.kind === KIND_PUMPKIN || item.kind === KIND_HAYSTACK) continue;
      if (item.x > FIELD.width - SPAWN.minGapPx) return false;
    }
    return true;
  }

  function spawnPumpkin() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_PUMPKIN;
    item.width = 44;
    item.height = 38;
    item.x = FIELD.width + 40;
    item.y = FIELD.groundY - 38;
    item.phase = 0;
    item.scored = false;
  }

  function spawnInterval() {
    return Math.max(SPAWN.fastest, SPAWN.start - SPAWN.perMetre * state.distance);
  }

  /**
   * How close the turkey's feet came to clearing a hazard. A jump that sails just
   * over the top, or a slide that slips just under the knife, earns a near miss.
   */
  function clearedByWhisker(item) {
    if (item.kind === KIND_KNIFE) {
      const bladeBottom = FIELD.groundY - 50;
      const headroom = bladeBottom - (turkey.y + (turkey.sliding ? TURKEY.slideHeight : TURKEY.height));
      return turkey.sliding && headroom < 26;
    }
    if (item.kind === KIND_PUDDLE) return false;
    const feet = turkey.y + TURKEY.height;
    return !turkey.onGround && feet > item.y && feet - item.y < 70;
  }

  function turkeyBox() {
    const height = turkey.sliding ? TURKEY.slideHeight : TURKEY.height;
    return { x: turkey.x + 8, y: turkey.y + (TURKEY.height - height), width: TURKEY.width - 16, height };
  }

  /**
   * What the turkey can actually hit. The swinging knife hangs low: its blade ends
   * 50 pixels above the ground, so a sliding turkey (38 high) slips under it while a
   * standing or jumping one is caught by the blade.
   */
  function hazardBox(item) {
    if (item.kind === KIND_KNIFE) {
      return { x: item.x, y: FIELD.groundY - 150, width: item.width, height: 100 };
    }
    return item;
  }

  /**
   * One fixed step. `jump` and `slide` are the held inputs. With `harmless` set (the title
   * screen's backdrop) the world scrolls and hazards pass, but nothing touches the turkey
   * and nothing scores, so the title scene stays calm.
   */
  function step(dt, jump, slide, harmless) {
    // A finished run stays finished: stepping again after caught or escaped must
    // never take another life or bank another point.
    if (state.caught || state.escaped) return 0;
    let events = 0;
    state.elapsed += dt;
    const nextStage = state.distance >= STAGES[2].from ? 2 : state.distance >= STAGES[1].from ? 1 : 0;
    if (nextStage !== state.stage) {
      state.stage = nextStage;
      state.stageTime = 0;
      if (!harmless) {
        flash(`${STAGES[nextStage].name} — keep running!`);
        events |= EVENT_STAGE;
      }
    }
    state.stageTime += dt;
    if (state.noticeTimer > 0) state.noticeTimer = Math.max(0, state.noticeTimer - dt);

    const slow = state.slowTimer > 0 ? 0.55 : 1;
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    state.speed = Math.min(SPEED.max, SPEED.start + SPEED.perMetre * state.distance) * slow;
    state.distance += state.speed * dt * METRES_PER_PIXEL;
    if (!harmless) state.score = Math.floor(state.distance * POINTS_PER_METRE) + state.cornPoints + state.bonusPoints;

    // The turkey's legs: run, jump, fall, slide.
    if (jump && turkey.onGround && !turkey.sliding) {
      turkey.vy = -TURKEY.jumpSpeed;
      turkey.onGround = false;
      events |= EVENT_JUMP;
    }
    if (slide && turkey.onGround && !turkey.sliding) {
      turkey.sliding = true;
      turkey.slideTimer = TURKEY.slideTime;
      events |= EVENT_SLIDE;
    }
    if (turkey.sliding) {
      turkey.slideTimer -= dt;
      if (turkey.slideTimer <= 0 || !turkey.onGround) turkey.sliding = false;
    }
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= FIELD.groundY - TURKEY.height) {
      turkey.y = FIELD.groundY - TURKEY.height;
      turkey.vy = 0;
      turkey.onGround = true;
    }
    turkey.runPhase += dt * state.speed * 0.045;
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

    // The farmer gains on every hit and loses ground while the run stays clean.
    if (!harmless) {
      state.farmerGap = Math.min(FARMER.startGap, state.farmerGap + FARMER.recovery * dt);
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      if (clearToSpawn()) {
        spawnHazard();
        if (random() < 0.14) spawnPumpkin();
        if (random() < SPAWN.haystackChance) spawnHaystack();
        state.spawnTimer += spawnInterval();
      } else {
        // The edge is crowded: try again shortly instead of stacking hazards.
        state.spawnTimer = 0.12;
      }
    }

    const box = turkeyBox();
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      if (item.kind === KIND_KNIFE) item.phase += dt * 2.4;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      // A hazard that slips past the turkey's tail without touching it is cleared:
      // a whisker-clear earns a near-miss bonus.
      if (!item.scored && item.x + item.width < turkey.x + 8 && item.kind !== KIND_CORN && item.kind !== KIND_PUMPKIN) {
        item.scored = true;
        if (!harmless && item.kind !== KIND_HAYSTACK && clearedByWhisker(item)) {
          state.bonusPoints += NEAR_MISS_POINTS;
          flash(`CLOSE ONE! +${NEAR_MISS_POINTS}`);
          events |= EVENT_BONUS;
        }
      }
      if (harmless) continue;
      if (!overlaps(hazardBox(item), box)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.cornPoints += CORN.points;
        state.cornStreak += 1;
        events |= EVENT_CORN;
        if (state.cornStreak % STREAK_EVERY === 0) {
          state.bonusPoints += STREAK_POINTS;
          flash(`CORN STREAK x${state.cornStreak}! +${STREAK_POINTS}`);
          events |= EVENT_BONUS;
        }
      } else if (item.kind === KIND_PUMPKIN) {
        item.active = false;
        state.cornPoints += 25;
        state.cornStreak += 1;
        events |= EVENT_CORN;
      } else if (item.kind === KIND_HAYSTACK) {
        // Hay is soft: running through it costs nothing, but sliding through it
        // hides the turkey — the farmer loses the trail and the run banks points.
        item.active = false;
        if (turkey.sliding) {
          state.bonusPoints += HIDE_POINTS;
          state.farmerGap = Math.min(FARMER.startGap, state.farmerGap + HIDE_GAP_WON);
          turkey.invulnerable = Math.max(turkey.invulnerable, 1.2);
          flash(`HIDDEN IN THE HAY! +${HIDE_POINTS}`);
          events |= EVENT_BONUS;
        }
      } else if (item.kind === KIND_PUDDLE) {
        if (state.slowTimer === 0) state.slowTimer = 0.8;
        item.active = false;
      } else if (turkey.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.cornStreak = 0;
        state.farmerGap = Math.max(FARMER.minGap, state.farmerGap - FARMER.hitLoss);
        turkey.invulnerable = TURKEY.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          state.caught = true;
          events |= EVENT_OVER;
          break;
        }
      }
    }

    if (!harmless && !state.escaped && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
