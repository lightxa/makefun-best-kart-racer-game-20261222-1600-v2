// Every picture in the game is drawn here, once, onto offscreen canvases:
// karts with drivers, palms, coral, banners, a lighthouse and the item box.
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function drawKartSprite(racer, variant = 0) {
  const c = makeCanvas(280, 210), x = c.getContext('2d');
  const lean = variant * 7;
  x.translate(140, 108); x.rotate(variant * 0.045);
  // Rear wing on twin struts.
  x.fillStyle = shade(racer.body, -45);
  x.fillRect(-78 + lean, -58, 12, 40); x.fillRect(66 + lean, -58, 12, 40);
  roundRect(x, -102 + lean, -80, 204, 27, 12); x.fillStyle = racer.body; x.fill();
  roundRect(x, -102 + lean, -80, 204, 11, 6); x.fillStyle = racer.accent; x.fill();
  x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '900 17px system-ui'; x.textAlign = 'center';
  x.fillText(racer.name, lean, -59);
  // Fat rear tyres with tread and bright hubs.
  for (const side of [-1, 1]) {
    roundRect(x, side * 92 - 30, 18, 60, 74, 18); x.fillStyle = '#15181f'; x.fill();
    x.fillStyle = '#262b36';
    for (let i = 0; i < 4; i++) x.fillRect(side * 92 - 26, 30 + i * 16, 52, 6);
    x.beginPath(); x.arc(side * 92, 58, 17, 0, 7); x.fillStyle = racer.accent; x.fill();
    x.beginPath(); x.arc(side * 92, 58, 7, 0, 7); x.fillStyle = '#20242e'; x.fill();
  }
  // Body shell, seat and side pods.
  const bodyGrad = x.createLinearGradient(0, -40, 0, 84);
  bodyGrad.addColorStop(0, shade(racer.body, 42)); bodyGrad.addColorStop(0.55, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, -52));
  roundRect(x, -92, -18, 184, 96, 34); x.fillStyle = bodyGrad; x.fill();
  roundRect(x, -92, 52, 184, 26, 12); x.fillStyle = shade(racer.body, -38); x.fill();
  roundRect(x, -52, -36, 104, 64, 24); x.fillStyle = '#232733'; x.fill();
  x.fillStyle = racer.accent;
  x.beginPath(); x.moveTo(-92, 40); x.lineTo(-34, 16); x.lineTo(-26, 40); x.lineTo(-82, 60); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(92, 40); x.lineTo(34, 16); x.lineTo(26, 40); x.lineTo(82, 60); x.closePath(); x.fill();
  // Twin exhausts.
  for (const side of [-1, 1]) {
    roundRect(x, side * 34 - 13, 58, 26, 24, 8); x.fillStyle = '#39404f'; x.fill();
    x.beginPath(); x.ellipse(side * 34, 74, 9, 6, 0, 0, 7); x.fillStyle = '#0b0d12'; x.fill();
  }
  // Driver: suit, arms on the wheel, glossy helmet with a stripe.
  roundRect(x, -33, -54, 66, 62, 24); x.fillStyle = shade(racer.accent, -8); x.fill();
  x.fillStyle = racer.body; x.fillRect(-7, -54, 14, 62);
  x.strokeStyle = shade(racer.accent, -30); x.lineWidth = 14; x.lineCap = 'round';
  x.beginPath(); x.moveTo(-28, -32); x.lineTo(-48, 0); x.stroke();
  x.beginPath(); x.moveTo(28, -32); x.lineTo(48, 0); x.stroke();
  x.beginPath(); x.arc(0, -72, 32, 0, 7);
  const helm = x.createRadialGradient(-11, -86, 5, 0, -72, 37);
  helm.addColorStop(0, '#ffffff'); helm.addColorStop(0.35, racer.helmet); helm.addColorStop(1, shade(racer.helmet.startsWith('#') ? racer.helmet : '#888888', -46));
  x.fillStyle = helm; x.fill();
  x.save(); x.beginPath(); x.arc(0, -72, 32, 0, 7); x.clip();
  x.fillStyle = racer.body; x.fillRect(-8, -106, 16, 70);
  x.fillStyle = 'rgba(20,28,44,.88)'; roundRect(x, -27, -78, 54, 15, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(-22, -76, 19, 4);
  x.restore();
  return c;
}

