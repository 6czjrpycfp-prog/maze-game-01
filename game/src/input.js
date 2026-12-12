// Keyboard + pointer/touch. WASD/arrows move, Space/J/click = flare,
// drag on touch = steer toward finger, P pause, M mute, Enter start.
export function makeInput(canvas, hooks) {
  const input = { left: false, right: false, up: false, down: false, flare: false, touchDx: 0, touchDy: 0 };
  const keyMap = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    else if (e.code === 'Space' || e.code === 'KeyJ') { input.flare = true; hooks.onAction?.(); e.preventDefault(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause?.();
    else if (e.code === 'KeyM') hooks.onMute?.();
    else if (e.code === 'Enter') hooks.onConfirm?.();
    else if (e.code === 'KeyR') hooks.onRestart?.();
  });
  window.addEventListener('keyup', (e) => { if (keyMap[e.code]) input[keyMap[e.code]] = false; });
  let dragStart = null, dragMoved = false;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height };
  };
  canvas.addEventListener('pointerdown', (e) => { dragStart = pos(e); dragMoved = false; hooks.onAction?.(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    const p = pos(e), dx = p.x - dragStart.x, dy = p.y - dragStart.y;
    if (Math.hypot(dx, dy) > 24) {
      dragMoved = true;
      const len = Math.hypot(dx, dy);
      input.touchDx = dx / len; input.touchDy = dy / len;
    }
  });
  const endDrag = (e) => {
    if (dragStart && !dragMoved) { input.flare = true; hooks.onTap?.(); }
    dragStart = null; input.touchDx = 0; input.touchDy = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  return input;
}
