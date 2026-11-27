// Everything the player sees, drawn on one canvas in a fixed 1280 by 720 logical area
// that the renderer scales to the window. All art is vector shapes drawn here — no
// image files — in a warm autumn palette: the farmyard, the garden and the kitchen yard
// scroll past, the turkey runs, and the farmer chases behind it.
import { FIELD, PALETTE, FONT, STAGES } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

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
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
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

  function drawFarm(state) {
    const scroll = state.distance * 50;
    // Far hill and the barn that marks the farmyard.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 700, 545);
    ctx.quadraticCurveTo(1020, 600, 1280, 520);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.lineTo(0, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // The barn slides past slowly, then the farmhouse takes over in the kitchen yard.
    // A second barn trails one full cycle behind, so the wrap is seamless.
    const barnX = 180 - ((scroll * 0.3) % 2200);
    for (const bx of [barnX, barnX + 2200]) {
      if (bx < -260 || bx > FIELD.width + 60) continue;
      drawBarn(bx);
    }
    // Near hill.
    ctx.fillStyle = PALETTE.hillNear;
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
    // The ground: dirt path with grass tufts.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.path;
    ctx.fillRect(0, FIELD.groundY + 26, FIELD.width, 34);
    ctx.fillStyle = PALETTE.grass;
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
    const swing = Math.sin(state.turkey.runPhase * 1.1) * 12;
    ctx.save();
    ctx.translate(x + 40, ground);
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
    // Head and straw hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, 2, -132, 13, 13);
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
        ctx.fillStyle = PALETTE.ovenBody;
        roundRect(ctx, x, y, item.width, item.height, 8);
        ctx.fill();
        ctx.fillStyle = PALETTE.ovenGlow;
        roundRect(ctx, x + 18, y + 56, item.width - 36, 52, 6);
        ctx.fill();
        ctx.fillStyle = '#2a2a2e';
        ctx.fillRect(x + item.width - 30, y - 26, 16, 26);
        ctx.fillStyle = 'rgba(255, 122, 42, 0.35)';
        ellipse(ctx, x + item.width - 22, y - 34, 12, 8);
        ctx.fillStyle = PALETTE.text;
        text(ctx, 'OVEN', x + item.width / 2, y + 30, 15, PALETTE.text, 'center');
      } else if (item.kind === 'knife') {
        // Wooden frame and the rope the blade swings from.
        ctx.fillStyle = PALETTE.fenceWood;
        ctx.fillRect(x - 34, FIELD.groundY - 190, 10, 190);
        ctx.fillRect(x + 24, FIELD.groundY - 190, 10, 190);
        ctx.fillRect(x - 34, FIELD.groundY - 190, 68, 10);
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
        ctx.restore();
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
    text(ctx, 'SPACE jump  •  ↓ slide  •  P pause', 24, 700, 15, PALETTE.muted);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(36, 26, 18, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(36, 26, 18, 0.72)';
    roundRect(ctx, 290, 130, 700, 380, 20);
    ctx.fill();
    text(ctx, 'TURKEY RUN', 640, 230, 76, PALETTE.text, 'center');
    text(ctx, 'A Thanksgiving Escape', 640, 276, 28, PALETTE.muted, 'center');
    text(ctx, 'The farmer is coming. Run for the woods,', 640, 340, 22, PALETTE.text, 'center');
    text(ctx, 'jump the fences and the oven, slide under the knife.', 640, 372, 22, PALETTE.text, 'center');
    text(ctx, 'SPACE or click — jump      ↓ — slide      P — pause', 640, 428, 20, PALETTE.sun, 'center');
    if (best > 0) text(ctx, `Best score: ${best}`, 640, 466, 20, PALETTE.muted, 'center');
    const blink = Math.floor(state.elapsed * 2) % 2 === 0;
    if (blink) text(ctx, 'Press SPACE or click to run', 640, 500, 24, PALETTE.text, 'center');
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
    }
    text(ctx, `Score ${state.score}   •   Distance ${Math.floor(state.distance)} m`, 640, 400, 24, PALETTE.text, 'center');
    text(ctx, `Best ${Math.max(best, state.score)}`, 640, 436, 20, PALETTE.muted, 'center');
    const blink = Math.floor(state.elapsed * 2) % 2 === 0;
    if (blink) text(ctx, 'Press SPACE to run again', 640, 486, 24, PALETTE.text, 'center');
  }

  /** Paint the world and the screen over it. */
  function draw(state, screen, best) {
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
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw };
}