function drawPalm(night) {
  const c = makeCanvas(220, 320), x = c.getContext('2d');
  x.strokeStyle = night ? '#4a3520' : '#8a5a33'; x.lineWidth = 17; x.lineCap = 'round';
  x.beginPath(); x.moveTo(96, 318); x.quadraticCurveTo(112, 210, 138, 108); x.stroke();
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 5;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(98 + i * 6, 292 - i * 32); x.lineTo(118 + i * 5, 286 - i * 32); x.stroke(); }
  const leaf = night ? '#14532d' : '#1d9e63', leaf2 = night ? '#1d6b3c' : '#35c47c';
  for (let i = 0; i < 8; i++) {
    const a = -2.85 + i * 0.42;
    x.strokeStyle = i % 2 ? leaf : leaf2; x.lineWidth = 13;
    x.beginPath(); x.moveTo(140, 104);
    x.quadraticCurveTo(140 + Math.cos(a) * 62, 104 + Math.sin(a) * 52 - 26, 140 + Math.cos(a) * 104, 104 + Math.sin(a) * 78 + 30);
    x.stroke();
  }
  x.fillStyle = '#6b4423';
  x.beginPath(); x.arc(126, 116, 11, 0, 7); x.arc(150, 118, 10, 0, 7); x.fill();
  return c;
}
function drawCoral() {
  const c = makeCanvas(190, 190), x = c.getContext('2d');
  const branch = (bx, by, len, ang, w, col) => {
    if (len < 16) { x.beginPath(); x.arc(bx, by, w * 0.85, 0, 7); x.fillStyle = '#ffd6e8'; x.fill(); return; }
    const nx = bx + Math.cos(ang) * len, ny = by + Math.sin(ang) * len;
    x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, by); x.lineTo(nx, ny); x.stroke();
    branch(nx, ny, len * 0.72, ang - 0.42, w * 0.72, col);
    branch(nx, ny, len * 0.68, ang + 0.38, w * 0.72, col);
  };
  branch(95, 188, 58, -Math.PI / 2, 17, '#ff6b9d');
  branch(52, 188, 42, -Math.PI / 2 - 0.25, 13, '#ff9f43');
  branch(140, 188, 40, -Math.PI / 2 + 0.28, 13, '#a55eea');
  return c;
}
function drawRock(night) {
  const c = makeCanvas(200, 140), x = c.getContext('2d');
  x.fillStyle = night ? '#334155' : '#7d8590';
  x.beginPath(); x.moveTo(8, 138); x.lineTo(42, 62); x.lineTo(92, 26); x.lineTo(150, 48); x.lineTo(194, 138); x.closePath(); x.fill();
  x.fillStyle = night ? '#475569' : '#9aa3ad';
  x.beginPath(); x.moveTo(42, 62); x.lineTo(92, 26); x.lineTo(112, 92); x.lineTo(66, 138); x.lineTo(8, 138); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,.35)';
  x.beginPath(); x.moveTo(92, 26); x.lineTo(112, 92); x.lineTo(96, 60); x.closePath(); x.fill();
  return c;
}
function drawBanner() {
  const c = makeCanvas(150, 300), x = c.getContext('2d');
  x.fillStyle = '#3b3f4a'; x.fillRect(68, 30, 13, 270);
  x.beginPath(); x.arc(74, 24, 15, 0, 7); x.fillStyle = '#ffd32a'; x.fill();
  const cols = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff'];
  for (let i = 0; i < 4; i++) {
    x.fillStyle = cols[i];
    x.beginPath(); x.moveTo(81, 44 + i * 34); x.lineTo(146, 58 + i * 34); x.lineTo(81, 76 + i * 34); x.closePath(); x.fill();
  }
  return c;
}
function drawSign(text, colour) {
  const c = makeCanvas(230, 210), x = c.getContext('2d');
  x.fillStyle = '#4a3520'; x.fillRect(104, 118, 20, 92);
  roundRect(x, 8, 14, 214, 112, 22); x.fillStyle = colour; x.fill();
  roundRect(x, 20, 26, 190, 88, 16); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#ffffff'; x.font = '900 40px system-ui'; x.textAlign = 'center';
  const words = text.split(' ');
  words.forEach((w, i) => x.fillText(w, 115, 72 + i * 42 - (words.length - 1) * 20));
  return c;
}
function drawGrandstand(night) {
  const c = makeCanvas(420, 250), x = c.getContext('2d');
  x.fillStyle = night ? '#1e293b' : '#5b4b8a'; x.fillRect(10, 92, 400, 158);
  const crowd = ['#ff4757', '#ffd32a', '#2ed573', '#1e90ff', '#ff9ff3', '#f1f2f6'];
  for (let row = 0; row < 6; row++) for (let i = 0; i < 34; i++) {
    x.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
    x.beginPath(); x.arc(28 + i * 11.4, 116 + row * 21, 5.2, 0, 7); x.fill();
  }
  x.fillStyle = night ? '#0f172a' : '#ff5964';
  x.beginPath(); x.moveTo(-4, 96); x.lineTo(210, 26); x.lineTo(424, 96); x.closePath(); x.fill();
  x.fillStyle = '#ffffff'; x.font = '900 34px system-ui'; x.textAlign = 'center';
  x.fillText('TIDEPOOL GP', 210, 82);
  return c;
}
function drawLighthouse(night) {
  const c = makeCanvas(190, 430), x = c.getContext('2d');
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#f1f2f6' : '#ff4757';
    const w = 92 - i * 7, y = 428 - (i + 1) * 56;
    x.beginPath(); x.moveTo(95 - w / 2, y + 56); x.lineTo(95 - (w - 7) / 2, y); x.lineTo(95 + (w - 7) / 2, y); x.lineTo(95 + w / 2, y + 56); x.closePath(); x.fill();
  }
  x.fillStyle = '#232733'; x.fillRect(62, 58, 66, 36);
  x.beginPath(); x.arc(95, 76, 17, 0, 7); x.fillStyle = night ? '#fff7ae' : '#ffe9a8'; x.fill();
  x.fillStyle = '#232733';
  x.beginPath(); x.moveTo(52, 60); x.lineTo(95, 18); x.lineTo(138, 60); x.closePath(); x.fill();
  if (night) {
    const g = x.createRadialGradient(95, 76, 4, 95, 76, 92);
    g.addColorStop(0, 'rgba(255,247,174,.75)'); g.addColorStop(1, 'rgba(255,247,174,0)');
    x.fillStyle = g; x.beginPath(); x.arc(95, 76, 92, 0, 7); x.fill();
  }
  return c;
}
function drawLantern() {
  const c = makeCanvas(150, 300), x = c.getContext('2d');
  x.fillStyle = '#22303c'; x.fillRect(68, 60, 12, 240);
  x.strokeStyle = '#22303c'; x.lineWidth = 9;
  x.beginPath(); x.moveTo(74, 66); x.quadraticCurveTo(112, 44, 118, 82); x.stroke();
  const g = x.createRadialGradient(118, 108, 4, 118, 108, 58);
  g.addColorStop(0, 'rgba(190,255,230,.9)'); g.addColorStop(1, 'rgba(190,255,230,0)');
  x.fillStyle = g; x.beginPath(); x.arc(118, 108, 58, 0, 7); x.fill();
  roundRect(x, 98, 84, 40, 50, 14); x.fillStyle = '#b8fff1'; x.fill();
  x.fillStyle = '#7fd8c9'; x.fillRect(98, 104, 40, 7);
  return c;
}
function drawMangrove() {
  const c = makeCanvas(240, 320), x = c.getContext('2d');
  x.strokeStyle = '#2d1f14'; x.lineWidth = 13; x.lineCap = 'round';
  for (const dx of [-56, -26, 0, 30, 58]) {
    x.beginPath(); x.moveTo(120, 210); x.quadraticCurveTo(120 + dx * 0.6, 262, 120 + dx, 318); x.stroke();
  }
  x.lineWidth = 20; x.beginPath(); x.moveTo(120, 318); x.lineTo(118, 150); x.stroke();
  for (const [cx, cy, r, col] of [[70, 108, 62, '#0f4426'], [150, 84, 70, '#14532d'], [112, 132, 66, '#1d6b3c'], [186, 130, 48, '#0f4426']]) {
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = col; x.fill();
  }
  x.fillStyle = '#d9ffb0';
  for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(40 + (i * 53) % 170, 50 + (i * 37) % 130, 2.6, 0, 7); x.fill(); }
  return c;
}
export function drawItemBox() {
  const c = makeCanvas(120, 120), x = c.getContext('2d');
  const g = x.createRadialGradient(60, 54, 6, 60, 60, 58);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(84,214,255,.88)');
  g.addColorStop(1, 'rgba(30,110,255,.92)');
  roundRect(x, 14, 14, 92, 92, 24); x.fillStyle = g; x.fill();
  roundRect(x, 14, 14, 92, 92, 24); x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#ffffff'; x.font = '900 62px system-ui'; x.textAlign = 'center';
  x.shadowColor = 'rgba(0,60,140,.7)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
  x.fillText('?', 60, 84);
  x.shadowBlur = 0; x.shadowOffsetY = 0;
  x.fillStyle = '#ffd32a';
  for (const [sx, sy] of [[18, 22], [102, 30], [94, 100], [24, 98]]) {
    x.beginPath(); x.moveTo(sx, sy - 9); x.lineTo(sx + 3, sy - 3); x.lineTo(sx + 9, sy); x.lineTo(sx + 3, sy + 3);
    x.lineTo(sx, sy + 9); x.lineTo(sx - 3, sy + 3); x.lineTo(sx - 9, sy); x.lineTo(sx - 3, sy - 3); x.closePath(); x.fill();
  }
  return c;
}
export function buildSpriteSet(racers, night) {
  return {
    karts: racers.map((r) => [drawKartSprite(r, -1), drawKartSprite(r, 0), drawKartSprite(r, 1)]),
    palm: drawPalm(night), coral: drawCoral(), rock: drawRock(night), banner: drawBanner(),
    shellsign: drawSign('TIDE POOL', '#ff5964'), sign: drawSign('MOON BAY', '#155e63'),
    grandstand: drawGrandstand(night), lighthouse: drawLighthouse(night),
    lantern: drawLantern(), mangrove: drawMangrove(), itemBox: drawItemBox(),
  };
}
export const SPRITE_SCALE = {
  palm: 0.00235, coral: 0.0018, rock: 0.002, banner: 0.002, shellsign: 0.0019, sign: 0.0019,
  grandstand: 0.0036, lighthouse: 0.0032, lantern: 0.0022, mangrove: 0.0028, itemBox: 0.00155,
};
