// Track building: a loop of road segments with curves, hills, decor, item
// boxes, boost pads, pearl lines and one risky beach shortcut per circuit.
import { ROAD } from './config.js';

const LENGTH = { none: 0, short: 15, medium: 30, long: 50 };
const CURVE = { none: 0, easy: 2, medium: 3.8, hard: 5.6 };
const HILL = { none: 0, low: 22, medium: 46, high: 74 };

function easeIn(a, b, p) { return a + (b - a) * p * p; }
function easeInOut(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function overlap(x1, w1, x2, w2, pct = 1) {
  const h1 = (w1 * pct) / 2, h2 = (w2 * pct) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
}

export class Track {
  constructor(definition) {
    this.definition = definition;
    this.segments = [];
    this.build(definition.id);
    this.length = this.segments.length * ROAD.segmentLength;
    this.decorate(definition.id);
  }
  lastY() { return this.segments.length === 0 ? 0 : this.segments[this.segments.length - 1].p2.world.y; }
  addSegment(curve, y) {
    const n = this.segments.length;
    this.segments.push({
      index: n, curve, sprites: [], cars: [], items: [], pearls: [], hazards: [],
      boostPad: false, shortcut: false, color: Math.floor(n / ROAD.rumbleLength) % 2,
      p1: { world: { y: this.lastY(), z: n * ROAD.segmentLength }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
      fog: 0, clip: 0, looped: false,
    });
  }
  addRoad(enter, hold, leave, curve, y = 0) {
    const startY = this.lastY(), endY = startY + y * ROAD.segmentLength, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) this.addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) this.addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) this.addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  addStraight(n = LENGTH.medium) { this.addRoad(n, n, n, 0); }
  addCurve(n, curve, y) { this.addRoad(n, n, n, curve, y); }
  addSCurves() {
    this.addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.low);
    this.addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
    this.addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
    this.addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
    this.addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, -HILL.medium);
  }
  build(id) {
    if (id === 'mangrove') {
      this.addStraight(LENGTH.short);
      this.addCurve(LENGTH.medium, CURVE.hard, HILL.low);
      this.addSCurves();
      this.addCurve(LENGTH.long, -CURVE.medium, HILL.high);
      this.addCurve(LENGTH.short, CURVE.hard, -HILL.medium);
      this.addStraight(LENGTH.short);
      this.addCurve(LENGTH.medium, -CURVE.hard, HILL.low);
      this.addCurve(LENGTH.long, CURVE.easy, -HILL.high);
      this.addSCurves();
      this.addCurve(LENGTH.medium, CURVE.medium, HILL.medium);
      this.addStraight(LENGTH.short);
    } else {
      this.addStraight(LENGTH.medium);
      this.addCurve(LENGTH.long, CURVE.easy, HILL.low);
      this.addCurve(LENGTH.medium, -CURVE.medium, HILL.medium);
      this.addStraight(LENGTH.short);
      this.addSCurves();
      this.addCurve(LENGTH.long, CURVE.medium, HILL.high);
      this.addCurve(LENGTH.medium, CURVE.hard, -HILL.low);
      this.addStraight(LENGTH.short);
      this.addCurve(LENGTH.long, -CURVE.easy, -HILL.medium);
      this.addCurve(LENGTH.medium, -CURVE.hard, HILL.low);
      this.addStraight(LENGTH.short);
    }
    // Flatten the run back to the start line so the loop joins cleanly.
    const drop = this.lastY(), count = Math.min(60, this.segments.length);
    for (let i = 0; i < count; i++) {
      const seg = this.segments[this.segments.length - count + i];
      const p = (i + 1) / count;
      seg.p2.world.y -= drop * p;
      if (i > 0) seg.p1.world.y = this.segments[seg.index - 1].p2.world.y;
    }
    this.segments[0].p1.world.y = this.segments[this.segments.length - 1].p2.world.y;
  }
  decorate(id) {
    const total = this.segments.length;
    const decorCycle = id === 'mangrove'
      ? ['mangrove', 'lantern', 'rock', 'mangrove', 'sign', 'lantern', 'coral']
      : ['palm', 'coral', 'rock', 'palm', 'banner', 'shellsign', 'palm'];
    for (let n = 8; n < total; n++) {
      const seg = this.segments[n];
      if (n % 7 === 0) seg.sprites.push({ kind: decorCycle[(n / 7) % decorCycle.length | 0], offset: -2.6 - (n % 3) * 0.35 });
      if (n % 7 === 3) seg.sprites.push({ kind: decorCycle[(n / 7 + 3) % decorCycle.length | 0], offset: 2.6 + (n % 4) * 0.3 });
      if (n % 97 === 0) seg.sprites.push({ kind: 'grandstand', offset: n % 194 === 0 ? -4.6 : 4.6 });
      if (n % 211 === 0) seg.sprites.push({ kind: 'lighthouse', offset: -5.4 });
    }
    // Item box rows: five boxes across the road, readable long before arrival.
    for (let n = 90; n < total; n += 110) {
      for (const offset of [-0.72, -0.36, 0, 0.36, 0.72]) {
        this.segments[n].items.push({ offset, taken: 0, spin: (n + offset * 10) % 6.28 });
      }
    }
    // Boost pads on straights and pearl arcs that teach the racing line.
    for (let n = 40; n < total; n += 150) {
      for (let k = 0; k < 4; k++) this.segments[(n + k) % total].boostPad = true;
    }
    for (let n = 55; n < total; n += 95) {
      for (let k = 0; k < 6; k++) {
        const seg = this.segments[(n + k * 2) % total];
        seg.pearls.push({ offset: Math.sin(k / 5 * Math.PI) * 0.62 - 0.31, taken: false });
      }
    }
    // The beach shortcut: a sandy inside strip on one long bend. It keeps
    // full speed off the tarmac, but only if you commit to the inside line.
    let best = 0, bestCurve = 0;
    for (let n = 120; n < total - 80; n++) {
      const c = Math.abs(this.segments[n].curve);
      if (c > bestCurve) { bestCurve = c; best = n; }
    }
    this.shortcutStart = best;
    for (let n = best; n < best + 46 && n < total; n++) this.segments[n].shortcut = true;
    for (let n = 0; n < 6; n++) this.segments[n].startLine = true;
  }
  segmentAt(z) {
    const n = this.segments.length;
    return this.segments[((Math.floor(z / ROAD.segmentLength) % n) + n) % n];
  }
  project(point, cameraX, cameraY, cameraZ, width, height) {
    point.camera.x = (point.world.x || 0) - cameraX;
    point.camera.y = point.world.y - cameraY;
    point.camera.z = point.world.z - cameraZ;
    point.screen.scale = ROAD.cameraDepth / Math.max(1, point.camera.z);
    point.screen.x = Math.round(width / 2 + point.screen.scale * point.camera.x * width / 2);
    point.screen.y = Math.round(height / 2 - point.screen.scale * point.camera.y * height / 2);
    point.screen.w = Math.round(point.screen.scale * ROAD.roadWidth * width / 2);
  }
}
export function increase(start, inc, max) {
  let result = start + inc;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}
export function percentRemaining(n, total) { return (n % total) / total; }
export function interpolate(a, b, p) { return a + (b - a) * p; }
export function exponentialFog(distance, density) {
  return 1 / Math.pow(Math.E, distance * distance * density);
}
