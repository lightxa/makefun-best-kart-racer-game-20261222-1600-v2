// Title, track choice and results screens, drawn over a live race backdrop
// so the very first frame already shows karts, items and the circuit.
import { VIEW, TRACKS, DIFFICULTIES, formatTime, ordinal } from './config.js';
import { panel, text, roundRect } from './render.js';

const W = VIEW.width, H = VIEW.height;
export const BUTTONS = {
  start: { x: W / 2 - 190, y: 574, w: 380, h: 64 },
  track0: { x: 150, y: 372, w: 440, h: 128 },
  track1: { x: 690, y: 372, w: 440, h: 128 },
  again: { x: W / 2 - 300, y: 592, w: 280, h: 68 },
  menu: { x: W / 2 + 20, y: 592, w: 280, h: 68 },
};
function button(ctx, rect, label, colour, sub = '') {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 20);
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  g.addColorStop(0, colour); g.addColorStop(1, '#c92a3d');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (sub ? 2 : 15), 40, '#ffffff', 'center');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h - 14, 19, '#ffe9a8', 'center', 700);
}
export function drawTitle(ctx, state, sprites, time) {
  ctx.fillStyle = 'rgba(8,12,34,.34)'; ctx.fillRect(0, 0, W, H);
  // Logo with a wave underline.
  ctx.save();
  ctx.translate(W / 2, 118); ctx.rotate(-0.018);
  text(ctx, 'TIDEPOOL', 0, 0, 104, '#ffffff', 'center');
  text(ctx, 'TURBO GP', 0, 92, 104, '#ffd32a', 'center');
  ctx.restore();
  ctx.strokeStyle = '#38d6ff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = W / 2 - 330; x <= W / 2 + 330; x += 14) {
    const y = 238 + Math.sin((x + time * 160) / 46) * 8;
    if (x === W / 2 - 330) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  text(ctx, '8 karts · 3 laps · drift boosts · seeker stars · one beach shortcut', W / 2, 274, 27, '#eaf6ff', 'center', 700);
  // Kart lineup bouncing under the logo.
  for (let i = 0; i < 8; i++) {
    const kart = sprites.karts[i][1];
    const kx = 150 + i * 140, ky = 398 + Math.sin(time * 5 + i * 1.3) * 5;
    ctx.fillStyle = 'rgba(6,10,24,.35)';
    ctx.beginPath(); ctx.ellipse(kx, ky + 4, 58, 11, 0, 0, 7); ctx.fill();
    ctx.drawImage(kart, kx - 66, ky - 100, 132, 99);
  }
  // Track cards.
  TRACKS.forEach((track, i) => {
    const rect = i === 0 ? BUTTONS.track0 : BUTTONS.track1;
    const chosen = state.trackIndex === i;
    roundRect(ctx, rect.x, rect.y + 62, rect.w, rect.h, 20);
    ctx.fillStyle = chosen ? 'rgba(20,60,110,.88)' : 'rgba(10,16,34,.72)'; ctx.fill();
    ctx.strokeStyle = chosen ? '#ffd32a' : 'rgba(255,255,255,.4)';
    ctx.lineWidth = chosen ? 5 : 2.5; ctx.stroke();
    const grad = ctx.createLinearGradient(rect.x, rect.y + 62, rect.x + rect.w, rect.y + 62);
    grad.addColorStop(0, track.sky[1]); grad.addColorStop(1, track.sky[2]);
    roundRect(ctx, rect.x + 16, rect.y + 78, rect.w - 32, 40, 12); ctx.fillStyle = grad; ctx.fill();
    text(ctx, `${i + 1}. ${track.name}`, rect.x + rect.w / 2, rect.y + 148, 29, chosen ? '#ffd32a' : '#ffffff', 'center');
    text(ctx, track.tag, rect.x + rect.w / 2, rect.y + 180, 20, '#bfe9ff', 'center', 700);
  });
  button(ctx, BUTTONS.start, 'START RACE', '#ff5964', `ENTER · rivals ${DIFFICULTIES[state.difficultyIndex].name} (3)`);
  panel(ctx, 96, 648, W - 192, 56, 0.55);
  text(ctx, 'W / ↑ accelerate    A D steer    SHIFT drift for boost    E use item    S brake    mouse steers too',
    W / 2, 686, 24, '#ffffff', 'center', 800);
}
export function drawResults(ctx, race, time) {
  ctx.fillStyle = 'rgba(8,12,34,.46)'; ctx.fillRect(0, 0, W, H);
  const pos = race.position;
  const headline = pos === 1 ? 'YOU WIN THE TIDE CUP!' : pos <= 3 ? 'PODIUM FINISH!' : `${ordinal(pos)} PLACE`;
  text(ctx, '🏁 FINISH 🏁', W / 2, 104, 54, '#7bedff', 'center');
  const bounce = 1 + Math.sin(time * 4) * 0.02;
  ctx.save(); ctx.translate(W / 2, 182); ctx.scale(bounce, bounce);
  text(ctx, headline, 0, 0, 76, pos === 1 ? '#ffd32a' : '#ffffff', 'center');
  ctx.restore();
  text(ctx, `Time ${formatTime(race.player.finishedAt)}   ·   Best lap ${formatTime(race.bestLap)}   ·   Pearls ${race.pearls}`,
    W / 2, 232, 29, '#eaf6ff', 'center', 800);
  panel(ctx, W / 2 - 330, 258, 660, 316, 0.78);
  race.standings().forEach((row, i) => {
    const y = 302 + i * 35;
    if (row.isPlayer) {
      roundRect(ctx, W / 2 - 312, y - 27, 624, 34, 10);
      ctx.fillStyle = 'rgba(255,211,42,.28)'; ctx.fill();
    }
    text(ctx, `${i + 1}`, W / 2 - 282, y, 27, i === 0 ? '#ffd32a' : '#ffffff', 'center');
    ctx.beginPath(); ctx.arc(W / 2 - 238, y - 9, 11, 0, 7); ctx.fillStyle = row.colour; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, row.name, W / 2 - 214, y, 27, row.isPlayer ? '#ffd32a' : '#ffffff');
    const detail = row.finishedAt ? formatTime(row.finishedAt) : `lap ${row.lap}/3`;
    text(ctx, detail, W / 2 + 282, y, 25, '#bfe9ff', 'right');
  });
  button(ctx, BUTTONS.again, 'RACE AGAIN', '#ff5964', 'ENTER');
  button(ctx, BUTTONS.menu, 'CHANGE TRACK', '#1e90ff', 'ESC');
}
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,34,.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 220, 600, 280, 0.85);
  text(ctx, 'PAUSED', W / 2, 320, 72, '#ffffff', 'center');
  text(ctx, 'P or ESC to keep racing', W / 2, 386, 29, '#bfe9ff', 'center', 700);
  text(ctx, 'R restart · M mute · Q back to title', W / 2, 434, 25, '#ffffff', 'center', 700);
}
export function hitButton(click, rect) {
  if (!click) return false;
  const px = click.x * W, py = click.y * H;
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}
