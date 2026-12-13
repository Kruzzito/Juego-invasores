/* ==========================================================================
   RECURSOS GRÁFICOS LOCALES (CARPETA assets/), FONDO Y AUDIO RETRO
   ========================================================================== */
const playerImage = new Image();
playerImage.src = 'assets/player.png';

const enemyImage = new Image();
enemyImage.src = 'assets/enemy.png';

const bossImage = new Image();
bossImage.src = 'assets/boss.png';

// Estrellas procedurales para el fondo espacial (sin depender de imágenes externas)
const stars = Array.from({ length: 55 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  size: Math.random() * 2 + 1,
  speed: 25 + Math.random() * 55,
  alpha: 0.35 + Math.random() * 0.65
}));

// Sintetizador de efectos de sonido con Web Audio API
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playTone(freq, type, duration, vol = 0.08, slideTo = null) {
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
    }

    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Ignorar si el navegador aún no habilita audio
  }
}

const sfx = {
  shoot: () => playTone(680, 'square', 0.08, 0.05, 220),
  explosion: () => playTone(150, 'sawtooth', 0.22, 0.09, 40),
  hitPlayer: () => playTone(110, 'sawtooth', 0.35, 0.14, 35),
  laser: () => playTone(440, 'sawtooth', 0.45, 0.07, 880),
  levelUp: () => {
    playTone(440, 'triangle', 0.12, 0.08);
    setTimeout(() => playTone(587, 'triangle', 0.12, 0.08), 100);
    setTimeout(() => playTone(880, 'triangle', 0.2, 0.09), 200);
  },
  bossWarning: () => {
    playTone(180, 'sawtooth', 0.25, 0.1);
    setTimeout(() => playTone(140, 'sawtooth', 0.35, 0.1), 260);
  }
};