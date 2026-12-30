// High-Definition procedural Canvas 2D sprite & prop renderers (drawn in logical 224x256 space at 4x HD resolution)

export function drawJumpman(ctx, player, globalTime = 0) {
  ctx.save();
  ctx.translate(player.x, player.y);

  if (player.dead) {
    // Classic tumbling death animation + halo
    const spin = globalTime * 16;
    ctx.save();
    ctx.translate(0, -8);
    ctx.rotate(spin);
    drawJumpmanBody(ctx, 1, 'idle', false, 0);
    ctx.restore();

    // Angel halo above head
    ctx.strokeStyle = '#ffe55c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -18, 4.5, 1.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (player.climbing) {
    const step = Math.sin(player.climbAnim);
    drawJumpmanClimbing(ctx, step);
    ctx.restore();
    return;
  }

  const facing = player.facing >= 0 ? 1 : -1;
  ctx.scale(facing, 1);

  const hasHammer = player.hammerTimer > 0;
  const pose = !player.onGround
    ? 'jump'
    : Math.abs(player.vx) > 2
      ? 'run'
      : 'idle';

  const anim = player.walkAnim || 0;
  drawJumpmanBody(ctx, 1, pose, hasHammer, player.hammerSwingPhase || 0, anim);

  if (hasHammer) {
    const warnFlash = player.hammerTimer <= 2.5 && Math.floor(globalTime * 14) % 2 === 0;
    drawSwingingHammer(ctx, player.hammerSwingPhase || 0, warnFlash);
  }

  ctx.restore();
}

