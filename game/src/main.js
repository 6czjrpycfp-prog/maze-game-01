// Emberwick Labyrinth — boot, fixed-step loop, screen flow, persistence.
import { newRun, startStage, updateRun } from './world.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import { ensureAudio, startBed, toggleMute, isMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const run = newRun();
try { run.best = Number(localStorage.getItem('emberwick-best') || 0) || 0; } catch { run.best = 0; }
startStage(run, 0);
run.screen = 'menu'; run.stageBanner = 0; run.world.messageTimer = 0;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const staged = shot ? stageShot(run, shot) : false;

function startRun() {
  const best = run.best;
  Object.assign(run, newRun());
  run.best = best;
  startStage(run, 0);
}
function confirm() {
  ensureAudio(); startBed();
  if (run.screen === 'menu' || run.screen === 'result') startRun();
}
const input = makeInput(canvas, {
  onAction() { ensureAudio(); startBed(); },
  onTap() { if (run.screen === 'menu' || run.screen === 'result') confirm(); },
  onConfirm: confirm,
  onPause() {
    if (run.screen === 'play') run.screen = 'pause';
    else if (run.screen === 'pause') run.screen = 'play';
  },
  onMute() { ensureAudio(); toggleMute(); },
  onRestart() { if (run.screen !== 'menu') startRun(); },
});

let last = performance.now(), acc = 0, time = 0, stepSound = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now; time += dt;
  if (!staged) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (run.screen === 'clear') {
        run.clearTimer -= STEP;
        if (run.clearTimer <= 0) startStage(run, run.stageIdx + 1);
      } else if (run.screen === 'play') {
        const wasResult = run.screen;
        updateRun(run, input, STEP);
        for (const ev of run.world.events) {
          if (sfx[ev.type]) sfx[ev.type]();
          if (ev.type === 'clear') sfx.clear();
        }
        if (run.screen === 'result' && wasResult !== 'result') {
          if (run.won) sfx.win(); else sfx.lose();
          try { localStorage.setItem('emberwick-best', String(run.best)); } catch { /* private mode */ }
        }
        if (run.world.player.moving) {
          stepSound -= STEP;
          if (stepSound <= 0) { sfx.step(); stepSound = 0.34; }
        }
      }
    }
  }
  draw(ctx, run, staged ? 2.35 : time, isMuted());
}
requestAnimationFrame(frame);
