/* ==========================================================================
   CONTROLES DE TECLADO (PC), JOYSTICK + BOTONES (MÓVIL) Y PANTALLA COMPLETA
   ========================================================================== */

// Detección de dispositivo móvil / táctil
function isMobileDevice() {
  const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const smallScreen = window.innerWidth <= 768;
  const touchPoints = navigator.maxTouchPoints > 0;
  return coarsePointer || (smallScreen && touchPoints);
}

async function enterMobileFullscreen() {
  if (!isMobileDevice()) return;

  const target = document.querySelector('.game-wrapper') || document.documentElement;
  const requestFn =
    target.requestFullscreen ||
    target.webkitRequestFullscreen ||
    target.mozRequestFullScreen ||
    target.msRequestFullscreen;

  if (!requestFn) return;

  try {
    const activeFs =
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement;

    if (!activeFs) {
      await requestFn.call(target);
    }
  } catch (e) {
    // Algunos navegadores móviles restringen pantalla completa según contexto
  }
}

async function exitMobileFullscreen() {
  const activeFs =
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement;

  if (!activeFs) return;

  const exitFn =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen;

  if (!exitFn) return;

  try {
    await exitFn.call(document);
  } catch (e) {
    // Ignorar si ya no está en pantalla completa
  }
}

startButton.addEventListener('click', () => {
  enterMobileFullscreen();
  startNewGame();
});

restartButton.addEventListener('click', () => {
  enterMobileFullscreen();
  startNewGame();
});

resumeButton.addEventListener('click', togglePause);

// PC: Flechas izquierda/derecha, A = munición, S = rayo, P = pausa
document.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    e.preventDefault();
    keys[e.code] = true;
  }
  if (e.code === 'KeyS') {
    e.preventDefault();
    activatePlayerLaser();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
  }
});

document.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
  }
});

// Móvil: Control circular izquierdo (Joystick horizontal sin giroscopio)
let joystickTouchId = null;

function updateJoystickFromClientX(clientX) {
  const rect = joystickBase.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const maxRadius = rect.width * 0.34;
  const deltaX = Math.max(-maxRadius, Math.min(maxRadius, clientX - centerX));

  joystickKnob.style.transform = `translateX(${deltaX}px)`;
  const normalized = deltaX / maxRadius;
  // Zona muerta pequeña para precisión
  joystickAxisX = Math.abs(normalized) < 0.12 ? 0 : normalized;
}

if (joystickBase) {
  joystickBase.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    joystickTouchId = touch.identifier;
    updateJoystickFromClientX(touch.clientX);
  }, { passive: false });

  joystickBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchId) {
        updateJoystickFromClientX(e.changedTouches[i].clientX);
        break;
      }
    }
  }, { passive: false });

  const resetJoystick = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchId) {
        joystickTouchId = null;
        joystickAxisX = 0;
        joystickKnob.style.transform = 'translateX(0px)';
        break;
      }
    }
  };

  joystickBase.addEventListener('touchend', resetJoystick);
  joystickBase.addEventListener('touchcancel', resetJoystick);
}

// Móvil: Botón derecho de munición
if (btnShootTouch) {
  btnShootTouch.addEventListener('touchstart', (e) => {
    e.preventDefault();
    mobileFirePressed = true;
  }, { passive: false });

  btnShootTouch.addEventListener('touchend', (e) => {
    e.preventDefault();
    mobileFirePressed = false;
  }, { passive: false });

  btnShootTouch.addEventListener('touchcancel', () => {
    mobileFirePressed = false;
  });
}

// Móvil: Botón derecho de rayo láser
if (btnLaserTouch) {
  btnLaserTouch.addEventListener('touchstart', (e) => {
    e.preventDefault();
    activatePlayerLaser();
  }, { passive: false });

  btnLaserTouch.addEventListener('click', (e) => {
    e.preventDefault();
    activatePlayerLaser();
  });
}