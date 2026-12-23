// Race simulation: player physics with drift charging, seven AI rivals with
// rubber banding, item boxes weighted for comebacks, laps and live position.
import { ROAD, RACERS, TOTAL_LAPS } from './config.js';
import { Track, clamp, increase, overlap, percentRemaining, interpolate } from './track.js';

export function itemForPosition(position, roll) {
  // Comeback weighting: leaders get defence, the back of the pack gets teeth.
  const table = position <= 1
    ? [['kelp', 0.42], ['shield', 0.78], ['bubble', 1]]
    : position <= 3
      ? [['bubble', 0.4], ['kelp', 0.62], ['shield', 0.8], ['star', 1]]
      : position <= 6
        ? [['bubble', 0.42], ['star', 0.74], ['shield', 0.88], ['kelp', 1]]
        : [['bubble', 0.34], ['star', 0.62], ['surge', 0.82], ['shield', 1]];
  for (const [item, upto] of table) if (roll <= upto) return item;
  return 'bubble';
}

export class Race {
  constructor(trackDef, difficulty, audio, seed = 7) {
    this.track = new Track(trackDef);
    this.trackDef = trackDef;
    this.difficulty = difficulty;
    this.audio = audio;
    this.seed = seed;
    this.reset();
  }
  rand() { this.seed = (this.seed * 1103515245 + 12345) % 2147483648; return this.seed / 2147483648; }
  reset() {
    const track = this.track;
    for (const seg of track.segments) {
      seg.cars = []; seg.hazards = [];
      for (const item of seg.items) item.taken = 0;
      for (const pearl of seg.pearls) pearl.taken = false;
    }
    this.phase = 'countdown'; // countdown, racing, finished
    this.countdown = 3.6;
    this.countBeeped = 4;
    this.time = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.bestLap = Infinity;
    this.lastLap = 0;
    this.position = 8;
    this.pearls = 0;
    this.message = '';
    this.messageTime = 0;
    this.particles = [];
    this.projectiles = [];
    this.shake = 0;
    this.flash = 0;
    this.player = {
      x: 0.36, z: 0, speed: 0, item: null, shield: 0, boost: 0, spin: 0,
      driftDir: 0, driftCharge: 0, driftTier: 0, offRoad: false, finishedAt: 0,
      total: 0, steerVisual: 0, wheelie: 0,
    };
    // Staggered grid: rivals start ahead in two columns, player at the back.
    this.rivals = RACERS.slice(1).map((racer, i) => {
      const row = Math.floor(i / 2), col = i % 2;
      const z = 2600 + (6 - i) * 1250;
      return {
        racer, index: i + 1, offset: col === 0 ? -0.38 : 0.38, z,
        speed: 0, total: z, lap: 1, spin: 0, boost: 0, slow: 0, shield: 0,
        wobble: this.rand() * 6.28, itemTimer: 6 + this.rand() * 9, finishedAt: 0,
        laneBias: (this.rand() - 0.5) * 0.7, row,
      };
    });
    this.placeCars();
  }
  get playerSegment() { return this.track.segmentAt(this.player.z); }
  say(text, seconds = 2.2) { this.message = text; this.messageTime = seconds; }
  placeCars() {
    for (const seg of this.track.segments) seg.cars = [];
    for (const rival of this.rivals) {
      rival.segment = this.track.segmentAt(rival.z);
      rival.segment.cars.push(rival);
    }
  }
  startRacing() { this.phase = 'racing'; this.say('GO!', 1.1); }
  update(dt, input) {
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 2);
    this.updateParticles(dt);
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (whole !== this.countBeeped && whole >= 0 && whole <= 3) {
        this.countBeeped = whole;
        this.audio.countBeep(whole === 0);
      }
      // Revving on the grid: throttle blips shake the kart, nothing moves.
      this.player.wheelie = input.throttle ? Math.min(1, this.player.wheelie + dt * 4) : Math.max(0, this.player.wheelie - dt * 3);
      if (this.countdown <= 0) this.startRacing();
      return;
    }
    if (this.phase === 'finished') {
      this.player.speed = Math.max(0, this.player.speed - ROAD.decel * -dt * 0.4);
      this.player.z = increase(this.player.z, dt * this.player.speed, this.track.length);
      this.updateRivals(dt, true);
      this.placeCars();
      return;
    }
    this.time += dt;
    this.updatePlayer(dt, input);
    this.updateRivals(dt, false);
    this.updateProjectiles(dt);
    this.placeCars();
    this.updateStandings();
  }
  updatePlayer(dt, input) {
    const p = this.player, track = this.track;
    const segment = this.playerSegment;
    const speedRatio = p.speed / ROAD.maxSpeed;
    const startZ = p.z;
    p.shield = Math.max(0, p.shield - dt);
    p.boost = Math.max(0, p.boost - dt);
    p.spin = Math.max(0, p.spin - dt);
    const maxSpeed = ROAD.maxSpeed * (p.boost > 0 ? 1.38 : 1) * (p.spin > 0 ? 0.25 : 1);

    // Drift: hold Shift while steering at speed to lock a slide and charge.
    const wantDrift = input.drift && input.steer !== 0 && speedRatio > 0.42 && p.spin <= 0;
    if (wantDrift && p.driftDir === 0) { p.driftDir = Math.sign(input.steer); p.driftCharge = 0; }
    if (p.driftDir !== 0) {
      if (!input.drift || speedRatio < 0.3 || p.spin > 0) {
        const tier = p.driftCharge > 1.55 ? 2 : p.driftCharge > 0.75 ? 1 : 0;
        if (tier > 0) {
          p.boost = Math.max(p.boost, 0.65 + tier * 0.55);
          this.audio.driftBoost(tier);
          this.say(tier === 2 ? 'ULTRA DRIFT BOOST!' : 'DRIFT BOOST!', 1.2);
          this.burst(p.x, 0, tier === 2 ? '#ff9f43' : '#38d6ff', 26, 1.6);
        }
        p.driftDir = 0; p.driftCharge = 0; p.driftTier = 0;
      } else {
        p.driftCharge += dt;
        p.driftTier = p.driftCharge > 1.55 ? 2 : p.driftCharge > 0.75 ? 1 : 0;
        if (Math.random() < 0.85) {
          this.particles.push({
            x: p.x - p.driftDir * 0.22, z: p.z + 300, vx: -p.driftDir * (0.5 + Math.random()),
            vz: p.speed * 0.42, life: 0.5, size: 6 + Math.random() * 8,
            colour: p.driftTier === 2 ? '#ffb03a' : p.driftTier === 1 ? '#38d6ff' : '#e8f6ff',
          });
        }
      }
    }
    const dx = dt * 2.15 * Math.min(1, speedRatio * 2.2 + 0.12);
    if (p.spin > 0) {
      p.steerVisual += dt * 14;
    } else if (p.driftDir !== 0) {
      p.x += p.driftDir * dx * 0.82 + input.steer * dx * 0.38;
      p.steerVisual += ((p.driftDir * 1.5) - p.steerVisual) * Math.min(1, dt * 9);
    } else {
      p.x += input.steer * dx;
      p.steerVisual += (input.steer - p.steerVisual) * Math.min(1, dt * 10);
    }
    p.x -= dx * speedRatio * segment.curve * ROAD.centrifugal;
    p.x = clamp(p.x, -2.35, 2.35);

    const onShortcut = segment.shortcut && Math.sign(segment.curve || 1) * p.x > 1.02 && Math.abs(p.x) < 1.85;
    p.offRoad = Math.abs(p.x) > 1 && !onShortcut;
    if (onShortcut && speedRatio > 0.5 && Math.random() < 0.5) {
      this.particles.push({ x: p.x, z: p.z, vx: (Math.random() - 0.5) * 1.4, vz: -1800, life: 0.5, size: 7, colour: '#f6d68a' });
    }
    if (input.throttle && p.spin <= 0) p.speed += ROAD.accel * dt * (p.boost > 0 ? 1.7 : 1);
    else if (input.brake) p.speed += ROAD.braking * dt;
    else p.speed += ROAD.decel * dt;
    if (p.offRoad && p.speed > ROAD.offRoadLimit) {
      p.speed += ROAD.offRoadDecel * dt;
      if (Math.random() < 0.6) this.particles.push({ x: p.x, z: p.z, vx: (Math.random() - 0.5) * 2, vz: -1200, life: 0.45, size: 8, colour: '#8a6b45' });
      this.shake = Math.min(0.5, this.shake + dt * 1.4);
    }
    if (segment.boostPad && Math.abs(p.x) < 0.92 && p.spin <= 0) {
      if (p.boost <= 0.05) { this.audio.boost(); this.say('BOOST PAD!', 0.9); }
      p.boost = Math.max(p.boost, 0.85);
    }
    p.speed = clamp(p.speed, 0, maxSpeed);
    if (p.boost > 0 && Math.random() < 0.9) {
      this.particles.push({ x: p.x + (Math.random() - 0.5) * 0.2, z: p.z + 200, vx: 0, vz: p.speed * 0.3, life: 0.34, size: 10 + Math.random() * 9, colour: Math.random() < 0.5 ? '#38d6ff' : '#ffd32a' });
    }
    p.z = increase(p.z, dt * p.speed, track.length);
    p.total += dt * p.speed;

    // Lap crossing: only counts coming round the loop the right way.
    if (startZ > track.length - ROAD.segmentLength * 4 && p.z < ROAD.segmentLength * 4 && p.speed > 0) {
      const lapTime = this.time - this.lapStart;
      if (this.lap >= 1 && lapTime > 8) { this.lastLap = lapTime; this.bestLap = Math.min(this.bestLap, lapTime); }
      this.lapStart = this.time;
      if (this.lap >= TOTAL_LAPS) { this.finishRace(); return; }
      this.lap++;
      this.audio.lap();
      this.say(this.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${this.lap} OF ${TOTAL_LAPS}`, 2);
    }
    this.collectPickups(segment);
    this.collideWithRivals(segment);
    this.collideWithHazards(segment);
    if (input.consumeItem() && p.item) this.useItem();
  }
  collectPickups(segment) {
    const p = this.player;
    for (const item of segment.items) {
      if (item.taken > 0) continue;
      if (overlap(p.x, 0.55, item.offset, 0.42, 1)) {
        item.taken = 6;
        if (!p.item) {
          p.item = itemForPosition(this.position, this.rand());
          this.audio.pickup();
          this.say('ITEM GET!', 0.9);
          this.burst(item.offset, 0, '#54d6ff', 16, 1.1);
        }
      }
    }
    for (const pearl of segment.pearls) {
      if (!pearl.taken && overlap(p.x, 0.5, pearl.offset, 0.3, 1)) {
        pearl.taken = true; this.pearls++;
        p.speed = Math.min(ROAD.maxSpeed * 1.05, p.speed + 130);
        this.audio.pearl();
        this.burst(pearl.offset, 0, '#fff3b0', 7, 0.8);
      }
    }
    for (const seg of this.track.segments) for (const item of seg.items) if (item.taken > 0) item.taken = Math.max(0, item.taken - 0.016);
  }
  collideWithRivals(segment) {
    const p = this.player;
    for (const rival of segment.cars) {
      if (rival.spin > 0) continue;
      if (overlap(p.x, 0.62, rival.offset, 0.62, 0.92) && p.speed > rival.speed * 0.55) {
        if (p.boost > 0 && p.speed > rival.speed + 900) {
          this.spinRival(rival, 'RAMMED!');
          p.speed *= 0.94;
        } else if (p.spin <= 0) {
          p.speed = Math.min(p.speed, rival.speed * 0.92 + 500);
          p.x += (p.x < rival.offset ? -1 : 1) * 0.16;
          this.shake = Math.min(0.7, this.shake + 0.35);
          this.audio.bump();
          this.burst(p.x, 0, '#ffffff', 10, 1);
        }
      }
    }
  }
  collideWithHazards(segment) {
    const p = this.player;
    for (const hazard of segment.hazards) {
      if (hazard.dead) continue;
      if (overlap(p.x, 0.55, hazard.offset, 0.4, 1)) {
        hazard.dead = true;
        this.hitPlayer('KELP SNARE!');
      }
    }
  }
  hitPlayer(reason) {
    const p = this.player;
    if (p.shield > 0) {
      p.shield = 0; this.audio.shield(); this.say('SHIELD BLOCKED IT!', 1.4);
      this.burst(p.x, 0, '#ffe9a8', 22, 1.4);
      return;
    }
    if (p.spin > 0) return;
    p.spin = 1.25; p.speed *= 0.32; p.driftDir = 0; p.driftCharge = 0;
    this.shake = 0.8; this.flash = 0.5;
    this.audio.spin();
    this.say(reason, 1.6);
    this.burst(p.x, 0, '#ff5964', 24, 1.5);
  }
  spinRival(rival, reason) {
    if (rival.shield > 0) { rival.shield = 0; return; }
    if (rival.spin > 0) return;
    rival.spin = 1.35; rival.speed *= 0.3;
    if (reason) this.say(`${rival.racer.name} ${reason}`, 1.5);
    this.audio.spin();
  }
  useItem() {
    const p = this.player, item = p.item;
    p.item = null;
    if (item === 'bubble') { p.boost = Math.max(p.boost, 1.7); this.audio.boost(); this.say('TURBO BUBBLE!', 1.1); }
    else if (item === 'shield') { p.shield = 9; this.audio.shield(); this.say('PEARL SHIELD UP!', 1.1); }
    else if (item === 'kelp') {
      const behind = this.track.segmentAt(p.z - ROAD.segmentLength * 2);
      behind.hazards.push({ offset: clamp(p.x, -0.85, 0.85), dead: false, age: 0 });
      this.audio.pickup(); this.say('KELP DROPPED!', 1);
    } else if (item === 'star') {
      const ahead = this.rivals.filter((r) => r.total > p.total).sort((a, b) => a.total - b.total)[0];
      this.projectiles.push({ x: p.x, z: p.z + 600, speed: p.speed + 5200, target: ahead || null, life: 4 });
      this.audio.boost(); this.say('SEEKER STAR AWAY!', 1.1);
    } else if (item === 'surge') {
      let hit = 0;
      for (const rival of this.rivals) if (rival.total > p.total) { rival.slow = 3.2; hit++; }
      this.audio.surge(); this.flash = 0.7; this.shake = 0.5;
      this.say(`TIDE SURGE HIT ${hit} KARTS!`, 1.8);
    }
  }
  updateProjectiles(dt) {
    for (const star of this.projectiles) {
      star.life -= dt;
      star.z = increase(star.z, dt * star.speed, this.track.length);
      if (star.target) {
        star.x += clamp(star.target.offset - star.x, -dt * 2.4, dt * 2.4);
        const dz = (star.target.z - star.z + this.track.length) % this.track.length;
        if (dz < 900 || dz > this.track.length - 900) {
          if (Math.abs(star.x - star.target.offset) < 0.75) {
            this.spinRival(star.target, 'STARRED!');
            star.life = 0;
            this.burst(star.x, 1, '#ffd32a', 24, 1.6);
          }
        }
      }
      if (Math.random() < 0.8) this.particles.push({ x: star.x, z: star.z, vx: 0, vz: -800, life: 0.35, size: 7, colour: '#ffd32a' });
    }
    this.projectiles = this.projectiles.filter((s) => s.life > 0);
  }
  updateRivals(dt, cruise) {
    const p = this.player;
    for (const rival of this.rivals) {
      rival.spin = Math.max(0, rival.spin - dt);
      rival.boost = Math.max(0, rival.boost - dt);
      rival.slow = Math.max(0, rival.slow - dt);
      rival.shield = Math.max(0, rival.shield - dt);
      const segment = this.track.segmentAt(rival.z);
      const curveSlow = 1 - Math.min(0.4, Math.abs(segment.curve) * 0.062);
      let target = ROAD.maxSpeed * rival.racer.skill * this.difficulty.ai * curveSlow;
      if (!cruise) {
        const gap = rival.total - p.total;
        target *= 1 + clamp(-gap / 90000, -1, 1) * this.difficulty.rubber;
      }
      if (rival.boost > 0) target *= 1.32;
      if (rival.slow > 0) target *= 0.55;
      if (rival.spin > 0) target *= 0.22;
      const rate = rival.speed < target ? 2600 : 5200;
      rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
      rival.z = increase(rival.z, dt * rival.speed, this.track.length);
      rival.total += dt * rival.speed;
      rival.lap = Math.min(TOTAL_LAPS, Math.floor(rival.total / this.track.length) + 1);
      if (!rival.finishedAt && rival.total >= TOTAL_LAPS * this.track.length) {
        rival.finishedAt = this.time;
        if (this.phase === 'racing') this.say(`${rival.racer.name} FINISHED!`, 1.6);
      }
      // Racing line: lean into the bend, wobble a little, dodge hazards.
      rival.wobble += dt * 0.7;
      let want = clamp(-segment.curve * 0.09 + rival.laneBias + Math.sin(rival.wobble) * 0.22, -0.82, 0.82);
      for (const hazard of segment.hazards) {
        if (!hazard.dead && Math.abs(hazard.offset - rival.offset) < 0.5) want = hazard.offset + (rival.offset < hazard.offset ? -0.65 : 0.65);
      }
      rival.offset += clamp(want - rival.offset, -dt * 0.85, dt * 0.85);
      for (const hazard of segment.hazards) {
        if (!hazard.dead && overlap(rival.offset, 0.55, hazard.offset, 0.4, 1) && rival.spin <= 0) {
          hazard.dead = true;
          this.spinRival(rival, 'SNARED!');
        }
      }
      for (const item of segment.items) {
        if (item.taken <= 0 && overlap(rival.offset, 0.55, item.offset, 0.42, 1)) item.taken = 6;
      }
      // Rivals use their own tricks on a timer so races stay alive.
      rival.itemTimer -= dt;
      if (!cruise && rival.itemTimer <= 0 && rival.spin <= 0) {
        rival.itemTimer = 9 + this.rand() * 11;
        const roll = this.rand();
        if (roll < 0.42) rival.boost = 1.4;
        else if (roll < 0.62) rival.shield = 8;
        else if (roll < 0.82) {
          const behind = this.track.segmentAt(rival.z - ROAD.segmentLength * 2);
          behind.hazards.push({ offset: clamp(rival.offset, -0.85, 0.85), dead: false, age: 0 });
        } else if (rival.total < p.total && p.total - rival.total < 26000) {
          this.hitPlayer(`${rival.racer.name}'S SEEKER STAR!`);
        }
      }
    }
    for (const seg of this.track.segments) {
      for (const hazard of seg.hazards) { hazard.age += dt; if (hazard.age > 26) hazard.dead = true; }
      seg.hazards = seg.hazards.filter((h) => !h.dead);
    }
  }
  updateStandings() {
    const p = this.player;
    this.position = 1 + this.rivals.filter((r) => r.total > p.total).length;
  }
  standings() {
    const rows = this.rivals.map((r) => ({
      name: r.racer.name, colour: r.racer.body, total: r.total,
      finishedAt: r.finishedAt, isPlayer: false, lap: r.lap,
    }));
    rows.push({
      name: 'YOU', colour: RACERS[0].body, total: this.player.total,
      finishedAt: this.player.finishedAt, isPlayer: true, lap: this.lap,
    });
    return rows.sort((a, b) => b.total - a.total);
  }
  finishRace() {
    this.phase = 'finished';
    this.player.finishedAt = this.time;
    this.updateStandings();
    this.audio.finish(this.position === 1);
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 2.4, z: this.player.z + Math.random() * 2400,
        vx: (Math.random() - 0.5) * 1.6, vz: -600 - Math.random() * 1600,
        life: 1.6 + Math.random(), size: 6 + Math.random() * 8,
        colour: ['#ff4757', '#ffd32a', '#2ed573', '#38d6ff', '#ff9ff3'][i % 5], confetti: true,
      });
    }
  }
  burst(x, ahead, colour, count, power) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.3, z: this.player.z + 400 + ahead * 900,
        vx: (Math.random() - 0.5) * 2.2 * power, vz: this.player.speed * 0.45 - Math.random() * 900 * power,
        life: 0.4 + Math.random() * 0.45, size: 5 + Math.random() * 8, colour,
      });
    }
  }
  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.z = increase(pt.z, dt * pt.vz, this.track.length);
      if (pt.confetti) pt.vx += Math.sin(pt.life * 9) * dt * 1.4;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0).slice(-420);
  }
  // Camera helpers shared with the renderer.
  cameraState() {
    const p = this.player;
    const segment = this.playerSegment;
    const pct = percentRemaining(p.z, ROAD.segmentLength);
    const playerY = interpolate(segment.p1.world.y, segment.p2.world.y, pct);
    return { segment, pct, playerY, cameraZ: p.z - ROAD.cameraDepth * ROAD.cameraHeight };
  }
}
