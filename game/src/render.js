// Everything the player sees, drawn on one canvas in a fixed 1280 by 720 logical area
// that the renderer scales to the window. All art is vector shapes drawn here — no
// image files — in a warm autumn palette: the farmyard, the garden and the kitchen yard
// scroll past, the turkey runs, and the farmer chases behind it.
import { ESCAPE_DISTANCE, FARMER, FIELD, PALETTE, FONT, STAGES, STAGE_BLEND_METRES } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** Blend two hex colours; `amount` 0 is `from`, 1 is `to`. */
function mixColour(from, to, amount) {
  const a = Number.parseInt(from.slice(1), 16);
  const b = Number.parseInt(to.slice(1), 16);
  const red = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * amount);
  const green = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * amount);
  const blue = Math.round((a & 255) + ((b & 255) - (a & 255)) * amount);
  return `rgb(${red}, ${green}, ${blue})`;
}

/**
 * The stage's palette right now. For STAGE_BLEND_METRES after a boundary the colours
 * melt from the old stage into the new one instead of snapping.
 */
function stagePalette(state) {
  const stage = STAGES[state.stage];
  const previous = state.stage > 0 ? STAGES[state.stage - 1] : stage;
  const since = state.distance - stage.from;
  const blend = Math.min(1, Math.max(0, since / STAGE_BLEND_METRES));
  return {
    sky: stage.sky.map((colour, index) => mixColour(previous.sky[index], colour, blend)),
    hillFar: mixColour(previous.hillFar, stage.hillFar, blend),
    hillNear: mixColour(previous.hillNear, stage.hillNear, blend),
    ground: mixColour(previous.ground, stage.ground, blend),
    path: mixColour(previous.path, stage.path, blend),
    grass: mixColour(previous.grass, stage.grass, blend),
  };
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(state) {
    const palette = stagePalette(state);
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, palette.sky[0]);
    sky.addColorStop(0.55, palette.sky[1]);
    sky.addColorStop(1, palette.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low autumn sun with a soft glow.
    ctx.fillStyle = PALETTE.sun;
    ellipse(ctx, 1080, 120, 54, 54);
    ctx.fillStyle = 'rgba(255, 217, 122, 0.25)';
    ellipse(ctx, 1080, 120, 86, 86);
    // Clouds drift slower than the ground: parallax from the distance run.
    ctx.fillStyle = PALETTE.cloud;
    const scroll = state.distance * 50;
    for (let index = 0; index < 4; index += 1) {
      const base = index * 360 + 120;
      const x = ((base - scroll * 0.15) % 1560 + 1560) % 1560 - 140;
      const y = 70 + index * 46;
      ellipse(ctx, x, y, 64, 20);
      ellipse(ctx, x + 34, y + 8, 46, 16);
    }
    // The woods the turkey is running for: a dark tree line on the horizon that
    // grows as the run gets closer to escape.
    const woodsNear = Math.min(1, state.distance / ESCAPE_DISTANCE);
    if (woodsNear > 0.25) {
      ctx.fillStyle = PALETTE.woodsDark;
      const treeLine = FIELD.groundY - 30 - woodsNear * 26;
      for (let index = 0; index < 26; index += 1) {
        const tx = index * 52 + 10;
        const th = 34 + ((index * 37) % 26) * woodsNear;
        ctx.beginPath();
        ctx.moveTo(tx - 16, treeLine + 30);
        ctx.lineTo(tx, treeLine + 30 - th);
        ctx.lineTo(tx + 16, treeLine + 30);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawBarn(barnX) {
    ctx.fillStyle = PALETTE.barn;
    ctx.fillRect(barnX, 440, 190, 150);
    ctx.fillStyle = PALETTE.barnRoof;
    ctx.beginPath();
    ctx.moveTo(barnX - 14, 444);
    ctx.lineTo(barnX + 95, 372);
    ctx.lineTo(barnX + 204, 444);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a2018';
    ctx.fillRect(barnX + 70, 500, 50, 90);
  }

  /** Sunflowers in a row, for the garden stage. */
  function drawSunflowers(x, count, elapsed) {
    for (let index = 0; index < count; index += 1) {
      const sx = x + index * 46;
      const sway = Math.sin(elapsed * 1.4 + index) * 4;
      ctx.strokeStyle = '#4d7c2e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, FIELD.groundY);
      ctx.quadraticCurveTo(sx + sway, FIELD.groundY - 60, sx + sway, FIELD.groundY - 96);
      ctx.stroke();
      ctx.fillStyle = PALETTE.sunflower;
      ellipse(ctx, sx + sway, FIELD.groundY - 104, 18, 18);
      ctx.fillStyle = PALETTE.sunflowerCentre;
      ellipse(ctx, sx + sway, FIELD.groundY - 104, 8, 8);
    }
  }

  /** Pumpkins in a patch, for the garden stage. */
  function drawPumpkinPatch(x, count) {
    for (let index = 0; index < count; index += 1) {
      const px = x + index * 64;
      ctx.fillStyle = PALETTE.pumpkin;
      ellipse(ctx, px, FIELD.groundY - 14, 24, 18);
      ctx.strokeStyle = '#b34d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, FIELD.groundY - 30);
      ctx.quadraticCurveTo(px - 8, FIELD.groundY - 14, px, FIELD.groundY + 2);
      ctx.stroke();
      ctx.fillStyle = '#3a6a2a';
      ctx.fillRect(px - 2, FIELD.groundY - 34, 5, 8);
    }
  }

  /** The farmhouse with lit windows and a smoking chimney, for the kitchen yard. */
  function drawFarmhouse(houseX, elapsed) {
    ctx.fillStyle = PALETTE.houseWall;
    ctx.fillRect(houseX, 440, 210, 180);
    ctx.fillStyle = PALETTE.houseRoof;
    ctx.beginPath();
    ctx.moveTo(houseX - 16, 444);
    ctx.lineTo(houseX + 105, 368);
    ctx.lineTo(houseX + 226, 444);
    ctx.closePath();
    ctx.fill();
    // Chimney smoke curls up: the oven inside is already hot.
    ctx.fillStyle = PALETTE.smoke;
    for (let index = 0; index < 4; index += 1) {
      const rise = ((elapsed * 22 + index * 26) % 104);
      const puff = 10 + rise * 0.14;
      ellipse(ctx, houseX + 178 + Math.sin(rise * 0.09) * 10, 372 - rise, puff, puff * 0.7);
    }
    ctx.fillStyle = PALETTE.houseRoof;
    ctx.fillRect(houseX + 168, 348, 22, 40);
    // Lit windows: dinner is being prepared inside.
    ctx.fillStyle = PALETTE.windowLit;
    ctx.fillRect(houseX + 26, 480, 36, 44);
    ctx.fillRect(houseX + 148, 480, 36, 44);
    ctx.fillStyle = '#5a2018';
    ctx.fillRect(houseX + 88, 520, 40, 100);
    ctx.fillStyle = PALETTE.ovenGlow;
    ctx.fillRect(houseX + 26, 480, 36, 6);
    ctx.fillRect(houseX + 148, 480, 36, 6);
  }

  /** A washing line with flapping sheets, for the kitchen yard. */
  function drawClothesline(lineX, elapsed) {
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, FIELD.groundY - 130);
    ctx.lineTo(lineX + 150, FIELD.groundY - 130);
    ctx.stroke();
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(lineX - 4, FIELD.groundY - 130, 8, 130);
    ctx.fillRect(lineX + 146, FIELD.groundY - 130, 8, 130);
    for (let index = 0; index < 3; index += 1) {
      const flap = Math.sin(elapsed * 3 + index * 2) * 5;
      ctx.fillStyle = index === 1 ? '#c0392b' : '#e8e0d0';
      ctx.fillRect(lineX + 16 + index * 46, FIELD.groundY - 128, 34, 44 + flap);
    }
  }

  function drawFarm(state) {
    const palette = stagePalette(state);
    const scroll = state.distance * 50;
    // Far hill, in the stage's colours.
    ctx.fillStyle = palette.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 700, 545);
    ctx.quadraticCurveTo(1020, 600, 1280, 520);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.lineTo(0, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Stage scenery slides past slowly: the barn in the farmyard, sunflowers and
    // pumpkin patches in the garden, the farmhouse and washing line by the kitchen.
    if (state.stage === 0) {
      const barnX = 180 - ((scroll * 0.3) % 2200);
      for (const bx of [barnX, barnX + 2200]) {
        if (bx < -260 || bx > FIELD.width + 60) continue;
        drawBarn(bx);
      }
    } else if (state.stage === 1) {
      const flowersX = 120 - ((scroll * 0.3) % 1900);
      for (const fx of [flowersX, flowersX + 1900]) {
        if (fx < -260 || fx > FIELD.width + 60) continue;
        drawSunflowers(fx, 5, state.elapsed);
      }
      const patchX = 700 - ((scroll * 0.32) % 1900);
      for (const px of [patchX, patchX + 1900]) {
        if (px < -300 || px > FIELD.width + 60) continue;
        drawPumpkinPatch(px, 4);
      }
    } else {
      const houseX = 60 - ((scroll * 0.3) % 2300);
      for (const hx of [houseX, houseX + 2300]) {
        if (hx < -280 || hx > FIELD.width + 60) continue;
        drawFarmhouse(hx, state.elapsed);
      }
      const lineX = 900 - ((scroll * 0.3) % 2300);
      for (const lx of [lineX, lineX + 2300]) {
        if (lx < -220 || lx > FIELD.width + 60) continue;
        drawClothesline(lx, state.elapsed);
      }
    }
    // Near hill.
    ctx.fillStyle = palette.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.quadraticCurveTo(420, 540, 860, 590);
    ctx.quadraticCurveTo(1100, 615, 1280, 575);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.lineTo(0, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Fence posts marching past with the ground.
    ctx.fillStyle = PALETTE.fenceWood;
    const postGap = 110;
    const offset = scroll % postGap;
    for (let x = -offset; x < FIELD.width + postGap; x += postGap) {
      ctx.fillRect(x, FIELD.groundY - 58, 10, 58);
      ctx.fillRect(x - 4, FIELD.groundY - 64, 18, 8);
    }
    ctx.fillRect(0, FIELD.groundY - 44, FIELD.width, 6);
    // The ground: dirt path with grass tufts, in the stage's colours.
    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = palette.path;
    ctx.fillRect(0, FIELD.groundY + 26, FIELD.width, 34);
    ctx.fillStyle = palette.grass;
    for (let index = 0; index < 14; index += 1) {
      const x = ((index * 173 - scroll) % 1400 + 1400) % 1400 - 60;
      ctx.fillRect(x, FIELD.groundY + 8, 4, 12);
      ctx.fillRect(x + 6, FIELD.groundY + 4, 4, 16);
    }
  }

  function drawTurkey(turkey, state) {
    if (turkey.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0) return;
    const x = turkey.x;
    const ground = FIELD.groundY;
    const sliding = turkey.sliding;
    const bodyY = sliding ? ground - 30 : turkey.y + 34;
    const legSwing = turkey.onGround ? Math.sin(turkey.runPhase) * 14 : 0;
    ctx.save();
    ctx.translate(x + 43, bodyY);
    // Tail fan, fanned behind the body.
    ctx.fillStyle = PALETTE.turkeyTail[0];
    ctx.beginPath();
    ctx.moveTo(-34, -6);
    ctx.quadraticCurveTo(-72, -52, -58, -72);
    ctx.quadraticCurveTo(-40, -48, -26, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyTail[1];
    ctx.beginPath();
    ctx.moveTo(-30, -10);
    ctx.quadraticCurveTo(-78, -30, -74, -58);
    ctx.quadraticCurveTo(-48, -34, -22, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyTail[2];
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.quadraticCurveTo(-70, -6, -76, -28);
    ctx.quadraticCurveTo(-44, -12, -18, -18);
    ctx.closePath();
    ctx.fill();
    // Legs: running scissor, tucked while jumping, trailing while sliding.
    ctx.strokeStyle = '#c98a4b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    if (sliding) {
      ctx.beginPath();
      ctx.moveTo(-8, 22);
      ctx.lineTo(-30, 30);
      ctx.moveTo(6, 22);
      ctx.lineTo(-14, 30);
      ctx.stroke();
    } else if (!turkey.onGround) {
      ctx.beginPath();
      ctx.moveTo(-8, 22);
      ctx.lineTo(-2, 32);
      ctx.moveTo(6, 22);
      ctx.lineTo(14, 30);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-8, 20);
      ctx.lineTo(-8 + legSwing, 32);
      ctx.moveTo(6, 20);
      ctx.lineTo(6 - legSwing, 32);
      ctx.stroke();
    }
    // Body, stretched long while sliding.
    ctx.fillStyle = PALETTE.turkeyBody;
    if (sliding) ellipse(ctx, 0, 4, 46, 20);
    else ellipse(ctx, 0, 0, 40, 28);
    // Wing, flapping with the run.
    ctx.fillStyle = PALETTE.turkeyWing;
    const flap = turkey.onGround ? Math.sin(turkey.runPhase * 2) * 4 : -6;
    ctx.beginPath();
    ctx.ellipse(-4, -2 + flap, 22, 12, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head, beak and wattle at the front.
    ctx.fillStyle = PALETTE.turkeyHead;
    ellipse(ctx, 36, -24, 13, 12);
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(46, -26);
    ctx.lineTo(60, -21);
    ctx.lineTo(46, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, 42, -12, 5, 8);
    ctx.fillStyle = '#241a12';
    ellipse(ctx, 40, -27, 2.5, 2.5);
    ctx.restore();
  }

  function drawFarmer(state) {
    const x = state.turkey.x - state.farmerGap;
    if (x < -160) return;
    const ground = FIELD.groundY;
    const close = state.farmerGap <= FARMER.closeGap;
    const lost = state.farmerGap >= FARMER.lostGap;
    const swing = Math.sin(state.turkey.runPhase * 1.1) * 12;
    // When he is right behind the turkey he runs bigger and faster-looking.
    const bulk = close ? 1.12 : 1;
    ctx.save();
    ctx.translate(x + 40, ground);
    ctx.scale(bulk, bulk);
    // Legs, mid-stride.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.lineTo(-6 + swing, 0);
    ctx.moveTo(8, -52);
    ctx.lineTo(8 - swing, 0);
    ctx.stroke();
    // Overalls and shirt.
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-16, -96, 34, 48);
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.fillRect(-16, -118, 34, 26);
    // Reaching arm when close: he is grabbing for the turkey.
    if (close) {
      ctx.strokeStyle = PALETTE.farmerShirt;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(14, -108);
      ctx.lineTo(44, -96 + Math.sin(state.elapsed * 9) * 5);
      ctx.stroke();
      ctx.fillStyle = PALETTE.farmerSkin;
      ellipse(ctx, 46, -96 + Math.sin(state.elapsed * 9) * 5, 7, 7);
    }
    // Head and straw hat. Lost the trail: he looks around, hand shading his eyes.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, 2, -132, 13, 13);
    if (lost) {
      ctx.fillStyle = PALETTE.farmerSkin;
      ctx.fillRect(10, -152, 16, 5);
      text(ctx, '?', 30, -150, 26, PALETTE.warning, 'left');
    }
    if (close) {
      // Angry eyes and a shout when he is about to catch the turkey.
      ctx.fillStyle = '#ff5340';
      ellipse(ctx, 6, -135, 3, 3);
      ellipse(ctx, 12, -135, 3, 3);
      text(ctx, '!', 34, -158, 34, PALETTE.danger, 'left');
    } else {
      ctx.fillStyle = '#241a12';
      ellipse(ctx, 7, -134, 2, 2);
    }
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.fillRect(-16, -142, 38, 6);
    ctx.fillRect(-10, -158, 24, 16);
    // Pitchfork, carried high while he chases.
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, -110);
    ctx.lineTo(34, -168);
    ctx.stroke();
    ctx.strokeStyle = '#c9ced6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, -168);
    ctx.lineTo(28, -184);
    ctx.moveTo(34, -168);
    ctx.lineTo(34, -186);
    ctx.moveTo(34, -168);
    ctx.lineTo(40, -184);
    ctx.stroke();
    ctx.restore();
  }

  function drawHazards(state) {
    for (const item of state.items) {
      if (!item.active) continue;
      const x = item.x;
      const y = item.y;
      if (item.kind === 'bale') {
        ctx.fillStyle = PALETTE.hay;
        roundRect(ctx, x, y, item.width, item.height, 12);
        ctx.fill();
        ctx.strokeStyle = PALETTE.hayBand;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 20);
        ctx.lineTo(x + item.width - 6, y + 20);
        ctx.moveTo(x + 6, y + 44);
        ctx.lineTo(x + item.width - 6, y + 44);
        ctx.stroke();
      } else if (item.kind === 'fence') {
        ctx.fillStyle = PALETTE.fenceWood;
        ctx.fillRect(x, y, 8, item.height);
        ctx.fillRect(x + item.width - 8, y, 8, item.height);
        ctx.fillRect(x - 6, y + 22, item.width + 12, 8);
        ctx.fillRect(x - 6, y + 52, item.width + 12, 8);
      } else if (item.kind === 'puddle') {
        ctx.fillStyle = '#5a8fc9';
        ellipse(ctx, x + item.width / 2, y + item.height / 2, item.width / 2, item.height / 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ellipse(ctx, x + item.width / 2 - 20, y + 6, 26, 4);
      } else if (item.kind === 'oven') {
        // A hot oven, door glowing and flames licking out of the top vent.
        ctx.fillStyle = PALETTE.ovenBody;
        roundRect(ctx, x, y, item.width, item.height, 8);
        ctx.fill();
        const flicker = 0.75 + Math.sin(state.elapsed * 11 + item.phase) * 0.25;
        ctx.fillStyle = `rgba(255, 122, 42, ${flicker})`;
        roundRect(ctx, x + 18, y + 56, item.width - 36, 52, 6);
        ctx.fill();
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 100);
        ctx.quadraticCurveTo(x + 36, y + 78, x + 45, y + 92);
        ctx.quadraticCurveTo(x + 54, y + 76, x + 60, y + 100);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2a2a2e';
        ctx.fillRect(x + item.width - 30, y - 26, 16, 26);
        ctx.fillStyle = `rgba(255, 122, 42, ${0.25 + flicker * 0.2})`;
        ellipse(ctx, x + item.width - 22, y - 34, 12, 8);
        ctx.fillStyle = '#ffb37a';
        text(ctx, 'HOT!', x + item.width / 2, y + 30, 15, '#ffb37a', 'center');
      } else if (item.kind === 'knife') {
        // Wooden frame and the rope the blade swings from.
        ctx.fillStyle = PALETTE.fenceWood;
        ctx.fillRect(x - 34, FIELD.groundY - 190, 10, 190);
        ctx.fillRect(x + 24, FIELD.groundY - 190, 10, 190);
        ctx.fillRect(x - 34, FIELD.groundY - 190, 68, 10);
        // A red danger shadow on the ground marks where the blade sweeps.
        ctx.fillStyle = 'rgba(255, 83, 64, 0.18)';
        const sweep = Math.sin(item.phase) * 34;
        ellipse(ctx, x + 15 + sweep, FIELD.groundY - 2, 46, 7);
        const sway = Math.sin(item.phase) * 0.45;
        ctx.save();
        ctx.translate(x + 15, FIELD.groundY - 180);
        ctx.rotate(sway);
        ctx.strokeStyle = '#d9c9a0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 96);
        ctx.stroke();
        ctx.fillStyle = PALETTE.knifeHandle;
        ctx.fillRect(-7, 92, 14, 18);
        ctx.fillStyle = PALETTE.knifeBlade;
        ctx.beginPath();
        ctx.moveTo(-11, 110);
        ctx.lineTo(11, 110);
        ctx.lineTo(0, 158);
        ctx.closePath();
        ctx.fill();
        // A glint that flashes as the blade swings through the light.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(-4, 116);
        ctx.lineTo(4, 116);
        ctx.lineTo(0, 140);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        text(ctx, 'SLIDE!', x + 15, FIELD.groundY - 200, 15, PALETTE.warning, 'center');
      } else if (item.kind === 'haystack') {
        // A soft haystack to slide through and hide in: golden, inviting, safe.
        const wobble = Math.sin(item.phase) * 3;
        ctx.fillStyle = PALETTE.hay;
        ctx.beginPath();
        ctx.moveTo(x, y + item.height);
        ctx.quadraticCurveTo(x + 6, y + 18 + wobble, x + item.width / 2, y + 2);
        ctx.quadraticCurveTo(x + item.width - 6, y + 18 - wobble, x + item.width, y + item.height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PALETTE.hayBand;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 26);
        ctx.quadraticCurveTo(x + item.width / 2, y + 18, x + item.width - 8, y + 26);
        ctx.moveTo(x + 12, y + 48);
        ctx.quadraticCurveTo(x + item.width / 2, y + 40, x + item.width - 12, y + 48);
        ctx.stroke();
        text(ctx, 'HIDE!', x + item.width / 2, y - 10, 15, PALETTE.warning, 'center');
      } else if (item.kind === 'scarecrow') {
        ctx.strokeStyle = '#6a4a2a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x + 30, y + item.height);
        ctx.lineTo(x + 30, y);
        ctx.moveTo(x + 6, y + 34);
        ctx.lineTo(x + 54, y + 34);
        ctx.stroke();
        ctx.fillStyle = '#4a7a3a';
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 4);
        ctx.lineTo(x + 6, y + 34);
        ctx.lineTo(x + 54, y + 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.farmerHat;
        ctx.fillRect(x + 16, y - 6, 28, 6);
        ctx.fillRect(x + 21, y - 18, 18, 12);
      } else if (item.kind === 'corn') {
        const bob = Math.sin(state.elapsed * 4 + item.x * 0.05) * 3;
        ctx.fillStyle = PALETTE.corn;
        ellipse(ctx, x + 13, y + 13 + bob, 11, 15);
        ctx.fillStyle = PALETTE.cornHusk;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 22 + bob);
        ctx.lineTo(x + 10, y + 30 + bob);
        ctx.lineTo(x + 14, y + 20 + bob);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === 'pumpkin') {
        ctx.fillStyle = PALETTE.pumpkin;
        ellipse(ctx, x + 22, y + 20, 22, 18);
        ctx.strokeStyle = '#b34d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 22, y + 4);
        ctx.quadraticCurveTo(x + 14, y + 20, x + 22, y + 36);
        ctx.moveTo(x + 22, y + 4);
        ctx.quadraticCurveTo(x + 30, y + 20, x + 22, y + 36);
        ctx.stroke();
        ctx.fillStyle = '#3a6a2a';
        ctx.fillRect(x + 19, y - 2, 6, 8);
      }
    }
  }

  /** Dust kicked up by running feet, kept inside the renderer: presentation only. */
  const dust = [];
  let lastLives = 3;
  let lastPuffAt = 0;

  function puffDust(x, y, count, colour) {
    for (let index = 0; index < count; index += 1) {
      if (dust.length >= 60) return;
      dust.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 6,
        vx: -30 - Math.random() * 40,
        vy: -14 - Math.random() * 22,
        life: 0.5 + Math.random() * 0.3,
        age: 0,
        size: 5 + Math.random() * 7,
        colour,
      });
    }
  }

  function drawDust(state, dt) {
    const turkey = state.turkey;
    // The first frame only learns how many lives there are; no burst for it.
    if (!drawDust.started) {
      drawDust.started = true;
      lastLives = state.lives;
    }
    // A puff every few strides while running, a steady trail while sliding.
    if (turkey.onGround && !turkey.sliding && state.elapsed - lastPuffAt > 0.16) {
      lastPuffAt = state.elapsed;
      puffDust(turkey.x + 20, FIELD.groundY - 4, 1, 'rgba(201, 154, 91, 0.7)');
    }
    if (turkey.sliding) puffDust(turkey.x + 10, FIELD.groundY - 4, 1, 'rgba(201, 154, 91, 0.5)');
    if (state.lives < lastLives) {
      puffDust(turkey.x + 43, turkey.y + 30, 14, 'rgba(138, 82, 48, 0.9)');
      puffDust(turkey.x + 43, turkey.y + 30, 8, 'rgba(226, 163, 60, 0.9)');
    }
    lastLives = state.lives;
    for (let index = dust.length - 1; index >= 0; index -= 1) {
      const puff = dust[index];
      puff.age += dt;
      if (puff.age >= puff.life) {
        dust.splice(index, 1);
        continue;
      }
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.vy += 30 * dt;
      const fade = 1 - puff.age / puff.life;
      ctx.fillStyle = puff.colour.replace(/[\d.]+\)$/, `${(0.7 * fade).toFixed(2)})`);
      ellipse(ctx, puff.x, puff.y, puff.size * fade + 2, puff.size * fade * 0.7 + 2);
    }
  }

  function drawHud(state, best) {
    // Top bar: score, distance and stage, lives.
    ctx.fillStyle = 'rgba(36, 26, 18, 0.55)';
    roundRect(ctx, 16, 14, 300, 64, 12);
    ctx.fill();
    text(ctx, 'SCORE', 32, 40, 15, PALETTE.muted);
    text(ctx, String(state.score), 32, 66, 28, PALETTE.text);
    text(ctx, 'DISTANCE', 640, 40, 15, PALETTE.muted, 'center');
    text(ctx, `${Math.floor(state.distance)} m`, 640, 66, 28, PALETTE.text, 'center');
    text(ctx, STAGES[state.stage].name, 640, 92, 14, STAGES[state.stage].colour, 'center');
    ctx.fillStyle = 'rgba(36, 26, 18, 0.55)';
    roundRect(ctx, 964, 14, 300, 64, 12);
    ctx.fill();
    text(ctx, 'LIVES', 980, 40, 15, PALETTE.muted);
    for (let index = 0; index < 3; index += 1) {
      const cx = 1000 + index * 34;
      const cy = 56;
      ctx.fillStyle = index < state.lives ? PALETTE.heart : PALETTE.heartEmpty;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.bezierCurveTo(cx - 12, cy - 4, cx - 6, cy - 12, cx, cy - 4);
      ctx.bezierCurveTo(cx + 6, cy - 12, cx + 12, cy - 4, cx, cy + 8);
      ctx.fill();
    }
    if (best > 0) text(ctx, `BEST ${best}`, 1248, 40, 15, PALETTE.muted, 'right');
    // The run to the woods: a progress bar across the top, with the farmer's
    // closing gap shown as a red marker chasing the turkey's dot.
    const barX = 340;
    const barWidth = 600;
    const barY = 96;
    ctx.fillStyle = 'rgba(36, 26, 18, 0.55)';
    roundRect(ctx, barX - 8, barY - 8, barWidth + 16, 26, 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 232, 0.25)';
    roundRect(ctx, barX, barY, barWidth, 10, 5);
    ctx.fill();
    const progress = Math.min(1, state.distance / ESCAPE_DISTANCE);
    ctx.fillStyle = PALETTE.grass;
    roundRect(ctx, barX, barY, Math.max(10, barWidth * progress), 10, 5);
    ctx.fill();
    // The turkey's dot, and the farmer's dot closing in from behind it.
    const turkeyDot = barX + barWidth * progress;
    const farmerDot = Math.max(barX, turkeyDot - (state.farmerGap / FARMER.startGap) * 90);
    ctx.fillStyle = PALETTE.danger;
    ellipse(ctx, farmerDot, barY + 5, 6, 6);
    ctx.fillStyle = PALETTE.text;
    ellipse(ctx, turkeyDot, barY + 5, 6, 6);
    // A little pine at the end of the bar: the woods the turkey is running for.
    const treeX = barX + barWidth + 16;
    ctx.fillStyle = PALETTE.woods;
    ctx.beginPath();
    ctx.moveTo(treeX - 9, barY + 12);
    ctx.lineTo(treeX, barY - 8);
    ctx.lineTo(treeX + 9, barY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(treeX - 2, barY + 10, 4, 6);
    text(ctx, 'FARMER', 980, 100, 13, PALETTE.muted);
    const gapRatio = 1 - state.farmerGap / FARMER.startGap;
    ctx.fillStyle = 'rgba(255, 246, 232, 0.25)';
    roundRect(ctx, 1040, barY - 2, 120, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.farmerGap <= FARMER.closeGap ? PALETTE.danger : PALETTE.warning;
    roundRect(ctx, 1040, barY - 2, Math.max(8, 120 * gapRatio), 12, 6);
    ctx.fill();
    text(ctx, 'SPACE jump  •  ↓ slide  •  P pause', 24, 700, 15, PALETTE.muted);
    // A flashing warning while the farmer is close enough to grab the turkey.
    if (state.farmerGap <= FARMER.closeGap && Math.floor(state.elapsed * 4) % 2 === 0) {
      text(ctx, "HE'S RIGHT BEHIND YOU!", 640, 150, 26, PALETTE.danger, 'center');
    }
    // Short-lived notices: near misses, streaks, hiding, stage changes.
    if (state.noticeTimer > 0 && state.notice) {
      const fade = Math.min(1, state.noticeTimer);
      ctx.font = `700 22px ${FONT}`;
      ctx.textAlign = 'center';
      const boxWidth = ctx.measureText(state.notice).width + 36;
      ctx.fillStyle = `rgba(36, 26, 18, ${0.65 * fade})`;
      roundRect(ctx, 640 - boxWidth / 2, 168, boxWidth, 40, 12);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 246, 232, ${fade})`;
      ctx.fillText(state.notice, 640, 196);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(36, 26, 18, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(36, 26, 18, 0.72)';
    roundRect(ctx, 250, 110, 780, 440, 20);
    ctx.fill();
    text(ctx, 'TURKEY RUN', 640, 210, 76, PALETTE.text, 'center');
    text(ctx, 'A Thanksgiving Escape', 640, 256, 28, PALETTE.muted, 'center');
    text(ctx, 'The farmer is coming for dinner. Run 1000 m for the woods —', 640, 316, 22, PALETTE.text, 'center');
    text(ctx, 'jump the fences and the oven, slide under the knife, hide in the hay.', 640, 348, 22, PALETTE.text, 'center');
    text(ctx, 'FARMYARD  →  GARDEN  →  KITCHEN YARD', 640, 396, 19, PALETTE.sun, 'center');
    text(ctx, 'SPACE or click — jump      ↓ — slide      P — pause', 640, 436, 20, PALETTE.sun, 'center');
    text(ctx, 'Corn +10   •   Pumpkin +25   •   Close call +5   •   Hide +15', 640, 472, 18, PALETTE.muted, 'center');
    if (best > 0) text(ctx, `Best score: ${best}`, 640, 508, 20, PALETTE.muted, 'center');
    const blink = Math.floor(state.elapsed * 2) % 2 === 0;
    if (blink) text(ctx, 'Press SPACE or click to run', 640, 534, 24, PALETTE.text, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(36, 26, 18, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'PAUSED', 640, 340, 64, PALETTE.text, 'center');
    text(ctx, 'Press P to run on', 640, 390, 24, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.escaped) {
      // The woods, at last: pine trees frame the escape.
      ctx.fillStyle = PALETTE.woodsDark;
      for (let index = 0; index < 9; index += 1) {
        const tx = 60 + index * 150;
        ctx.beginPath();
        ctx.moveTo(tx - 42, 720);
        ctx.lineTo(tx, 480);
        ctx.lineTo(tx + 42, 720);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(36, 26, 18, 0.8)';
    roundRect(ctx, 340, 150, 600, 360, 20);
    ctx.fill();
    if (state.escaped) {
      text(ctx, 'ESCAPED!', 640, 250, 72, '#8fd07a', 'center');
      text(ctx, 'You reached the woods. The turkey lives', 640, 306, 24, PALETTE.text, 'center');
      text(ctx, 'to run another Thanksgiving.', 640, 338, 24, PALETTE.text, 'center');
    } else {
      text(ctx, 'CAUGHT!', 640, 250, 72, '#e5534b', 'center');
      text(ctx, 'The farmer got you. Dinner is served...', 640, 306, 24, PALETTE.text, 'center');
      text(ctx, 'unless you run again.', 640, 338, 24, PALETTE.text, 'center');
      text(ctx, `Caught in the ${STAGES[state.stage].name.toLowerCase()} — so close to the woods.`, 640, 372, 19, PALETTE.muted, 'center');
    }
    text(ctx, `Score ${state.score}   •   Distance ${Math.floor(state.distance)} m`, 640, 410, 24, PALETTE.text, 'center');
    text(ctx, `Corn ${state.cornPoints}   •   Bonuses ${state.bonusPoints}   •   Best ${Math.max(best, state.score)}`, 640, 446, 20, PALETTE.muted, 'center');
    const blink = Math.floor(state.elapsed * 2) % 2 === 0;
    if (blink) text(ctx, 'Press SPACE to run again', 640, 492, 24, PALETTE.text, 'center');
  }

  /** Paint the world and the screen over it. */
  let lastDrawnElapsed = 0;
  function draw(state, screen, best) {
    const dt = Math.max(0, state.elapsed - lastDrawnElapsed);
    lastDrawnElapsed = state.elapsed;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#241a12';
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    const offsetX = (width - FIELD.width * scale) / 2;
    const offsetY = (height - FIELD.height * scale) / 2;
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    drawSky(state);
    drawFarm(state);
    drawHazards(state);
    drawFarmer(state);
    drawTurkey(state.turkey, state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawDust(state, dt);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw };
}