function drawJumpmanBody(ctx, _dir, pose, hasHammer, swingPhase, walkAnim = 0) {
  const stride = pose === 'run' ? Math.sin(walkAnim) * 2.5 : 0;

  // Drop shadow on floor
  if (pose !== 'jump') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boots
  ctx.fillStyle = '#5c2c16';
  if (pose === 'jump') {
    ctx.fillRect(-4.5, -3.5, 3.8, 2.5);
    ctx.fillRect(1.5, -5.2, 3.8, 2.5);
  } else {
    ctx.fillRect(-3.6 - stride * 0.7, -2.4, 3.5, 2.4);
    ctx.fillRect(0.6 + stride * 0.7, -2.4, 3.5, 2.4);
  }

  // Legs / Overalls (blue or red-overalls classic palette: classic 1981 Mario has red overalls & blue shirt)
  ctx.fillStyle = '#e0243c';
  if (pose === 'jump') {
    ctx.fillRect(-3.8, -6.5, 3.2, 3.2);
    ctx.fillRect(1.0, -7.8, 3.2, 3.0);
  } else {
    ctx.fillRect(-3.2 - stride * 0.5, -6.2, 2.8, 3.9);
    ctx.fillRect(0.5 + stride * 0.5, -6.2, 2.8, 3.9);
  }

  // Torso (blue undershirt + red overalls bib)
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(-3.8, -10.4, 7.6, 4.6);

  ctx.fillStyle = '#e0243c';
  ctx.fillRect(-2.9, -9.8, 5.8, 4.2);

  // Brass overall buttons
  ctx.fillStyle = '#ffd747';
  ctx.fillRect(-2.1, -9.1, 1.1, 1.1);
  ctx.fillRect(1.0, -9.1, 1.1, 1.1);

  // Back arm / Front arm
  ctx.fillStyle = '#2563eb';
  if (pose === 'jump') {
    // Classic raised fist!
    ctx.fillRect(1.8, -13.5, 2.4, 4.2);
    ctx.fillStyle = '#ffcc99';
    ctx.beginPath();
    ctx.arc(3.0, -14.0, 1.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (hasHammer) {
    const up = Math.sin(swingPhase) > 0;
    ctx.fillRect(1.2, up ? -12.6 : -9.4, 2.8, 2.4);
  } else {
    ctx.fillRect(-4.6 + stride * 0.4, -10.0, 1.9, 3.4);
    ctx.fillRect(2.7 - stride * 0.4, -10.0, 1.9, 3.4);
    ctx.fillStyle = '#ffcc99';
    ctx.beginPath();
    ctx.arc(3.6 - stride * 0.4, -6.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = '#ffcc99';
  ctx.beginPath();
  ctx.arc(0.3, -12.2, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Nose & Mustache
  ctx.fillStyle = '#ffb380';
  ctx.beginPath();
  ctx.arc(3.2, -11.9, 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3b1d0e';
  ctx.fillRect(1.2, -11.2, 2.7, 1.0); // Mustache
  ctx.fillRect(1.5, -13.1, 1.0, 1.1); // Eye

  // Iconic Red Cap
  ctx.fillStyle = '#e0243c';
  ctx.beginPath();
  ctx.arc(0, -13.3, 3.4, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-3.4, -13.6, 7.6, 1.3); // Visor brim
  ctx.fillStyle = '#ff6b7d';
  ctx.fillRect(-1.8, -15.4, 3.2, 0.7);
}

function drawJumpmanClimbing(ctx, step) {
  const s = step * 1.8;
  // Boots
  ctx.fillStyle = '#5c2c16';
  ctx.fillRect(-3.6, -2.5 + s, 2.6, 2.4);
  ctx.fillRect(1.0, -2.5 - s, 2.6, 2.4);

  // Overalls back
  ctx.fillStyle = '#e0243c';
  ctx.fillRect(-3.3, -6.5, 6.6, 4.2);

  // Shirt & arms reaching up
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(-3.8, -10.4, 7.6, 4.4);
  ctx.fillRect(-4.8, -13.0 - s, 2.1, 3.8);
  ctx.fillRect(2.7, -13.0 + s, 2.1, 3.8);

  ctx.fillStyle = '#ffcc99';
  ctx.beginPath();
  ctx.arc(-3.8, -13.2 - s, 1.1, 0, Math.PI * 2);
  ctx.arc(3.8, -13.2 + s, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Back of head + red cap
  ctx.fillStyle = '#5c2c16';
  ctx.beginPath();
  ctx.arc(0, -12.1, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0243c';
  ctx.beginPath();
  ctx.arc(0, -13.2, 3.4, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-3.4, -13.4, 6.8, 1.4);
}

function drawSwingingHammer(ctx, swingPhase, warnFlash) {
  const up = Math.sin(swingPhase) > 0;
  ctx.save();
  if (up) {
    ctx.translate(2.5, -14.5);
    ctx.rotate(-0.35);
  } else {
    ctx.translate(5.5, -8.5);
    ctx.rotate(1.35);
  }

  // Motion blur arc
  ctx.strokeStyle = warnFlash ? 'rgba(255,255,255,0.65)' : 'rgba(255, 210, 80, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, -0.7, 0.7);
  ctx.stroke();

  // Oak handle
  ctx.fillStyle = '#c87f38';
  ctx.fillRect(-0.8, -8.5, 1.6, 9);

  // Heavy mallet head
  const grad = ctx.createLinearGradient(-4, -12, 4, -8);
  grad.addColorStop(0, warnFlash ? '#ffffff' : '#94a3b8');
  grad.addColorStop(0.5, warnFlash ? '#ffe066' : '#e2e8f0');
  grad.addColorStop(1, warnFlash ? '#ff8800' : '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(-4.2, -12.5, 8.4, 4.4);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(-4.2, -12.5, 8.4, 4.4);
  ctx.restore();
}

export function drawDonkeyKong(ctx, dk, globalTime = 0, overrideY = null) {
  const x = dk.x;
  const y = overrideY !== null ? overrideY : dk.y;
  ctx.save();
  ctx.translate(x, y);

  if (dk.pose === 'falling' || dk.pose === 'dizzy') {
    ctx.translate(0, -14);
    ctx.rotate(dk.pose === 'falling' ? Math.PI : Math.PI);
    drawDKShape(ctx, 'idle', globalTime);
    if (dk.pose === 'dizzy') {
      // Orbiting stars above DK's knocked-out head
      for (let i = 0; i < 3; i++) {
        const a = globalTime * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 10;
        const sy = 14 + Math.sin(a) * 3;
        drawStar(ctx, sx, sy, 2.2, '#ffe066');
      }
    }
    ctx.restore();
    return;
  }

  drawDKShape(ctx, dk.pose, globalTime);
  ctx.restore();
}

function drawDKShape(ctx, pose, globalTime) {
  const beat = pose === 'pound' ? Math.sin(globalTime * 16) : 0;
  const breathe = Math.sin(globalTime * 4) * 0.5;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Feet
  ctx.fillStyle = '#e5a97c';
  ctx.beginPath();
  ctx.ellipse(-8.5, -2, 4.5, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(8.5, -2, 4.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Muscular fur torso
  const furGrad = ctx.createRadialGradient(-3, -15, 2, 0, -13, 18);
  furGrad.addColorStop(0, '#b94e24');
  furGrad.addColorStop(0.65, '#8c3114');
  furGrad.addColorStop(1, '#521808');
  ctx.fillStyle = furGrad;
  ctx.beginPath();
  ctx.ellipse(0, -13 + breathe, 13.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tan chest plate
  ctx.fillStyle = '#eab689';
  ctx.beginPath();
  ctx.ellipse(0, -12 + breathe, 8.2, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c48658';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(0, -17 + breathe);
  ctx.lineTo(0, -7 + breathe);
  ctx.stroke();

  // Massive Arms
  ctx.fillStyle = '#8c3114';
  if (pose === 'throw') {
    // Left arm down, right arm extended forward
    ctx.beginPath();
    ctx.ellipse(-13, -11, 4.2, 8.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(14, -14, 6.2, 3.6, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'grab') {
    ctx.beginPath();
    ctx.ellipse(-14, -14, 6.0, 3.6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(13, -11, 4.2, 8.2, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Idle or chest-pounding
    const lY = -12 + (beat > 0 ? -3.5 : 1.2);
    const rY = -12 + (beat < 0 ? -3.5 : 1.2);
    ctx.beginPath();
    ctx.ellipse(-12.5, lY, 4.2, 7.6, beat > 0 ? -0.35 : 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(12.5, rY, 4.2, 7.6, beat < 0 ? 0.35 : -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Fists
    ctx.fillStyle = '#e5a97c';
    ctx.beginPath();
    ctx.arc(beat > 0 ? -6.5 : -13, lY + 5, 2.5, 0, Math.PI * 2);
    ctx.arc(beat < 0 ? 6.5 : 13, rY + 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head & Gorilla Brow
  ctx.fillStyle = '#8c3114';
  ctx.beginPath();
  ctx.arc(0, -23.5 + breathe, 7.2, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.fillStyle = '#e5a97c';
  ctx.beginPath();
  ctx.arc(-7.2, -23.5 + breathe, 2.2, 0, Math.PI * 2);
  ctx.arc(7.2, -23.5 + breathe, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Snout / Face
  ctx.fillStyle = '#eab689';
  ctx.beginPath();
  ctx.ellipse(0, -21 + breathe, 5.8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grinning / Roaring mouth
  ctx.fillStyle = '#3d0c02';
  ctx.beginPath();
  ctx.ellipse(0, -19.5 + breathe, 3.8, pose === 'pound' ? 1.8 : 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2.6, -20.1 + breathe, 5.2, 0.8);

  // Expressive Eyes & Furrowed Brow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2.3, -24.5 + breathe, 1.7, 0, Math.PI * 2);
  ctx.arc(2.3, -24.5 + breathe, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(-2.1, -24.5 + breathe, 0.85, 0, Math.PI * 2);
  ctx.arc(2.1, -24.5 + breathe, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#471507';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4.8, -26.8 + breathe);
  ctx.lineTo(-0.8, -25.6 + breathe);
  ctx.moveTo(4.8, -26.8 + breathe);
  ctx.lineTo(0.8, -25.6 + breathe);
  ctx.stroke();
}

export function drawPauline(ctx, pauline, globalTime = 0, showHelp = true) {
  const wave = Math.sin(globalTime * 7);
  ctx.save();
  ctx.translate(pauline.x, pauline.y);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.5, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shoes & Legs
  ctx.fillStyle = '#ffcc99';
  ctx.fillRect(-2.2, -3.5, 1.4, 3);
  ctx.fillRect(0.8, -3.5, 1.4, 3);
  ctx.fillStyle = '#ff4fa3';
  ctx.fillRect(-2.5, -1.3, 2, 1.3);
  ctx.fillRect(0.5, -1.3, 2, 1.3);

  // Pink Gown
  const dressGrad = ctx.createLinearGradient(0, -12, 0, -3);
  dressGrad.addColorStop(0, '#ff7ec3');
  dressGrad.addColorStop(1, '#d6247b');
  ctx.fillStyle = dressGrad;
  ctx.beginPath();
  ctx.moveTo(-2.5, -11.5);
  ctx.lineTo(2.5, -11.5);
  ctx.lineTo(4.8, -3.2);
  ctx.lineTo(-4.8, -3.2);
  ctx.closePath();
  ctx.fill();

  // Waving Arms
  ctx.strokeStyle = '#ffcc99';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2.5, -10.5);
  ctx.lineTo(-5.5, -12.5 + wave * 1.5);
  ctx.moveTo(2.5, -10.5);
  ctx.lineTo(5.5, -12.5 - wave * 1.5);
  ctx.stroke();

  // Golden Hair & Face
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, -14.2, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcc99';
  ctx.beginPath();
  ctx.arc(0, -13.6, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // HELP! bubble
  if (showHelp && Math.sin(globalTime * 3.5) > -0.25) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 5.5px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('HELP!', 7, -15.5);
  }

  ctx.restore();
}

export function drawBarrelStack(ctx, x, y) {
  // Iconic 2x2 stack of upright barrels next to DK on 25m
  const positions = [
    [x - 6, y],
    [x + 6, y],
    [x - 6, y - 13],
    [x + 6, y - 13],
  ];
  for (const [bx, by] of positions) {
    ctx.save();
    ctx.translate(bx, by);
    const grad = ctx.createLinearGradient(-5, 0, 5, 0);
    grad.addColorStop(0, '#7c3f14');
    grad.addColorStop(0.45, '#d97b34');
    grad.addColorStop(1, '#5b2a09');
    ctx.fillStyle = grad;
    ctx.fillRect(-5, -12.5, 10, 12.5);
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(-5.2, -10.5, 10.4, 1.5);
    ctx.fillRect(-5.2, -3.5, 10.4, 1.5);
    ctx.strokeStyle = '#3e1a05';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(-5, -12.5, 10, 12.5);
    ctx.restore();
  }
}

export function drawBarrel(ctx, barrel) {
  ctx.save();
  ctx.translate(barrel.x, barrel.y - 5);

  const c1 = barrel.blue ? '#60a5fa' : '#e0893e';
  const c2 = barrel.blue ? '#1d4ed8' : '#7c3a10';
  const rim = barrel.blue ? '#bae6fd' : '#334155';

  if (barrel.state === 'ladder' || barrel.state === 'falling_straight') {
    // Front-facing barrel descending ladder
    const grad = ctx.createLinearGradient(-6, 0, 6, 0);
    grad.addColorStop(0, c2);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-6.2, -4.5, 12.4, 9, 2);
    ctx.fill();
    ctx.fillStyle = rim;
    ctx.fillRect(-3.6, -4.6, 1.4, 9.2);
    ctx.fillRect(2.2, -4.6, 1.4, 9.2);
  } else {
    // Rolling side-view barrel
    ctx.rotate(barrel.rot);
    const grad = ctx.createRadialGradient(-1.5, -1.5, 0.8, 0, 0, 5.5);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 4.7, 0, Math.PI * 2);
    ctx.stroke();

    // Inner cross planks showing spin
    ctx.strokeStyle = barrel.blue ? '#93c5fd' : '#4a2107';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, 0);
    ctx.lineTo(3.2, 0);
    ctx.moveTo(0, -3.2);
    ctx.lineTo(0, 3.2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawOilDrum(ctx, drum, globalTime) {
  ctx.save();
  ctx.translate(drum.x, drum.y);

  // Flame plume when lit
  if (drum.lit) {
    const flick = Math.sin(globalTime * 22) * 1.4;
    const fGrad = ctx.createRadialGradient(0, -16, 1, 0, -18, 9);
    fGrad.addColorStop(0, '#ffffff');
    fGrad.addColorStop(0.35, '#ffe047');
    fGrad.addColorStop(0.7, '#ff5c1a');
    fGrad.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.quadraticCurveTo(-5, -24 + flick, 0, -27 - flick);
    ctx.quadraticCurveTo(5, -24 - flick, 6, -13);
    ctx.closePath();
    ctx.fill();
  }

  // Drum body
  const dGrad = ctx.createLinearGradient(-7, 0, 7, 0);
  dGrad.addColorStop(0, '#1e3a8a');
  dGrad.addColorStop(0.4, '#3b82f6');
  dGrad.addColorStop(1, '#172554');
  ctx.fillStyle = dGrad;
  ctx.fillRect(-7, -14, 14, 14);

  // Corrugation ribs
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(-7.5, -14, 15, 1.4);
  ctx.fillRect(-7.5, -8.5, 15, 1.0);
  ctx.fillRect(-7.5, -1.4, 15, 1.4);

  // OIL text
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 4.4px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OIL', 0, -3.5);

  ctx.restore();
}

export function drawFireball(ctx, fb) {
  const hop = Math.abs(Math.sin(fb.animPhase)) * 1.8;
  ctx.save();
  ctx.translate(fb.x, fb.y - 5 - hop);

  // Glow aura
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 8.5);
  glow.addColorStop(0, 'rgba(255, 220, 80, 0.8)');
  glow.addColorStop(0.6, 'rgba(255, 90, 20, 0.45)');
  glow.addColorStop(1, 'rgba(255, 40, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Flame tongues
  const wave = Math.sin(fb.animPhase * 1.6) * 1.2;
  ctx.fillStyle = '#ff4d1a';
  ctx.beginPath();
  ctx.moveTo(-5, 3);
  ctx.quadraticCurveTo(-5.5, -3, -2, -6.5 + wave);
  ctx.lineTo(0, -4.2);
  ctx.lineTo(2.2, -7.2 - wave);
  ctx.quadraticCurveTo(5.5, -3, 5, 3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffe047';
  ctx.beginPath();
  ctx.arc(0, 0.8, 3.3, 0, Math.PI * 2);
  ctx.fill();

  // Eyes facing travel direction
  const ex = fb.dir >= 0 ? 1.0 : -1.0;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ex - 2.1, -1.2, 1.5, 1.8);
  ctx.fillRect(ex + 0.6, -1.2, 1.5, 1.8);
  ctx.fillStyle = '#111111';
  ctx.fillRect(ex - 1.5, -0.6, 0.8, 1.0);
  ctx.fillRect(ex + 1.1, -0.6, 0.8, 1.0);

  ctx.restore();
}

export function drawPie(ctx, pie) {
  ctx.save();
  ctx.translate(pie.x, pie.y - 3.5);

  // Cream/cement mound
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(0, -1.5, 5.2, 2.6, 0, Math.PI, 0);
  ctx.fill();

  // Steel pan
  const panGrad = ctx.createLinearGradient(-6, 0, 6, 0);
  panGrad.addColorStop(0, '#991b1b');
  panGrad.addColorStop(0.5, '#ef4444');
  panGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = panGrad;
  ctx.beginPath();
  ctx.moveTo(-6, -1.5);
  ctx.lineTo(6, -1.5);
  ctx.lineTo(4.6, 3.5);
  ctx.lineTo(-4.6, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSpring(ctx, spring) {
  ctx.save();
  ctx.translate(spring.x, spring.y - 5);
  const squish = 1 + Math.sin(spring.bouncePhase) * 0.22;
  ctx.scale(1 / squish, squish);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(4, -3);
  ctx.lineTo(-4, -1);
  ctx.lineTo(4, 1);
  ctx.lineTo(-4, 3);
  ctx.lineTo(4, 5);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(-4.5, -5.8, 9, 1.4);
  ctx.fillRect(-4.5, 4.4, 9, 1.4);
  ctx.restore();
}

export function drawPickupHammer(ctx, h, globalTime) {
  if (h.taken) return;
  const bob = Math.sin(globalTime * 5) * 1.2;
  ctx.save();
  ctx.translate(h.x, h.y + bob);

  // Subtle glow
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 9);
  g.addColorStop(0, 'rgba(255, 224, 102, 0.35)');
  g.addColorStop(1, 'rgba(255, 224, 102, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c87f38';
  ctx.fillRect(-1, -3, 2, 8.5);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-4.5, -6.5, 9, 4.2);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-4.5, -6.5, 9, 4.2);

  ctx.restore();
}

export function drawBonusItem(ctx, item, globalTime) {
  if (item.taken) return;
  const bob = Math.sin(globalTime * 4 + item.x) * 0.8;
  ctx.save();
  ctx.translate(item.x, item.y - 5 + bob);

  if (item.type === 'purse') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -3.5, 2.4, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-4, -3.2, 8, 6.2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-1, -2.2, 2, 1.4);
  } else if (item.type === 'umbrella') {
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(0, -1, 5.2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -1, 2.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(0, 4.2);
    ctx.arc(-1.2, 4.2, 1.2, 0, Math.PI);
    ctx.stroke();
  } else {
    // Hat
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(-5.5, 0.5, 11, 1.8);
    ctx.fillRect(-3.2, -3.5, 6.4, 4.2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-3.2, -0.8, 6.4, 1.1);
  }

  ctx.restore();
}

export function drawHeart(ctx, x, y, broken = false, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const grad = ctx.createRadialGradient(-1, -2, 0.5, 0, 0, 9);
  grad.addColorStop(0, '#ff9ec9');
  grad.addColorStop(1, '#e11d74');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.bezierCurveTo(-7, -0.5, -6.5, -6.5, 0, -2.8);
  ctx.bezierCurveTo(6.5, -6.5, 7, -0.5, 0, 4.5);
  ctx.fill();

  if (broken) {
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(-1.2, -0.5);
    ctx.lineTo(1.2, 1.5);
    ctx.lineTo(0, 4.8);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const a2 = a1 + Math.PI / 5;
    const px1 = x + Math.cos(a1) * r;
    const py1 = y + Math.sin(a1) * r;
    const px2 = x + Math.cos(a2) * r * 0.45;
    const py2 = y + Math.sin(a2) * r * 0.45;
    if (i === 0) ctx.moveTo(px1, py1);
    else ctx.lineTo(px1, py1);
    ctx.lineTo(px2, py2);
  }
  ctx.closePath();
  ctx.fill();
}
