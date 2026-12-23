// Rendering: layered sky, parallax sea and hills, the pseudo 3D road with
// rumble strips and boost pads, sprite karts and decor, particles and HUD.
import { ROAD, VIEW, ITEMS, TOTAL_LAPS, formatTime, ordinal } from './config.js';
import { clamp, exponentialFog, increase, interpolate } from './track.js';
import { SPRITE_SCALE } from './sprites.js';

const W = VIEW.width, H = VIEW.height;
function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, alpha = 0.62) {
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = `rgba(10,16,34,${alpha})`; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = '#ffffff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = 'rgba(8,12,28,.72)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}

export class Renderer {
  constructor(ctx) { this.ctx = ctx; this.skyOffset = 0; this.hillOffset = 0; this.time = 0; }
  drawSky(trackDef, speedRatio, curve) {
    const ctx = this.ctx, t = trackDef;
    this.skyOffset = increase(this.skyOffset, curve * speedRatio * 0.9, W);
    this.hillOffset = increase(this.hillOffset, curve * speedRatio * 2.1, W);
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    grad.addColorStop(0, t.sky[0]); grad.addColorStop(0.42, t.sky[1]);
    grad.addColorStop(0.74, t.sky[2]); grad.addColorStop(1, t.sky[3]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Sun or moon with a soft halo.
    const sunX = W * 0.72 - this.skyOffset * 0.12, sunY = t.night ? 104 : 168;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    halo.addColorStop(0, t.night ? 'rgba(220,240,255,.75)' : 'rgba(255,220,140,.85)');
    halo.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.beginPath(); ctx.arc(sunX, sunY, t.night ? 42 : 58, 0, 7); ctx.fillStyle = t.sun; ctx.fill();
    if (t.night) {
      ctx.beginPath(); ctx.arc(sunX + 20, sunY - 10, 36, 0, 7); ctx.fillStyle = t.sky[1]; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 90; i++) {
        const sx = (i * 173 + 41) % W, sy = (i * 97 + 13) % 300;
        ctx.globalAlpha = 0.35 + ((i * 29) % 10) / 16;
        ctx.fillRect(sx, sy, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
    }
    // Clouds drifting with parallax.
    ctx.fillStyle = t.night ? 'rgba(160,200,230,.20)' : 'rgba(255,255,255,.82)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 311 + 90 - this.skyOffset * (0.35 + i * 0.05)) % (W + 320) + W + 320) % (W + 320) - 160;
      const cy = 54 + (i * 53) % 190, s = 0.7 + (i % 3) * 0.32;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74 * s, 24 * s, 0, 0, 7);
      ctx.ellipse(cx + 46 * s, cy + 8 * s, 54 * s, 19 * s, 0, 0, 7);
      ctx.ellipse(cx - 50 * s, cy + 9 * s, 48 * s, 17 * s, 0, 0, 7);
      ctx.fill();
    }
    // Sea band, then two hill layers.
    ctx.fillStyle = t.sea; ctx.fillRect(0, H * 0.47, W, H * 0.13);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    for (let i = 0; i < 26; i++) {
      const wx = (i * 197 + this.time * 26) % W;
      ctx.fillRect(wx, H * 0.49 + (i % 5) * 13, 34 + (i % 3) * 16, 3);
    }
    this.drawHills(t.hillFar, H * 0.545, 62, this.skyOffset * 0.6, 0.9);
    this.drawHills(t.hillNear, H * 0.575, 42, this.hillOffset, 1.7);
  }
  drawHills(colour, base, amp, offset, seed) {
    const ctx = this.ctx;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const p = (x + offset) / W;
      const y = base - Math.abs(Math.sin(p * 6.28 * seed + seed * 4)) * amp - Math.sin(p * 19 + seed) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  renderSegment(x, y, width, segment, trackDef, time) {
    const ctx = this.ctx, t = trackDef;
    const p1 = segment.p1.screen, p2 = segment.p2.screen;
    const r1 = p1.w / 7.5, r2 = p2.w / 7.5, l1 = p1.w / 34, l2 = p2.w / 34;
    ctx.fillStyle = segment.color ? t.groundA : t.groundB;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    // Sandy apron hugging the tarmac, wider on the shortcut bend.
    const apron = segment.shortcut ? 1.95 : 1.24;
    polygon(ctx, p1.x - p1.w * apron, p1.y, p1.x + p1.w * apron, p1.y,
      p2.x + p2.w * apron, p2.y, p2.x - p2.w * apron, p2.y,
      segment.color ? t.sandA : t.sandB);
    polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y,
      segment.color ? t.rumbleA : t.rumbleB);
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y,
      segment.color ? t.rumbleA : t.rumbleB);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      segment.color ? t.roadA : t.roadB);
    if (segment.shortcut) {
      const side = Math.sign(segment.curve || 1);
      polygon(ctx,
        p1.x + side * p1.w * 1.02, p1.y, p1.x + side * p1.w * 1.86, p1.y,
        p2.x + side * p2.w * 1.86, p2.y, p2.x + side * p2.w * 1.02, p2.y,
        'rgba(255,214,120,.55)');
    }
    if (segment.boostPad) {
      const pulse = 0.4 + Math.sin(time * 9 + segment.index) * 0.18;
      ctx.fillStyle = `rgba(56,214,255,${pulse})`;
      polygon(ctx, p1.x - p1.w * 0.58, p1.y, p1.x + p1.w * 0.58, p1.y,
        p2.x + p2.w * 0.58, p2.y, p2.x - p2.w * 0.58, p2.y, ctx.fillStyle);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      polygon(ctx, p1.x - p1.w * 0.34, p1.y, p1.x, p1.y - (p1.y - p2.y) * 0.9,
        p2.x + p2.w * 0.34, p2.y, p1.x, p1.y - (p1.y - p2.y) * 0.35, ctx.fillStyle);
    }
    if (segment.startLine) {
      const cells = 10;
      for (let i = 0; i < cells; i++) {
        const a = -1 + (i / cells) * 2, b = -1 + ((i + 1) / cells) * 2;
        polygon(ctx, p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y,
          p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y,
          (i + segment.index) % 2 ? '#14161d' : '#ffffff');
      }
    } else if (segment.color) {
      for (const laneX of [-1 / 3, 1 / 3]) {
        polygon(ctx, p1.x + p1.w * laneX - l1 / 2, p1.y, p1.x + p1.w * laneX + l1 / 2, p1.y,
          p2.x + p2.w * laneX + l2 / 2, p2.y, p2.x + p2.w * laneX - l2 / 2, p2.y, t.lane);
      }
    }
  }
  drawSprite(image, scale, destX, destY, offsetX = -0.5, offsetY = -1, clipY = 0) {
    const ctx = this.ctx;
    const destW = image.width * scale * W / 2 * ROAD.roadWidth;
    const destH = image.height * scale * W / 2 * ROAD.roadWidth;
    const dx = destX + destW * offsetX, dy = destY + destH * offsetY;
    const clipH = clipY ? Math.max(0, dy + destH - clipY) : 0;
    if (clipH >= destH) return;
    ctx.drawImage(image, 0, 0, image.width, image.height * (1 - clipH / destH),
      dx, dy, destW, destH - clipH);
  }
  drawKart(kartCanvas, scale, destX, destY, clipY, opts = {}) {
    const ctx = this.ctx;
    const destW = kartCanvas.width * scale * W / 2 * ROAD.roadWidth * 0.00165;
    const destH = kartCanvas.height * scale * W / 2 * ROAD.roadWidth * 0.00165;
    // Soft contact shadow first so karts sit on the road.
    ctx.fillStyle = 'rgba(6,10,24,.38)';
    ctx.beginPath(); ctx.ellipse(destX, destY - destH * 0.015, destW * 0.46, destH * 0.085, 0, 0, 7); ctx.fill();
    const clipH = clipY ? Math.max(0, destY - clipY) : 0;
    if (clipH >= destH) return;
    ctx.save();
    if (opts.spinAngle) {
      ctx.translate(destX, destY - destH / 2);
      ctx.rotate(Math.sin(opts.spinAngle) * 0.5);
      ctx.scale(Math.cos(opts.spinAngle) * 0.7 + 0.3, 1);
      ctx.translate(-destX, -(destY - destH / 2));
    }
    if (opts.bounce) destY -= Math.abs(Math.sin(this.time * 22)) * destH * 0.02 * opts.bounce;
    ctx.drawImage(kartCanvas, 0, 0, kartCanvas.width, kartCanvas.height * (1 - clipH / destH),
      destX - destW / 2, destY - destH, destW, destH - clipH);
    ctx.restore();
    if (opts.shield) {
      ctx.strokeStyle = 'rgba(255,233,168,.95)'; ctx.lineWidth = Math.max(2, destW * 0.018);
      ctx.fillStyle = 'rgba(255,233,168,.16)';
      ctx.beginPath(); ctx.ellipse(destX, destY - destH * 0.46, destW * 0.58, destH * 0.56, 0, 0, 7);
      ctx.fill(); ctx.stroke();
    }
    if (opts.name && destW > 64) {
      text(ctx, opts.name, destX, destY - destH - 8, Math.min(21, destW * 0.14), '#ffffff', 'center');
    }
  }
  renderRace(race, sprites, dt) {
    const ctx = this.ctx, p = race.player, track = race.track;
    this.time += dt;
    const speedRatio = p.speed / ROAD.maxSpeed;
    const baseSegment = track.segmentAt(p.z);
    const basePct = (p.z % ROAD.segmentLength) / ROAD.segmentLength;
    const playerSegment = baseSegment;
    const playerPct = basePct;
    const playerY = interpolate(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPct);
    let maxY = H;
    let x = 0, dx = -(baseSegment.curve * basePct);
    const shakeX = race.shake ? (Math.random() - 0.5) * race.shake * 22 : 0;
    const shakeY = race.shake ? (Math.random() - 0.5) * race.shake * 14 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawSky(race.trackDef, speedRatio, baseSegment.curve);
    for (let n = 0; n < ROAD.drawDistance; n++) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      segment.looped = segment.index < baseSegment.index;
      segment.fog = exponentialFog(n / ROAD.drawDistance, ROAD.fogDensity);
      segment.clip = maxY;
      const cameraZ = p.z - ROAD.cameraDepth * ROAD.cameraHeight;
      const loopZ = segment.looped ? track.length : 0;
      track.project(segment.p1, p.x * ROAD.roadWidth - x, playerY + ROAD.cameraHeight, cameraZ - loopZ, W, H);
      track.project(segment.p2, p.x * ROAD.roadWidth - x - dx, playerY + ROAD.cameraHeight, cameraZ - loopZ, W, H);
      x += dx; dx += segment.curve;
      if (segment.p1.camera.z <= ROAD.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) continue;
      this.renderSegment(W, H, ROAD.roadWidth, segment, race.trackDef, this.time);
      maxY = segment.p1.screen.y;
    }
    // Start gantry over the line.
    this.drawGantry(race, baseSegment);
    for (let n = ROAD.drawDistance - 1; n > 0; n--) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      for (const sprite of segment.sprites) {
        const scale = segment.p1.screen.scale;
        const destX = segment.p1.screen.x + scale * sprite.offset * ROAD.roadWidth * W / 2;
        const destY = segment.p1.screen.y;
        this.drawSprite(sprites[sprite.kind], SPRITE_SCALE[sprite.kind] * scale, destX, destY, sprite.offset < 0 ? -0.5 : -0.5, -1, segment.clip);
      }
      for (const item of segment.items) {
        if (item.taken > 0) continue;
        const scale = segment.p1.screen.scale;
        const destX = segment.p1.screen.x + scale * item.offset * ROAD.roadWidth * W / 2;
        const bob = Math.sin(this.time * 3.4 + item.spin) * 900 * scale * H * 0.5;
        this.drawSprite(sprites.itemBox, SPRITE_SCALE.itemBox * scale, destX, segment.p1.screen.y - bob, -0.5, -1, segment.clip);
      }
      for (const pearl of segment.pearls) {
        if (pearl.taken) continue;
        const scale = segment.p1.screen.scale;
        const destX = segment.p1.screen.x + scale * pearl.offset * ROAD.roadWidth * W / 2;
        const r = Math.max(1.5, scale * 52000);
        const destY = segment.p1.screen.y - r * 2.1 + Math.sin(this.time * 4 + segment.index) * r * 0.3;
        const g = ctx.createRadialGradient(destX - r * 0.3, destY - r * 0.3, 1, destX, destY, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#ffe9f4'); g.addColorStop(1, '#f7a8c4');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(destX, destY, r, 0, 7); ctx.fill();
      }
      for (const hazard of segment.hazards) {
        const scale = segment.p1.screen.scale;
        const destX = segment.p1.screen.x + scale * hazard.offset * ROAD.roadWidth * W / 2;
        const w = scale * 150000, h = w * 0.42;
        ctx.strokeStyle = '#1d9e63'; ctx.lineWidth = Math.max(2, w * 0.09); ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(destX + i * w * 0.16, segment.p1.screen.y);
          ctx.quadraticCurveTo(destX + i * w * 0.22, segment.p1.screen.y - h * 0.7,
            destX + i * w * 0.3 + Math.sin(this.time * 5 + i) * w * 0.05, segment.p1.screen.y - h);
          ctx.stroke();
        }
      }
      for (const rival of segment.cars) {
        const scale = segment.p1.screen.scale;
        const destX = segment.p1.screen.x + scale * rival.offset * ROAD.roadWidth * W / 2;
        const variant = rival.spin > 0 ? 1 : (rival.offset < p.x - 0.4 ? 2 : rival.offset > p.x + 0.4 ? 0 : 1);
        this.drawKart(sprites.karts[rival.index][variant], scale, destX, segment.p1.screen.y, segment.clip, {
          name: rival.racer.name, shield: rival.shield > 0,
          spinAngle: rival.spin > 0 ? (1.35 - rival.spin) * 11 : 0,
          bounce: rival.speed / ROAD.maxSpeed,
        });
      }
      if (segment.fog < 1) {
        ctx.globalAlpha = 1 - segment.fog;
        ctx.fillStyle = race.trackDef.fog;
        ctx.fillRect(0, segment.p2.screen.y, W, segment.p1.screen.y - segment.p2.screen.y);
        ctx.globalAlpha = 1;
      }
    }
    this.drawProjectiles(race, baseSegment);
    this.drawParticles(race, baseSegment, playerY);
    if (!race.hidePlayer) this.drawPlayerKart(race, sprites, speedRatio);
    if (p.boost > 0) this.drawSpeedLines(speedRatio);
    if (race.flash > 0) {
      ctx.fillStyle = `rgba(120,200,255,${race.flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    this.drawVignette();
  }
  drawGantry(race, baseSegment) {
    const track = race.track;
    const dist = (0 - race.player.z + track.length) % track.length;
    if (dist > ROAD.segmentLength * 130) return;
    const segment = track.segments[2];
    if (!segment.p1.screen.scale || segment.p1.camera.z <= 0) return;
    const ctx = this.ctx, s = segment.p1.screen;
    const halfW = s.w * 1.34, postH = s.w * 1.05;
    if (postH < 14) return;
    ctx.fillStyle = '#232733';
    ctx.fillRect(s.x - halfW - postH * 0.05, s.y - postH, postH * 0.1, postH);
    ctx.fillRect(s.x + halfW - postH * 0.05, s.y - postH, postH * 0.1, postH);
    const bannerH = postH * 0.3;
    roundRect(ctx, s.x - halfW - postH * 0.08, s.y - postH - bannerH, halfW * 2 + postH * 0.16, bannerH, 10);
    ctx.fillStyle = '#ff4757'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, bannerH * 0.05); ctx.stroke();
    if (bannerH > 22) text(ctx, 'TIDEPOOL TURBO GP', s.x, s.y - postH - bannerH * 0.24, bannerH * 0.52, '#ffffff', 'center');
    const cells = 14, cellW = (halfW * 2) / cells;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#14161d' : '#ffffff';
      ctx.fillRect(s.x - halfW + i * cellW, s.y - postH, cellW, bannerH * 0.32);
    }
  }
  drawProjectiles(race, baseSegment) {
    const ctx = this.ctx, track = race.track;
    for (const star of race.projectiles) {
      const segment = track.segmentAt(star.z);
      const rel = (segment.index - baseSegment.index + track.segments.length) % track.segments.length;
      if (rel > ROAD.drawDistance || !segment.p1.screen.scale) continue;
      const scale = segment.p1.screen.scale;
      const destX = segment.p1.screen.x + scale * star.x * ROAD.roadWidth * W / 2;
      const r = clamp(scale * 90000, 6, 54);
      const destY = segment.p1.screen.y - r * 1.5;
      ctx.save();
      ctx.translate(destX, destY); ctx.rotate(this.time * 9);
      ctx.fillStyle = '#ffd32a'; ctx.strokeStyle = '#ff8c1a'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? r * 0.48 : r;
        const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  drawParticles(race, baseSegment, playerY) {
    const ctx = this.ctx, track = race.track;
    for (const pt of race.particles) {
      const segment = track.segmentAt(pt.z);
      const rel = (segment.index - baseSegment.index + track.segments.length) % track.segments.length;
      if (rel > 70 || !segment.p1.screen.scale) continue;
      const scale = segment.p1.screen.scale;
      const destX = segment.p1.screen.x + scale * pt.x * ROAD.roadWidth * W / 2;
      const size = clamp(pt.size * scale * 2600, 2, 30);
      const destY = segment.p1.screen.y - size * (pt.confetti ? 2.6 : 0.7);
      ctx.globalAlpha = clamp(pt.life * 1.8, 0, 1);
      ctx.fillStyle = pt.colour;
      if (pt.confetti) ctx.fillRect(destX - size / 2, destY, size, size * 0.55);
      else { ctx.beginPath(); ctx.arc(destX, destY, size / 2, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  drawPlayerKart(race, sprites, speedRatio) {
    const ctx = this.ctx, p = race.player;
    const bounce = speedRatio * (p.offRoad ? 2.2 : 1);
    const destY = H - 26 - Math.abs(Math.sin(this.time * 24)) * 5 * bounce + p.wheelie * -6;
    const destX = W / 2 + p.steerVisual * 26;
    const scale = 0.00054;
    // Exhaust flames while boosting.
    if (p.boost > 0) {
      for (const side of [-1, 1]) {
        const fx = destX + side * 72, fy = destY - 34;
        const flame = 66 + Math.sin(this.time * 46 + side) * 22;
        const g = ctx.createLinearGradient(fx, fy, fx, fy + flame);
        g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(84,214,255,.9)');
        g.addColorStop(1, 'rgba(255,140,26,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(fx - 17, fy); ctx.lineTo(fx + 17, fy); ctx.lineTo(fx, fy + flame);
        ctx.closePath(); ctx.fill();
      }
    }
    const variant = p.steerVisual < -0.35 ? 0 : p.steerVisual > 0.35 ? 2 : 1;
    this.drawKart(sprites.karts[0][variant], scale * 0.92, destX, destY, 0, {
      shield: p.shield > 0,
      spinAngle: p.spin > 0 ? (1.25 - p.spin) * 11 : 0,
      bounce: 0,
    });
    if (p.driftDir !== 0) {
      const tierColour = p.driftTier === 2 ? '#ffb03a' : p.driftTier === 1 ? '#38d6ff' : '#e8f6ff';
      text(ctx, p.driftTier === 2 ? 'ULTRA DRIFT!' : p.driftTier === 1 ? 'DRIFT CHARGED!' : 'DRIFTING…',
        W / 2, H - 236, 30, tierColour, 'center');
      panel(ctx, W / 2 - 130, H - 222, 260, 16, 0.5);
      roundRect(ctx, W / 2 - 126, H - 218, 252 * clamp(p.driftCharge / 1.55, 0, 1), 8, 4);
      ctx.fillStyle = tierColour; ctx.fill();
    }
  }
  drawSpeedLines(speedRatio) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + this.time * 0.7;
      const r0 = 330 + ((i * 67 + this.time * 900) % 190);
      const x1 = W / 2 + Math.cos(ang) * r0, y1 = H / 2 + Math.sin(ang) * r0 * 0.62;
      const x2 = W / 2 + Math.cos(ang) * (r0 + 64), y2 = H / 2 + Math.sin(ang) * (r0 + 64) * 0.62;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  }
  drawVignette() {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,8,20,.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  drawHUD(race, muted) {
    const ctx = this.ctx, p = race.player;
    // Position and lap, big enough to read at thumbnail size.
    panel(ctx, 22, 20, 252, 118);
    text(ctx, ordinal(race.position), 44, 96, 72, race.position === 1 ? '#ffd32a' : '#ffffff');
    text(ctx, `of 8`, 168, 96, 30, '#bfe9ff');
    text(ctx, `LAP ${Math.min(race.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 44, 128, 30, '#7bedff');
    // Race clock and laps.
    panel(ctx, W - 318, 20, 296, 118);
    text(ctx, formatTime(race.time), W - 44, 74, 46, '#ffffff', 'right');
    text(ctx, `BEST ${formatTime(race.bestLap)}`, W - 44, 108, 24, '#bfe9ff', 'right');
    text(ctx, `PEARLS ${race.pearls}`, W - 44, 132, 24, '#ffe9f4', 'right');
    // Item slot.
    panel(ctx, 22, H - 168, 238, 146);
    text(ctx, 'ITEM  [E]', 40, H - 132, 22, '#bfe9ff');
    if (p.item) {
      const item = ITEMS[p.item];
      const pulse = 1 + Math.sin(this.time * 6) * 0.06;
      ctx.save(); ctx.translate(84, H - 72); ctx.scale(pulse, pulse);
      roundRect(ctx, -34, -34, 68, 68, 16);
      ctx.fillStyle = item.colour; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      text(ctx, item.icon, 0, 17, 44, '#10203c', 'center');
      ctx.restore();
      const words = item.name.split(' ');
      words.forEach((w, i) => text(ctx, w, 132, H - 86 + i * 30, 25, '#ffffff'));
    } else {
      roundRect(ctx, 50, H - 106, 68, 68, 16);
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, '?', 84, H - 58, 40, 'rgba(255,255,255,.55)', 'center');
      text(ctx, 'grab a', 132, H - 86, 24, '#bfe9ff');
      text(ctx, 'blue box', 132, H - 56, 24, '#bfe9ff');
    }
    if (p.shield > 0) text(ctx, 'SHIELD ON', 40, H - 182, 24, '#ffe9a8');
    // Speedometer.
    const kmh = Math.round(p.speed / ROAD.maxSpeed * 168);
    panel(ctx, W - 272, H - 168, 250, 146);
    text(ctx, `${kmh}`, W - 118, H - 66, 72, p.boost > 0 ? '#38d6ff' : '#ffffff', 'right');
    text(ctx, 'km/h', W - 44, H - 66, 26, '#bfe9ff', 'right');
    const barW = 202;
    roundRect(ctx, W - 248, H - 48, barW, 14, 7); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
    roundRect(ctx, W - 248, H - 48, barW * clamp(p.speed / (ROAD.maxSpeed * 1.38), 0, 1), 14, 7);
    ctx.fillStyle = p.boost > 0 ? '#38d6ff' : '#ffd32a'; ctx.fill();
    text(ctx, p.boost > 0 ? 'BOOSTING!' : 'SPEED', W - 248, H - 126, 22, '#bfe9ff');
    // Progress ribbon with every kart as a coloured dot.
    const ribbonX = 330, ribbonW = W - 660, ribbonY = 34;
    panel(ctx, ribbonX - 14, 18, ribbonW + 28, 58, 0.5);
    text(ctx, race.trackDef.name, W / 2, 44, 21, '#ffffff', 'center');
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ribbonX, ribbonY + 26); ctx.lineTo(ribbonX + ribbonW, ribbonY + 26); ctx.stroke();
    const totalRace = TOTAL_LAPS * race.track.length;
    for (const rival of race.rivals) {
      const fx = ribbonX + clamp(rival.total / totalRace, 0, 1) * ribbonW;
      ctx.beginPath(); ctx.arc(fx, ribbonY + 26, 8, 0, 7);
      ctx.fillStyle = rival.racer.body; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
    const px = ribbonX + clamp(p.total / totalRace, 0, 1) * ribbonW;
    ctx.beginPath(); ctx.arc(px, ribbonY + 26, 11, 0, 7);
    ctx.fillStyle = '#ff4757'; ctx.fill(); ctx.strokeStyle = '#ffd32a'; ctx.lineWidth = 3.5; ctx.stroke();
    // Live standings ticker on the right.
    if (race.phase === 'finished') return this.drawControlsHint(race, muted);
    const rows = race.standings();
    panel(ctx, W - 218, 152, 196, 8 * 27 + 18, 0.46);
    rows.forEach((row, i) => {
      const y = 182 + i * 27;
      ctx.beginPath(); ctx.arc(W - 192, y - 7, 8, 0, 7); ctx.fillStyle = row.colour; ctx.fill();
      text(ctx, `${i + 1} ${row.name}`, W - 176, y, 21, row.isPlayer ? '#ffd32a' : '#eaf6ff');
    });
    this.drawControlsHint(race, muted);
  }
  drawControlsHint(race, muted) {
    const ctx = this.ctx;
    text(ctx, 'WASD / arrows drive · SHIFT drift · E item · P pause · M mute' + (muted ? ' (muted)' : ''),
      W / 2, H - 16, 20, 'rgba(255,255,255,.92)', 'center', 700);
    if (race.messageTime > 0 && race.phase === 'racing') {
      const scale = 1 + Math.max(0, race.messageTime - 1.9) * 0.5;
      ctx.save(); ctx.translate(W / 2, 150); ctx.scale(scale, scale);
      text(ctx, race.message, 0, 0, 52, '#ffd32a', 'center');
      ctx.restore();
    }
    if (race.phase === 'countdown') this.drawCountdown(race);
  }
  drawCountdown(race) {
    const ctx = this.ctx;
    const count = Math.ceil(race.countdown);
    panel(ctx, W / 2 - 210, 96, 420, 196, 0.55);
    text(ctx, race.trackDef.name, W / 2, 142, 30, '#7bedff', 'center');
    text(ctx, `${TOTAL_LAPS} LAPS · 8 KARTS · ITEMS ON`, W / 2, 178, 22, '#ffffff', 'center', 700);
    for (let i = 0; i < 3; i++) {
      const lit = count <= 3 - i;
      ctx.beginPath(); ctx.arc(W / 2 - 76 + i * 76, 232, 30, 0, 7);
      ctx.fillStyle = lit ? (count === 0 ? '#2ed573' : '#ff4757') : 'rgba(255,255,255,.22)';
      ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    }
    text(ctx, count > 0 ? `${count}` : 'GO!', W / 2, 404, 118, count > 0 ? '#ffffff' : '#2ed573', 'center');
    text(ctx, 'Hold W to rev · drift the bends with SHIFT', W / 2, 452, 26, '#ffffff', 'center', 700);
  }
}
export { panel, text, roundRect };
