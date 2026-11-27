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
  LIVES,
  POOL_SIZE,
  SPAWN,
  SPEED,
  STAGES,
  STEP,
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

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;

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
    lives: LIVES,
    distance: 0,
    speed: SPEED.start,
    stage: 0,
    farmerGap: FARMER.startGap,
    elapsed: 0,
    spawnTimer: SPAWN.first,
    slowTimer: 0,
    escaped: false,
    caught: false,
  };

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
    state.lives = LIVES;
    state.distance = 0;
    state.speed = SPEED.start;
    state.stage = 0;
    state.farmerGap = FARMER.startGap;
    state.elapsed = 0;
    state.spawnTimer = SPAWN.first;
    state.slowTimer = 0;
    state.escaped = false;
    state.caught = false;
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
    let events = 0;
    state.elapsed += dt;
    state.stage = state.distance >= STAGES[2].from ? 2 : state.distance >= STAGES[1].from ? 1 : 0;

    const slow = state.slowTimer > 0 ? 0.55 : 1;
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    state.speed = Math.min(SPEED.max, SPEED.start + SPEED.perMetre * state.distance) * slow;
    state.distance += state.speed * dt * METRES_PER_PIXEL;
    if (!harmless) state.score = Math.floor(state.distance / 10) + state.cornPoints;

    // The turkey's legs: run, jump, fall, slide.
    if (jump && turkey.onGround && !turkey.sliding) {
      turkey.vy = -TURKEY.jumpSpeed;
      turkey.onGround = false;
    }
    if (slide && turkey.onGround && !turkey.sliding) {
      turkey.sliding = true;
      turkey.slideTimer = TURKEY.slideTime;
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
      spawnHazard();
      if (random() < 0.14) spawnPumpkin();
      state.spawnTimer += spawnInterval();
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
      if (harmless) continue;
      if (!overlaps(hazardBox(item), box)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.cornPoints += CORN.points;
        events |= EVENT_CORN;
      } else if (item.kind === KIND_PUMPKIN) {
        item.active = false;
        state.cornPoints += 25;
        events |= EVENT_CORN;
      } else if (item.kind === KIND_PUDDLE) {
        if (state.slowTimer === 0) state.slowTimer = 0.8;
        item.active = false;
      } else if (turkey.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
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
