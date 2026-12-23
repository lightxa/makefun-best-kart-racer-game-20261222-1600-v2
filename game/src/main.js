// Tidepool Turbo GP entry point: wires input, audio, race simulation and
// rendering together, and stages deterministic scenes for screenshots.
import { VIEW, TRACKS, DIFFICULTIES, RACERS, ROAD } from './config.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { buildSpriteSet } from './sprites.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { drawTitle, drawResults, drawPaused, BUTTONS, hitButton } from './screens.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const audio = new GameAudio();
const renderer = new Renderer(ctx);
const state = {
  screen: 'title', trackIndex: 0, difficultyIndex: 1, paused: false, muted: false, time: 0,
};
let sprites = buildSpriteSet(RACERS, false);
let race = newRace(11);
const input = new Input(canvas, () => audio.unlock());

function newRace(seed) {
  const def = TRACKS[state.trackIndex];
  sprites = buildSpriteSet(RACERS, def.night);
  return new Race(def, DIFFICULTIES[state.difficultyIndex], audio, seed);
}
function startRace() {
  audio.unlock();
  race = newRace((Math.random() * 100000) | 0);
  state.screen = 'race';
  state.paused = false;
}
function toTitle() {
  state.screen = 'title';
  state.paused = false;
  race = newRace(11);
  stageBackdrop();
}
// A lively backdrop behind the title: mid race, rivals in view, boxes ahead.
function stageBackdrop() {
  race.hidePlayer = state.screen === 'title';
  race.phase = 'racing';
  race.lap = 2; race.time = 74.6; race.bestLap = 38.2; race.pearls = 9;
  race.player.z = ROAD.segmentLength * 184;
  race.player.total = race.track.length + race.player.z;
  race.player.speed = ROAD.maxSpeed * 0.82;
  race.player.item = 'star';
  race.rivals.forEach((rival, i) => {
    const ahead = [2700, 4900, 7800, -3600, 11800, -8200, 16400][i];
    rival.total = race.player.total + ahead;
    rival.z = ((race.player.z + ahead) % race.track.length + race.track.length) % race.track.length;
    rival.offset = [-0.42, 0.34, -0.1, 0.55, 0.08, -0.6, -0.3][i];
    rival.speed = ROAD.maxSpeed * 0.8;
    rival.lap = 2;
  });
  race.placeCars();
  race.updateStandings();
}
stageBackdrop();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

function stageShot(name) {
  if (name === 'title') { state.screen = 'title'; return; }
  if (name === 'night') {
    state.trackIndex = 1;
    race = newRace(23);
    state.screen = 'race';
    stageBackdrop();
    race.player.boost = 1.2;
    race.say('MOONLIT MANGROVE', 3);
    return;
  }
  state.screen = 'race';
  if (name === 'grid') {
    race = newRace(5);
    race.countdown = 2.4; race.countBeeped = 3;
    return;
  }
  stageBackdrop();
  if (name === 'race') {
    race.player.boost = 0.9;
    race.say('LAP 2 OF 3', 3);
  } else if (name === 'drift') {
    race.player.driftDir = 1; race.player.driftCharge = 1.8; race.player.driftTier = 2;
    race.player.steerVisual = 1.4; race.player.item = 'bubble';
    race.player.shield = 5;
    for (let i = 0; i < 60; i++) {
      race.particles.push({
        x: race.player.x - 0.3 + Math.random() * 0.55, z: race.player.z + 250 + i * 55,
        vx: -1.2, vz: 4000, life: 0.9, size: 9 + Math.random() * 11,
        colour: i % 3 ? '#ffb03a' : '#38d6ff',
      });
    }
    race.message = ''; race.messageTime = 0;
  } else if (name === 'finish') {
    race.lap = 3; race.time = 118.4; race.bestLap = 37.6; race.pearls = 17;
    race.player.speed = ROAD.maxSpeed * 0.34; race.player.boost = 0;
    race.player.total = race.track.length * 3 + 4000;
    race.player.finishedAt = 118.4;
    race.rivals.forEach((rival, i) => {
      rival.total = race.player.total - (i + 1) * 15000;
      rival.z = ((race.player.z - (i + 1) * 15000) % race.track.length + race.track.length) % race.track.length;
      rival.finishedAt = i < 2 ? 121.2 + i * 2.7 : 0;
      rival.lap = i < 2 ? 3 : 3;
    });
    race.phase = 'finished';
    race.updateStandings();
    for (let i = 0; i < 80; i++) {
      race.particles.push({
        x: (Math.random() - 0.5) * 2.6, z: race.player.z + Math.random() * 7000,
        vx: 0, vz: -500, life: 2, size: 7 + Math.random() * 8, confetti: true,
        colour: ['#ff4757', '#ffd32a', '#2ed573', '#38d6ff', '#ff9ff3'][i % 5],
      });
    }
  }
}

function handleKeys() {
  const click = input.takeClick();
  if (input.wasPressed('KeyM')) {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  }
  if (state.screen === 'title') {
    if (input.wasPressed('Digit1')) { state.trackIndex = 0; race = newRace(11); stageBackdrop(); }
    if (input.wasPressed('Digit2')) { state.trackIndex = 1; race = newRace(11); stageBackdrop(); }
    if (input.wasPressed('Digit3')) state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
    if (hitButton(click, BUTTONS.track0)) { state.trackIndex = 0; race = newRace(11); stageBackdrop(); }
    if (hitButton(click, BUTTONS.track1)) { state.trackIndex = 1; race = newRace(11); stageBackdrop(); }
    if (input.wasPressed('Enter') || input.wasPressed('Space') || hitButton(click, BUTTONS.start)) startRace();
  } else if (state.screen === 'race') {
    if (input.wasPressed('KeyP') || (input.wasPressed('Escape') && race.phase !== 'finished')) {
      state.paused = !state.paused;
    }
    if (input.wasPressed('KeyR')) startRace();
    if (input.wasPressed('KeyQ')) toTitle();
    if (race.phase === 'finished') {
      if (input.wasPressed('Enter') || hitButton(click, BUTTONS.again)) startRace();
      if (input.wasPressed('Escape') || hitButton(click, BUTTONS.menu)) toTitle();
    }
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  handleKeys();
  if (!shot) {
    if (state.screen === 'race' && !state.paused) race.update(dt, input);
    else if (state.screen === 'title') {
      // The backdrop keeps rolling gently behind the title.
      race.player.z = (race.player.z + dt * race.player.speed * 0.55) % race.track.length;
      race.rivals.forEach((rival) => {
        rival.z = (rival.z + dt * rival.speed * 0.55) % race.track.length;
      });
      race.placeCars();
    }
  }
  renderer.renderRace(race, sprites, shot ? 0.016 : dt);
  if (state.screen === 'title') drawTitle(ctx, state, sprites, state.time);
  else {
    renderer.drawHUD(race, state.muted);
    if (race.phase === 'finished') drawResults(ctx, race, state.time);
    if (state.paused) drawPaused(ctx);
  }
  audio.update(dt, race.player.speed / ROAD.maxSpeed,
    race.player.driftDir !== 0, state.screen === 'race' && race.phase === 'racing' && !state.paused);
  input.endFrame();
  if (shot && !window.__shotReady) {
    window.__shotReady = true;
    document.title = 'shot-ready';
  }
}
requestAnimationFrame(frame);
