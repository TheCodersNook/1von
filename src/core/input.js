/* Keyboard, mouse and touch, folded into one frame-stable input state.
   Presses are true for exactly one frame; holds stay true while down. */

export const input = {
  forward: 0, right: 0,
  jump: false, jumpPressed: false,
  crouch: false, crouchPressed: false,
  sprint: false,
  fire: false, firePressed: false,
  aim: false,
  reloadPressed: false,
  grabPressed: false,
  grenadePressed: false,  weaponSlot: -1,
  scroll: 0,
  mouseX: 0, mouseY: 0,
  yawDelta: 0, pitchDelta: 0,
  pointerLocked: false,
  touch: false
};

const down = new Set();
let pendingJump = false, pendingCrouch = false, pendingFire = false, pendingReload = false;
let pendingGrab = false, pendingGrenade = false, pendingSlot = -1, pendingSpell = false;
let lockedElement = null;

export function initInput(canvas, opts) {
  const onLockChange = opts && opts.onLockChange;

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const code = e.code;
    down.add(code);
    if (code === 'Space') { pendingJump = true; e.preventDefault(); }
    if (code === 'KeyC') pendingCrouch = true;
    if (code === 'KeyR') pendingReload = true;
    if (code === 'KeyE') pendingGrab = true;
    if (code === 'KeyG') pendingGrenade = true;
    if (code === 'KeyQ') pendingSpell = true;
    if (code === 'Digit1') pendingSlot = 0;
    if (code === 'Digit2') pendingSlot = 1;
    if (code === 'Digit3') pendingSlot = 2;
    if (code === 'Digit4') pendingSlot = 3;
    if (code === 'Digit5') pendingSlot = 4;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); });

  addEventListener('mousemove', (e) => {
    if (!input.pointerLocked) return;
    input.yawDelta -= e.movementX;
    input.pitchDelta -= e.movementY;
  });

  addEventListener('mousedown', (e) => {
    if (!input.pointerLocked && !input.touch) return;
    if (e.button === 0) pendingFire = true;
  });
  addEventListener('wheel', (e) => {
    if (!input.pointerLocked) return;
    input.scroll += Math.sign(e.deltaY);
  }, { passive: true });

  document.addEventListener('pointerlockchange', () => {
    input.pointerLocked = document.pointerLockElement !== null;
    if (onLockChange) onLockChange(input.pointerLocked);
  });

  if (canvas) {
    canvas.addEventListener('click', () => {
      if (!input.touch && !input.pointerLocked) requestLock(canvas);
    });
  }

  initTouch(opts && opts.root);
  return input;
}

export function requestLock(canvas) {
  lockedElement = canvas;
  if (canvas && canvas.requestPointerLock) {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  }
}

export function releaseLock() {
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
}

export function pollInput() {
  input.forward = (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0) - (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0);
  input.right = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
  input.sprint = down.has('ShiftLeft') || down.has('ShiftRight') || touchState.sprint;
  input.crouch = down.has('KeyC') || down.has('ControlLeft') || touchState.crouch;
  input.jump = down.has('Space') || touchState.jump;
  input.aim = down.has('ShiftRight') ? true : touchState.aim || rightMouse;
  input.fire = input.firePressed || touchState.fire || leftMouse;

  input.jumpPressed = pendingJump;
  input.crouchPressed = pendingCrouch;
  input.firePressed = pendingFire;
  input.reloadPressed = pendingReload;
  input.grabPressed = pendingGrab;
  input.grenadePressed = pendingGrenade;
  input.spellPressed = pendingSpell;
  input.weaponSlot = pendingSlot;

  pendingJump = false; pendingCrouch = false; pendingFire = false;
  pendingReload = false; pendingGrab = false; pendingGrenade = false;
  pendingSlot = -1; pendingSpell = false;
  return input;
}

export function endFrameInput() {
  input.yawDelta = 0;
  input.pitchDelta = 0;
  input.scroll = 0;
  input.firePressed = false;
}

let leftMouse = false, rightMouse = false;
addEventListener('mousedown', (e) => {
  if (e.button === 0) leftMouse = true;
  if (e.button === 2) rightMouse = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) leftMouse = false;
  if (e.button === 2) rightMouse = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());

/* --------------------------------------------------------------------- touch */

const touchState = { forward: 0, right: 0, jump: false, crouch: false, fire: false, aim: false, sprint: false, dx: 0, dy: 0 };
let joyId = null, joyStart = null, lookId = null, lookLast = null;

function initTouch(root) {
  const joy = document.getElementById('joyPad');
  const thumb = document.getElementById('joyThumb');
  const look = document.getElementById('touchLookPad');
  if (!joy || !thumb || !look) return;

  const setThumb = (dx, dy) => {
    thumb.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  joy.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    joyId = t.identifier;
    const r = joy.getBoundingClientRect();
    joyStart = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    touchState.sprint = true;
  }, { passive: false });

  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId && joyStart) {
        const dx = Math.max(-46, Math.min(46, t.clientX - joyStart.x));
        const dy = Math.max(-46, Math.min(46, t.clientY - joyStart.y));
        touchState.right = dx / 46;
        touchState.forward = -dy / 46;
        setThumb(dx, dy);
      }
    }
  }, { passive: true });

  addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null; touchState.forward = 0; touchState.right = 0;
        touchState.sprint = false; setThumb(0, 0);
      }
      if (t.identifier === lookId) { lookId = null; lookLast = null; }
    }
  });

  look.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookId = t.identifier;
    lookLast = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookId && lookLast) {
        touchState.dx += (t.clientX - lookLast.x) * 1.8;
        touchState.dy += (t.clientY - lookLast.y) * 1.8;
        lookLast = { x: t.clientX, y: t.clientY };
      }
    }
  }, { passive: true });

  const bindHold = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); touchState[key] = true; }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); touchState[key] = false; }, { passive: false });
  };
  bindHold('touchFireBtn', 'fire');
  bindHold('mobileAimBtn', 'aim');
  bindHold('mobileJumpBtn', 'jump');
  bindHold('mobileCrouchBtn', 'crouch');

  const tap = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
  };
  tap('mobileGrenadeBtn', () => { pendingGrenade = true; });
  tap('mobileSpellBtn', () => { pendingSpell = true; });
  tap('joyPad', () => { pendingJump = false; });
}

export function queueAction(name) {
  if (name === 'fire') pendingFire = true;
  else if (name === 'jump') pendingJump = true;
  else if (name === 'crouch') pendingCrouch = true;
  else if (name === 'reload') pendingReload = true;
  else if (name === 'grab') pendingGrab = true;
  else if (name === 'grenade') pendingGrenade = true;
  else if (name === 'spell') pendingSpell = true;
}

export function takeLookDelta() {
  const d = { dx: input.yawDelta + touchState.dx, dy: input.pitchDelta + touchState.dy };
  touchState.dx = 0;
  touchState.dy = 0;
  return d;
}
