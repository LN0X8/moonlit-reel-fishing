/**
 * Unified keyboard and mouse input controller for Moonlit Reel.
 * Supports full play with mouse alone, keyboard alone, or both seamlessly.
 */

import { WORLD_W } from './world.js';

export function bindInput({ canvas, sim, audio, hud }) {
  const heldKeys = new Set();

  function unfreezeIfShot() {
    if (sim.world.frozenForShot) {
      sim.world.frozenForShot = false;
    }
  }

  function pointerToWorldX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return sim.world.aimTargetX;
    return ((clientX - rect.left) / rect.width) * WORLD_W;
  }

  canvas.addEventListener('pointermove', (e) => {
    if (sim.world.overlay || sim.world.paused) return;
    if (sim.world.phase === 'idle' || sim.world.phase === 'charging') {
      sim.setAimX(pointerToWorldX(e.clientX));
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    unfreezeIfShot();
    audio.unlock();
    if (sim.world.overlay || sim.world.paused) return;

    if (e.button === 2) {
      sim.retrieveEarly();
      hud.sync();
      return;
    }
    if (e.button !== 0) return;

    if (sim.world.phase === 'idle') {
      sim.setAimX(pointerToWorldX(e.clientX));
    }
    sim.startCharge();
    hud.sync();
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    sim.releaseAction();
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    unfreezeIfShot();
    audio.unlock();

    if (e.repeat && code !== 'ArrowLeft' && code !== 'ArrowRight' && code !== 'KeyA' && code !== 'KeyD') {
      return;
    }

    heldKeys.add(code);

    // Quick mute works anytime
    if (code === 'KeyM') {
      const btnMute = document.getElementById('btn-mute');
      const muted = audio.setMuted(!audio.isMuted());
      if (btnMute) {
        btnMute.classList.toggle('muted', muted);
        btnMute.textContent = muted ? '✕' : '♪';
      }
      return;
    }

    // Escape closes active overlays or toggles pause
    if (code === 'Escape' || code === 'KeyP') {
      if (sim.world.overlay && sim.world.overlay !== 'pause') {
        sim.closeOverlay();
      } else if (sim.world.overlay === 'pause') {
        sim.closeOverlay();
      } else {
        sim.setOverlay('pause');
      }
      hud.sync(true);
      return;
    }

    if (code === 'KeyH') {
      if (sim.world.overlay === 'help') sim.closeOverlay();
      else sim.setOverlay('help');
      hud.sync(true);
      return;
    }

    if (code === 'KeyL') {
      if (sim.world.overlay === 'ledger') sim.closeOverlay();
      else sim.setOverlay('ledger');
      hud.sync(true);
      return;
    }

    if (code === 'KeyB' || code === 'Tab') {
      if (sim.world.overlay === 'shop') sim.closeOverlay();
      else sim.setOverlay('shop');
      hud.sync(true);
      return;
    }

    if (code === 'KeyR') {
      sim.restartDay();
      hud.sync(true);
      return;
    }

    // Space / Enter dismisses catch card cleanly or acts on the water
    if (code === 'Space' || code === 'Enter') {
      if (sim.world.overlay === 'catch') {
        sim.closeOverlay();
        hud.sync(true);
        return;
      }
      if (!sim.world.overlay && !sim.world.paused) {
        sim.startCharge();
        hud.sync();
      }
      return;
    }

    if (sim.world.overlay || sim.world.paused) return;

    if (code === 'Backspace') {
      sim.retrieveEarly();
      hud.sync();
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      sim.cycleDepth(-1);
      hud.sync();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      sim.cycleDepth(1);
      hud.sync();
    } else if (code === 'Digit1') {
      sim.switchSpot('pier');
      hud.sync(true);
    } else if (code === 'Digit2') {
      sim.switchSpot('reeds');
      hud.sync(true);
    } else if (code === 'Digit3') {
      sim.switchSpot('reef');
      hud.sync(true);
    }
  });

  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      sim.releaseAction();
    }
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    sim.releaseAction();
  });

  function updateKeyboardAim(dt) {
    if (sim.world.overlay || sim.world.paused) return;
    if (sim.world.phase !== 'idle' && sim.world.phase !== 'charging') return;
    const moveSpeed = 420;
    if (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')) {
      sim.adjustAim(-moveSpeed * dt);
    }
    if (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')) {
      sim.adjustAim(moveSpeed * dt);
    }
  }

  return { updateKeyboardAim };
}
