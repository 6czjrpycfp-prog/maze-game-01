// Emberwick Labyrinth — stage ladder and tuning. One verb done deep:
// the lantern flare (stuns pursuers, burns oil, pushes back the dark).
export const W = 1280, H = 720;
export const HUD_H = 66;
export const STAGES = [
  { name: 'Hedge Gate',    sub: 'the garden forgets its paths', cols: 23, rows: 13, wardens: 1, specters: 0, keys: 1, time: 150, seed: 1201,
    pal: { wall:'#2e6b3e', wallTop:'#4c9a5c', wallDark:'#1c4527', floor:'#20301f', floorAlt:'#263a24', accent:'#ffd166', sky:'#0b1a10' } },
  { name: 'Stone Hollow',  sub: 'wardens learn your scent',      cols: 25, rows: 15, wardens: 1, specters: 1, keys: 1, time: 165, seed: 2407,
    pal: { wall:'#4a5a75', wallTop:'#7286a8', wallDark:'#2c3850', floor:'#1d2534', floorAlt:'#232e42', accent:'#8fd3ff', sky:'#0a1120' } },
  { name: 'Autumn Thicket',sub: 'the hedge shifts behind you',   cols: 27, rows: 15, wardens: 2, specters: 1, keys: 2, time: 180, seed: 3611,
    pal: { wall:'#8a4b24', wallTop:'#c4763a', wallDark:'#5a2e14', floor:'#33200f', floorAlt:'#3e2814', accent:'#ffb347', sky:'#1a0f06' } },
  { name: 'Violet Deep',   sub: 'specters wait where you will be',cols: 29, rows: 17, wardens: 2, specters: 2, keys: 2, time: 195, seed: 4813,
    pal: { wall:'#5b3a8a', wallTop:'#8a63c9', wallDark:'#38225c', floor:'#211633', floorAlt:'#291c40', accent:'#e0aaff', sky:'#120a24' } },
  { name: 'Ember Heart',   sub: 'carry the last light out',      cols: 31, rows: 17, wardens: 3, specters: 2, keys: 2, time: 210, seed: 6029,
    pal: { wall:'#7a2e2e', wallTop:'#b04a3a', wallDark:'#4c1a1a', floor:'#2b1512', floorAlt:'#361b16', accent:'#ffd166', sky:'#1c0806' } },
];
export const TUNING = {
  playerSpeed: 4.6,        // tiles per second
  wardenSpeed: 3.05, specterSpeed: 3.45, patrolSpeed: 1.9, searchSpeed: 2.6,
  sightTiles: 6.5, loseSightTiles: 9,
  flareRadius: 3.4, flareStun: 2.6, flareCooldown: 0.9, maxOil: 4, startOil: 3,
  catchTiles: 0.55, invulnTime: 2.0,
  shiftEvery: 14,          // seconds between hedge shifts
};
