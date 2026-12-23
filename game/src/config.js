// Tidepool Turbo GP: every name, colour and tuning number the game shares.
export const VIEW = { width: 1280, height: 720 };
export const ROAD = {
  segmentLength: 200, rumbleLength: 3, roadWidth: 2150, lanes: 3,
  cameraHeight: 1120, cameraDepth: 0.84, drawDistance: 150, fogDensity: 5,
  maxSpeed: 12400, accel: 3300, braking: -9800, decel: -1500,
  offRoadDecel: -8200, offRoadLimit: 3600, centrifugal: 0.155,
};
export const RACERS = [
  { name: 'YOU', driver: 'Pippa', body: '#ff4757', accent: '#ffd32a', helmet: '#ffffff', skill: 1 },
  { name: 'MOKO', driver: 'Moko', body: '#1e90ff', accent: '#aee9ff', helmet: '#ff9f43', skill: 0.985 },
  { name: 'ZELDA', driver: 'Zelda', body: '#2ed573', accent: '#eaffb0', helmet: '#ff6b81', skill: 0.972 },
  { name: 'BRUNO', driver: 'Bruno', body: '#ffa502', accent: '#5b2d0e', helmet: '#2f3542', skill: 0.958 },
  { name: 'NIXIE', driver: 'Nixie', body: '#a55eea', accent: '#7bedff', helmet: '#f1f2f6', skill: 0.945 },
  { name: 'CORAL', driver: 'Coral', body: '#ff6b81', accent: '#fff3b0', helmet: '#1e90ff', skill: 0.932 },
  { name: 'TEO', driver: 'Teo', body: '#00c2a8', accent: '#ffeaa7', helmet: '#d63031', skill: 0.918 },
  { name: 'WREN', driver: 'Wren', body: '#eccc68', accent: '#3742fa', helmet: '#20bf6b', skill: 0.902 },
];
export const ITEMS = {
  bubble: { name: 'TURBO BUBBLE', icon: '◉', colour: '#38d6ff', blurb: 'A fizzy surge of speed' },
  shield: { name: 'PEARL SHIELD', icon: '⬢', colour: '#ffe9a8', blurb: 'Blocks one spin' },
  kelp: { name: 'KELP SNARE', icon: '♣', colour: '#3ddc84', blurb: 'Drop it behind you' },
  star: { name: 'SEEKER STAR', icon: '★', colour: '#ffd32a', blurb: 'Hunts the kart ahead' },
  surge: { name: 'TIDE SURGE', icon: '≈', colour: '#4aa8ff', blurb: 'A wave slows everyone ahead' },
};
export const TRACKS = [
  {
    id: 'reef', name: 'SUNSET REEF CIRCUIT', tag: 'Palm bends, coral gates and a lighthouse straight',
    sky: ['#2b1055', '#7597de', '#ffb36b', '#ffe3a3'], sun: '#fff3b0', sea: '#1b7f9e',
    hillFar: '#5b4b8a', hillNear: '#2e6f6a', groundA: '#2da36b', groundB: '#2a9a64',
    sandA: '#f2d184', sandB: '#ecc97c', roadA: '#4a4e69', roadB: '#464a63',
    rumbleA: '#ff5964', rumbleB: '#fff6e5', lane: '#ffe9a8', fog: '#ffb36b', night: false,
  },
  {
    id: 'mangrove', name: 'MOONLIT MANGROVE', tag: 'Fireflies, boardwalks and tighter hairpins',
    sky: ['#050914', '#12294d', '#1d5c63', '#7fd8c9'], sun: '#eaf6ff', sea: '#0d3b57',
    hillFar: '#16283f', hillNear: '#123f36', groundA: '#14532d', groundB: '#0f4426',
    sandA: '#8a7a52', sandB: '#7c6c47', roadA: '#333a4d', roadB: '#2c3345',
    rumbleA: '#38d6ff', rumbleB: '#eaf6ff', lane: '#b8fff1', fog: '#1d5c63', night: true,
  },
];
export const DIFFICULTIES = [
  { name: 'CRUISE', ai: 0.90, rubber: 0.05 },
  { name: 'GRAND PRIX', ai: 0.985, rubber: 0.09 },
  { name: 'TEMPEST', ai: 1.045, rubber: 0.12 },
];
export const TOTAL_LAPS = 3;
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
export function ordinal(n) { return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`; }
