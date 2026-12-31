import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  HD_SCALE,
  GIRDER_THICKNESS,
  STAGE_25M,
  STAGE_INFO,
  STATE_TITLE,
  STATE_INTRO,
  STATE_HOW_HIGH,
  STATE_DYING,
  STATE_STAGE_CLEAR,
  STATE_FINALE,
  STATE_GAME_OVER,
} from './constants.js';

import { getSegmentY } from './levels.js';
import {
  drawJumpman,
  drawDonkeyKong,
  drawPauline,
  drawBarrelStack,
  drawBarrel,
  drawOilDrum,
  drawFireball,
  drawPie,
  drawSpring,
  drawPickupHammer,
  drawBonusItem,
  drawHeart,
} from './sprites.js';

export class ArcadeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.popups = [];
    this.shakeTimer = 0;
    this.crtEnabled = true;
  }

  setCrtEnabled(enabled) {
    this.crtEnabled = !!enabled;
  }

  handleEvents(events) {
    if (!events) return;
    for (const ev of events) {
      if (ev.type === 'score_popup') {
        this.popups.push({
          x: ev.x,
          y: ev.y,
          text: ev.text,
          color: ev.points >= 500 ? '#ffe066' : '#67e8f9',
          life: 0.95,
          maxLife: 0.95,
        });
      } else if (ev.type === 'extra_life') {
        this.popups.push({
          x: ev.x,
          y: ev.y - 6,
          text: '1UP!',
          color: '#4ade80',
          life: 1.4,
          maxLife: 1.4,
        });
      } else if (ev.type === 'smash') {
        this.spawnBurst(ev.x, ev.y, '#ffe066', 14);
        this.shakeTimer = 0.14;
      } else if (ev.type === 'rivet_pop') {
        this.spawnBurst(ev.x, ev.y, '#facc15', 10);
      } else if (ev.type === 'oil_ignite') {
        this.spawnBurst(ev.x, ev.y - 14, '#ff6b1a', 18);
      } else if (ev.type === 'player_death') {
        this.spawnBurst(ev.x, ev.y - 8, '#ff4d6d', 16);
        this.shakeTimer = 0.25;
      } else if (ev.type === 'finale_win') {
        this.shakeTimer = 0.45;
      }
    }
  }

  spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 28 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 15,
        color,
        size: 1.1 + Math.random() * 1.4,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  updateEffects(dt) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 14 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  render(engine, dt = 1 / 60) {
    this.updateEffects(dt);
    const ctx = this.ctx;

    ctx.save();
    ctx.setTransform(HD_SCALE, 0, 0, HD_SCALE, 0, 0);

    // Clear with deep arcade cabinet black-blue
    this.drawBackdrop(ctx, engine);

    if (this.shakeTimer > 0) {
      const mag = (this.shakeTimer / 0.25) * 1.8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    if (engine.state === STATE_TITLE) {
      this.drawHud(ctx, engine);
      this.drawTitleScreen(ctx, engine);
      this.drawCrtOverlay(ctx);
      ctx.restore();
      return;
    }

    if (engine.state === STATE_HOW_HIGH) {
      this.drawHud(ctx, engine);
      this.drawHowHighScreen(ctx, engine);
      this.drawCrtOverlay(ctx);
      ctx.restore();
      return;
    }

    if (engine.state === STATE_INTRO) {
      this.drawHud(ctx, engine);
      this.drawIntroCutscene(ctx, engine);
      this.drawCrtOverlay(ctx);
      ctx.restore();
      return;
    }

    // Main Playfield
    this.drawHud(ctx, engine);
    this.drawStageGeometry(ctx, engine);
    this.drawEntities(ctx, engine);
    this.drawEffects(ctx);

    if (engine.state === STATE_STAGE_CLEAR) {
      this.drawStageClearOverlay(ctx, engine);
    } else if (engine.state === STATE_FINALE) {
      this.drawFinaleOverlay(ctx, engine);
    } else if (engine.state === STATE_GAME_OVER) {
      this.drawGameOverOverlay(ctx, engine);
    }

    this.drawCrtOverlay(ctx);
    ctx.restore();
  }

  drawBackdrop(ctx, engine) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    bgGrad.addColorStop(0, '#040712');
    bgGrad.addColorStop(0.5, '#070b1a');
    bgGrad.addColorStop(1, '#02040a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle background vertical construction columns for HD depth
    ctx.fillStyle = 'rgba(30, 58, 138, 0.08)';
    for (const cx of [18, 108, 198]) {
      ctx.fillRect(cx, 32, 6, LOGICAL_HEIGHT - 32);
    }

    // Subtle spotlight behind top platform
    if (engine.state !== STATE_TITLE && engine.state !== STATE_HOW_HIGH) {
      const spot = ctx.createRadialGradient(112, 66, 8, 112, 76, 95);
      spot.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 30, LOGICAL_WIDTH, 140);
    }
  }

  drawHud(ctx, engine) {
    // Top Header Bar
    ctx.fillStyle = 'rgba(4, 7, 18, 0.85)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, 32);

    ctx.font = 'bold 7px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff3b5c';
    ctx.fillText('1UP', 14, 10);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3b5c';
    ctx.fillText('HIGH SCORE', 112, 10);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#60a5fa';
    const lvlStr = `L=${String(engine.level).padStart(2, '0')}`;
    ctx.fillText(lvlStr, 212, 10);

    // Scores
    ctx.font = 'bold 8px "Orbitron", "Courier New", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(String(engine.score).padStart(6, '0'), 10, 21);

    ctx.textAlign = 'center';
    ctx.fillText(String(engine.highScore).padStart(6, '0'), 112, 21);

    // Remaining lives mini-caps (top left below score)
    for (let i = 0; i < Math.min(5, Math.max(0, engine.lives - 1)); i++) {
      const lx = 14 + i * 9;
      const ly = 28;
      ctx.fillStyle = '#e0243c';
      ctx.beginPath();
      ctx.arc(lx, ly - 1, 2.5, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(lx - 2.8, ly - 1.2, 6.2, 1.1);
      ctx.fillStyle = '#ffcc99';
      ctx.fillRect(lx - 1.8, ly - 0.1, 3.6, 1.8);
    }

    // Bonus Box (top right)
    if (engine.state !== STATE_TITLE && engine.state !== STATE_HOW_HIGH) {
      const bx = 168;
      const by = 14;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, 46, 15);
      ctx.fillStyle = '#f43f5e';
      ctx.font = 'bold 4.8px "Orbitron", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BONUS', bx + 23, by + 5.5);

      ctx.fillStyle = engine.bonus <= 1000 && Math.floor(engine.globalTime * 6) % 2 === 0 ? '#ef4444' : '#fde047';
      ctx.font = 'bold 7.2px "Orbitron", "Courier New", monospace';
      ctx.fillText(String(engine.bonus).padStart(4, '0'), bx + 23, by + 13);
    }
  }

  drawStageGeometry(ctx, engine) {
    const layout = engine.layout;
    const collapsing = engine.state === STATE_FINALE;
    const collapseDrop = collapsing ? Math.min(18, (3.5 - engine.stateTimer) * 8) : 0;

    // 1. Elevator guide rails (75m — crimson steel rails + cable track)
    for (const shaft of layout.elevatorShafts || []) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.fillRect(shaft.x - 3.5, shaft.minY - 4, 7, shaft.maxY - shaft.minY + 4);

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(shaft.x - 3.5, shaft.minY - 4);
      ctx.lineTo(shaft.x - 3.5, shaft.maxY);
      ctx.moveTo(shaft.x + 3.5, shaft.minY - 4);
      ctx.lineTo(shaft.x + 3.5, shaft.maxY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 202, 202, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(shaft.x, shaft.minY - 4);
      ctx.lineTo(shaft.x, shaft.maxY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top pulley wheel
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(shaft.x, shaft.minY - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // 1b. 50m wire-mesh support cage beneath central oil drum
    if (layout.oilDrum && layout.oilDrum.meshBox) {
      this.drawWireMeshCage(ctx, layout.oilDrum.meshBox, engine.globalTime);
    }

    // 2. Ladders (behind girders slightly, or flush)
    for (const lad of layout.ladders) {
      this.drawLadder(ctx, lad, layout.ladderColor, engine.getSlidingOffset(lad));
    }

    // 3. Girders (with 100m rivet gap cutouts & finale collapse tilt)
    for (const seg of layout.girders) {
      if (seg.conveyorId) continue; // drawn as conveyor below
      ctx.save();
      if (collapsing && seg.tier >= 1 && seg.tier <= 4) {
        ctx.translate(0, collapseDrop * (seg.tier * 0.28));
      }
      this.drawGirderSegment(ctx, seg, layout.girderColor, layout.girderHighlight, engine.rivets);
      ctx.restore();
    }

    // 4. Conveyors & end pulleys (50m)
    for (const conv of engine.conveyors) {
      this.drawConveyor(ctx, conv);
      for (const px of conv.pulleys || []) {
        this.drawPulleyHub(ctx, px, conv.y + 3.5, engine.globalTime * (conv.dir || 1));
      }
    }
    for (const tp of layout.topPulleys || []) {
      this.drawPulleyHub(ctx, tp.x, tp.y + 3.5, engine.globalTime);
    }

    // 5. Elevators (75m)
    for (const el of engine.elevators) {
      this.drawElevatorPlatform(ctx, el, engine.globalTime);
    }

    // 6. Rivets (100m)
    for (const r of engine.rivets) {
      if (r.removed) continue;
      this.drawRivet(ctx, r, engine.globalTime);
    }
  }

  drawGirderSegment(ctx, seg, color, highlight, rivets) {
    // Split around removed rivets on this segment
    const gaps = (rivets || [])
      .filter((r) => r.removed && Math.abs(r.y - seg.y1) <= 4 && r.x >= seg.x1 && r.x <= seg.x2)
      .sort((a, b) => a.x - b.x);

    const spans = [];
    let curX = seg.x1;
    for (const g of gaps) {
      const gx1 = Math.max(seg.x1, g.x - g.halfWidth);
      const gx2 = Math.min(seg.x2, g.x + g.halfWidth);
      if (gx1 > curX) spans.push([curX, gx1]);
      curX = Math.max(curX, gx2);
    }
    if (curX < seg.x2) spans.push([curX, seg.x2]);

    for (const [sx1, sx2] of spans) {
      const sy1 = getSegmentY(seg, sx1);
      const sy2 = getSegmentY(seg, sx2);
      if (sy1 === null || sy2 === null) continue;

      const th = GIRDER_THICKNESS;

      // Dark backing
      ctx.fillStyle = '#1f0b18';
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.lineTo(sx2, sy2 + th);
      ctx.lineTo(sx1, sy1 + th);
      ctx.closePath();
      ctx.fill();

      // Diagonal I-beam truss lattice
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const step = 7;
      let up = true;
      for (let x = sx1; x < sx2; x += step) {
        const nx = Math.min(sx2, x + step);
        const yA = getSegmentY(seg, x);
        const yB = getSegmentY(seg, nx);
        if (up) {
          ctx.moveTo(x, yA + th - 1);
          ctx.lineTo(nx, yB + 1.2);
        } else {
          ctx.moveTo(x, yA + 1.2);
          ctx.lineTo(nx, yB + th - 1);
        }
        up = !up;
      }
      ctx.stroke();

      // Top & Bottom metallic flanges
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1 + 0.7);
      ctx.lineTo(sx2, sy2 + 0.7);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1 + th - 0.7);
      ctx.lineTo(sx2, sy2 + th - 0.7);
      ctx.stroke();

      // Metallic steel rivet heads along girder
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      for (let x = sx1 + 4; x <= sx2 - 3; x += 14) {
        const yTop = getSegmentY(seg, x);
        if (yTop !== null) {
          ctx.fillRect(x - 0.5, yTop + 0.4, 1, 0.9);
          ctx.fillRect(x - 0.5, yTop + th - 1.3, 1, 0.9);
        }
      }
    }
  }

  drawLadder(ctx, lad, color, slidingOffset = 0) {
    const topY = lad.sliding ? lad.topY + slidingOffset : lad.topY;
    const bottomY = lad.sliding ? Math.min(lad.bottomY, lad.topY + lad.height + slidingOffset) : lad.bottomY;

    const lx = lad.x - 3.2;
    const rx = lad.x + 3.2;

    const drawRailsAndRungs = (yStart, yEnd) => {
      if (yEnd <= yStart) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lx, yStart);
      ctx.lineTo(lx, yEnd);
      ctx.moveTo(rx, yStart);
      ctx.lineTo(rx, yEnd);
      ctx.stroke();

      ctx.strokeStyle = '#e0f7ff';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let y = yStart + 3; y < yEnd - 1; y += 5) {
        ctx.moveTo(lx, y);
        ctx.lineTo(rx, y);
      }
      ctx.stroke();
    };

    if (lad.broken) {
      drawRailsAndRungs(topY, lad.gapTop);
      drawRailsAndRungs(lad.gapBottom, bottomY);
    } else {
      drawRailsAndRungs(topY, bottomY);
      if (lad.sliding) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(lx - 1.5, lad.topY - 1, 9.4, 2.2);
      }
    }
  }

  drawConveyor(ctx, conv) {
    const w = conv.x2 - conv.x1;
    const y = conv.y;
    const th = GIRDER_THICKNESS;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(conv.x1, y, w, th);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(conv.x1, y + 0.5, w, th - 1);

    // Animated tread chevrons showing conveyor direction
    ctx.save();
    ctx.beginPath();
    ctx.rect(conv.x1 + 1, y + 1, w - 2, th - 2);
    ctx.clip();

    ctx.strokeStyle = conv.dir > 0 ? '#38bdf8' : '#fb923c';
    ctx.lineWidth = 1.1;
    const offset = ((conv.scrollOffset % 10) + 10) % 10;
    for (let x = conv.x1 - 10 + offset; x < conv.x2 + 10; x += 10) {
      ctx.beginPath();
      if (conv.dir > 0) {
        ctx.moveTo(x - 2, y + 1.5);
        ctx.lineTo(x + 1.5, y + th / 2);
        ctx.lineTo(x - 2, y + th - 1.5);
      } else {
        ctx.moveTo(x + 2, y + 1.5);
        ctx.lineTo(x - 1.5, y + th / 2);
        ctx.lineTo(x + 2, y + th - 1.5);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWireMeshCage(ctx, box, globalTime) {
    const w = box.x2 - box.x1;
    const h = box.y2 - box.y1;
    const pulse = 0.14 + Math.sin(globalTime * 12) * 0.04;
    ctx.save();
    ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
    ctx.fillRect(box.x1, box.y1, w, h);

    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(box.x1, box.y1, w, h);

    // Crosshatch lattice
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let x = box.x1; x <= box.x2; x += 6) {
      ctx.moveTo(x, box.y1);
      ctx.lineTo(Math.min(box.x2, x + 12), box.y2);
      ctx.moveTo(x, box.y2);
      ctx.lineTo(Math.min(box.x2, x + 12), box.y1);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawPulleyHub(ctx, x, y, spinPhase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spinPhase * 4);

    // Outer yellow/gold rim + blue hub
    const grad = ctx.createRadialGradient(-1, -1, 0.5, 0, 0, 5.2);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.7, '#eab308');
    grad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-3.6, 0);
    ctx.lineTo(3.6, 0);
    ctx.moveTo(0, -3.6);
    ctx.lineTo(0, 3.6);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawElevatorPlatform(ctx, el, globalTime) {
    const x1 = el.x - el.halfWidth;
    const w = el.halfWidth * 2;
    const grad = ctx.createLinearGradient(x1, el.y, x1, el.y + 5);
    grad.addColorStop(0, '#fda4af');
    grad.addColorStop(0.45, '#f43f5e');
    grad.addColorStop(1, '#9f1239');
    ctx.fillStyle = grad;
    ctx.fillRect(x1, el.y, w, 4.8);

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(x1, el.y, w, 4.8);

    const blink = Math.sin(globalTime * 10) > 0;
    ctx.fillStyle = el.dir < 0 ? (blink ? '#4ade80' : '#22c55e') : (blink ? '#fde047' : '#f59e0b');
    ctx.fillRect(el.x - 1.5, el.y + 1.4, 3, 2);
  }

  drawRivet(ctx, r, globalTime) {
    const pulse = 0.8 + Math.sin(globalTime * 6 + r.x) * 0.2;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.fillRect(-3.8, -1.6, 7.6, 2.2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-2.4, -0.5, 4.8, 7.5);
    ctx.restore();
  }

  drawEntities(ctx, engine) {
    const t = engine.globalTime;

    // Barrel stack on 25m
    if (engine.layout.id === STAGE_25M) {
      drawBarrelStack(ctx, 13, 80);
    }

    // Oil drum
    if (engine.oilDrum) {
      drawOilDrum(ctx, engine.oilDrum, t);
    }

    // Hammers & Bonus items
    for (const h of engine.hammers) {
      drawPickupHammer(ctx, h, t);
    }
    for (const b of engine.bonusItems) {
      drawBonusItem(ctx, b, t);
    }

    // Pauline
    const showHelp = engine.state !== STATE_STAGE_CLEAR && engine.state !== STATE_FINALE;
    const paulinePos = engine.state === STATE_STAGE_CLEAR
      ? { x: engine.layout.pauline.x, y: engine.layout.pauline.y - Math.max(0, (2.2 - engine.stateTimer) * 20) }
      : engine.layout.pauline;
    drawPauline(ctx, paulinePos, t, showHelp);

    // Donkey Kong
    if (engine.state === STATE_FINALE) {
      drawDonkeyKong(ctx, engine.dk, t, engine.dk.collapseY);
    } else if (engine.state === STATE_STAGE_CLEAR && engine.stateTimer < 1.8) {
      // DK climbing away with Pauline
      const climbOffset = (1.8 - engine.stateTimer) * 28;
      drawDonkeyKong(ctx, engine.dk, t, engine.dk.y - climbOffset);
    } else {
      drawDonkeyKong(ctx, engine.dk, t);
    }

    // Hazards
    for (const b of engine.barrels) drawBarrel(ctx, b);
    for (const f of engine.fireballs) drawFireball(ctx, f);
    for (const p of engine.pies) drawPie(ctx, p);
    for (const s of engine.springs) drawSpring(ctx, s);

    // Jumpman
    if (engine.state !== STATE_FINALE || engine.stateTimer > 0.2) {
      drawJumpman(ctx, engine.player, t);
    }
  }

  drawEffects(ctx) {
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (const pop of this.popups) {
      const alpha = Math.min(1, pop.life / 0.3);
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 6.5px "Orbitron", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(pop.text, pop.x + 0.6, pop.y + 0.6);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  drawTitleScreen(ctx, engine) {
    const t = engine.globalTime;

    // Iconic stacked blue-steel girder marquee logo
    ctx.save();
    ctx.textAlign = 'center';
    const logoGrad = ctx.createLinearGradient(0, 40, 0, 82);
    logoGrad.addColorStop(0, '#93c5fd');
    logoGrad.addColorStop(0.5, '#3b82f6');
    logoGrad.addColorStop(1, '#1d4ed8');

    ctx.font = '900 20px "Orbitron", "Impact", sans-serif';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#1e3a8a';
    ctx.fillText('DONKEY', 113.5, 57.5);
    ctx.fillText('KONG', 113.5, 78.5);

    ctx.fillStyle = logoGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 0.8;
    ctx.fillText('DONKEY', 112, 56);
    ctx.strokeText('DONKEY', 112, 56);
    ctx.fillText('KONG', 112, 77);
    ctx.strokeText('KONG', 112, 77);

    ctx.font = 'bold 7.2px "Orbitron", "Courier New", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('1981 US ARCADE • HD EDITION', 112, 91);
    ctx.restore();

    // Mini animated diorama girder
    const demoGirder = { x1: 24, y1: 158, x2: 200, y2: 164 };
    this.drawGirderSegment(ctx, demoGirder, '#d9386a', '#ff7096', []);

    // Animated DK pounding chest + Jumpman + rolling barrel
    drawDonkeyKong(ctx, { x: 56, y: 158, pose: 'pound' }, t);
    drawPauline(ctx, { x: 166, y: 162 }, t, true);

    const bx = 76 + ((t * 48) % 105);
    const by = 158 + ((bx - 24) / 176) * 6;
    drawBarrel(ctx, { x: bx, y: by, rot: t * 8, blue: false, state: 'rolling' });

    const jumpCycle = (t * 2.2) % 3;
    const jOffset = jumpCycle < 0.7 ? -Math.sin((jumpCycle / 0.7) * Math.PI) * 18 : 0;
    drawJumpman(ctx, {
      x: 126,
      y: 161 + jOffset,
      vx: 0,
      facing: -1,
      onGround: jOffset === 0,
      climbing: false,
      hammerTimer: 0,
      dead: false,
    }, t);

    // Blinking Start Prompt
    if (Math.sin(t * 5) > -0.35) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 8.5px "Orbitron", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PRESS ENTER OR SPACE', 112, 198);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '6px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`MODE: ${engine.mode === 'full4' ? 'ALL 4 STAGES (25-100M)' : '1981 US ARCADE ORDER'}`, 112, 214);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ARROWS / WASD: MOVE & CLIMB   SPACE / Z: JUMP', 112, 229);
    ctx.fillText('EXTRA MARIO AT 7,000 PTS', 112, 241);
  }

  drawIntroCutscene(ctx, engine) {
    const progress = 1 - Math.max(0, engine.stateTimer / 2.2);
    // Draw 25m stage flat then tilted
    this.drawStageGeometry(ctx, engine);
    drawBarrelStack(ctx, 13, 80);

    // DK climbs up left ladder carrying Pauline
    const climbY = 240 - Math.min(1, progress * 1.4) * 160;
    const dkX = progress < 0.75 ? 40 : 40 - (progress - 0.75) * 24;
    drawDonkeyKong(ctx, { x: dkX, y: climbY, pose: 'pound' }, engine.globalTime);
    drawPauline(ctx, { x: dkX + 14, y: climbY - 22 }, engine.globalTime, true);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 7.5px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLIMB TO THE TOP!', 112, 42);
  }

  drawHowHighScreen(ctx, engine) {
    const info = STAGE_INFO[engine.layout.id];
    const step = typeof engine.getHowHighStep === 'function'
      ? engine.getHowHighStep()
      : engine.stageIndex + 1;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 9px "Orbitron", "Courier New", monospace';
    ctx.fillText('HOW HIGH CAN YOU GET ?', 112, 62);

    const heights = [
      { label: '100 m', y: 96, s: 4 },
      { label: '75 m', y: 130, s: 3 },
      { label: '50 m', y: 164, s: 2 },
      { label: '25 m', y: 198, s: 1 },
    ];

    for (const h of heights) {
      if (h.s > step) continue;
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 8px "Orbitron", "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(h.label, 128, h.y);

      drawDonkeyKong(ctx, { x: 96, y: h.y + 4, pose: h.s === step ? 'pound' : 'idle' }, engine.globalTime);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 7.5px "Orbitron", "Courier New", monospace';
    ctx.fillText(info.title, 112, 230);
  }

  drawStageClearOverlay(ctx, engine) {
    const pulse = 1 + Math.sin(engine.globalTime * 10) * 0.1;
    const broken = engine.stateTimer < 1.8;
    drawHeart(ctx, 112, 39, broken, pulse);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 8.5px "Orbitron", "Courier New", monospace';
    ctx.fillText('STAGE CLEAR!', 112, 134);
  }

  drawFinaleOverlay(ctx, engine) {
    const pulse = 1.1 + Math.sin(engine.globalTime * 10) * 0.12;
    drawHeart(ctx, 112, 38, false, pulse);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 9.5px "Orbitron", "Courier New", monospace';
    ctx.fillText('DONKEY KONG DEFEATED!', 112, 146);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 7px "Orbitron", "Courier New", monospace';
    ctx.fillText('ADVANCING TO NEXT LEVEL...', 112, 160);
  }

  drawGameOverOverlay(ctx, engine) {
    ctx.fillStyle = 'rgba(2, 4, 12, 0.78)';
    ctx.fillRect(24, 92, 176, 82);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(24, 92, 176, 82);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 13px "Orbitron", "Courier New", monospace';
    ctx.fillText('GAME OVER', 112, 118);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 7.5px "Orbitron", "Courier New", monospace';
    ctx.fillText(`FINAL SCORE: ${engine.score}`, 112, 136);

    if (engine.score > 0 && engine.score >= engine.highScore) {
      ctx.fillStyle = '#fde047';
      ctx.fillText('NEW HIGH SCORE!', 112, 149);
    }

    if (Math.sin(engine.globalTime * 5) > -0.3) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 7px "Orbitron", "Courier New", monospace';
      ctx.fillText('PRESS ENTER OR SPACE TO RETRY', 112, 165);
    }
  }

  drawCrtOverlay(ctx) {
    if (!this.crtEnabled) return;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < LOGICAL_HEIGHT; y += 2) {
      ctx.fillRect(0, y, LOGICAL_WIDTH, 0.5);
    }
    const vig = ctx.createRadialGradient(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      LOGICAL_WIDTH * 0.35,
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      LOGICAL_HEIGHT * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }
}
