/* ==========================================================================
   CONFIGURACIÓN DEL CANVAS Y ELEMENTOS DEL DOM
   ========================================================================== */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreDisplay = document.getElementById('scoreDisplay');
const levelDisplay = document.getElementById('levelDisplay');
const highScoreDisplay = document.getElementById('highScoreDisplay');
const livesDisplay = document.getElementById('livesDisplay');

const bossHud = document.getElementById('bossHud');
const bossTitle = document.getElementById('bossTitle');
const bossHpText = document.getElementById('bossHpText');
const bossHpFill = document.getElementById('bossHpFill');

const pcLaserStatus = document.getElementById('pcLaserStatus');

const startScreen = document.getElementById('startScreen');
const pauseScreen = document.getElementById('pauseScreen');
const endScreen = document.getElementById('endScreen');
const endTitle = document.getElementById('endTitle');
const endStats = document.getElementById('endStats');

const startButton = document.getElementById('startButton');
const resumeButton = document.getElementById('resumeButton');
const restartButton = document.getElementById('restartButton');

const joystickBase = document.getElementById('joystickBase');
const joystickKnob = document.getElementById('joystickKnob');
const btnLaserTouch = document.getElementById('btnLaserTouch');
const btnShootTouch = document.getElementById('btnShootTouch');

/* ==========================================================================
   RECURSOS GRÁFICOS LOCALES (CARPETA assets/) Y AUDIO RETRO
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

/* ==========================================================================
   CONSTANTES Y ESTADO DEL JUEGO
   ========================================================================== */
const MAX_LEVELS = 25;
const LASER_MAX_CHARGE = 200;     // Se carga cada 200 pts
const LASER_DURATION = 5.0;       // Dura 5 segundos
const LASER_BOSS_DPS = 20;        // 20 puntos por segundo al jefe
const NORMAL_BULLET_DAMAGE = 10;  // 10 puntos por impacto normal

let highScore = Number(localStorage.getItem('invasoresHighScore') || 0);
highScoreDisplay.textContent = highScore;

let gameState = 'START'; // START, PLAYING, PAUSED, GAMEOVER, VICTORY
let lastTimestamp = 0;

// Jugador
const player = {
  width: 38,
  height: 38,
  x: canvas.width / 2 - 19,
  y: canvas.height - 56,
  speed: 255,
  shootCooldown: 0,
  invulnerableTimer: 0,
  laserCharge: 0,
  laserActive: false,
  laserTimer: 0,
  laserTickAccumulator: 0
};

// Entidades
let bullets = [];
let enemies = [];
let enemyBullets = [];
let bossBombs = [];
let particles = [];
let floatingTexts = [];
let boss = null;

// Progresión
let score = 0;
let level = 1;
let lives = 3;
let levelScoreProgress = 0;
let spawnTimer = 0;
let bannerMessage = '';
let bannerTimer = 0;

// Controles de PC (Flechas izquierda/derecha, A = munición, S = rayo)
const keys = {
  ArrowLeft: false,
  ArrowRight: false,
  KeyA: false
};

// Control circular móvil (-1 a 1)
let joystickAxisX = 0;
let mobileFirePressed = false;

/* ==========================================================================
   CONFIGURACIÓN DE NIVELES Y JEFES (NIVELES 5, 10, 15, 20 Y 25)
   ========================================================================== */
function getLevelTargetScore(lvl) {
  return 100 + (lvl - 1) * 20;
}

function isBossLevel(lvl) {
  return lvl % 5 === 0 && lvl <= MAX_LEVELS;
}

function createBossForLevel(lvl) {
  const bossTier = lvl / 5; // 1 a 5

  // Nivel 5 = 500 HP; Nivel 25 = 3000 HP
  const hpTable = {
    1: 500,
    2: 1000,
    3: 1600,
    4: 2300,
    5: 3000
  };
  const maxHp = hpTable[bossTier] || 500;

  // Tamaño horizontal igual a la mitad de la pantalla
  const bossWidth = canvas.width * 0.5;
  const bossHeight = 72;

  // Letalidad progresiva esquivable por un humano
  const speed = 65 + (bossTier - 1) * 26;
  const shootInterval = Math.max(0.65, 1.85 - (bossTier - 1) * 0.28);
  const bombInterval = Math.max(1.8, 4.2 - (bossTier - 1) * 0.55);
  const beamCycle = Math.max(4.5, 8.0 - (bossTier - 1) * 0.8);

  return {
    tier: bossTier,
    level: lvl,
    x: (canvas.width - bossWidth) / 2,
    y: 42,
    width: bossWidth,
    height: bossHeight,
    dir: 1,
    speed,
    hp: maxHp,
    maxHp,
    shootTimer: 1.0,
    shootInterval,
    bombTimer: 2.2,
    bombInterval,
    beamTimer: 3.0,
    beamCycle,
    beamState: 'IDLE', // IDLE -> CHARGING -> FIRING
    beamPhaseTimer: 0,
    beamX: canvas.width / 2,
    hitFlash: 0
  };
}

function triggerBanner(text, duration = 2.0) {
  bannerMessage = text;
  bannerTimer = duration;
}

function startLevel(lvl) {
  level = lvl;
  levelScoreProgress = 0;
  enemyBullets = [];
  bossBombs = [];

  if (isBossLevel(level)) {
    enemies = [];
    boss = createBossForLevel(level);
    bossHud.classList.remove('hidden');
    bossTitle.textContent = `⚠️ JEFE NIVEL ${level}`;
    updateBossHud();
    sfx.bossWarning();
    triggerBanner(`⚠️ JEFE DEL NIVEL ${level} ⚠️`, 2.4);
  } else {
    boss = null;
    bossHud.classList.add('hidden');
    triggerBanner(`NIVEL ${level}`, 1.6);
  }

  updateHud();
}

/* ==========================================================================
   ACTUALIZACIÓN DE INTERFAZ (HUD)
   ========================================================================== */
function updateHud() {
  scoreDisplay.textContent = score;
  levelDisplay.textContent = `${level} / ${MAX_LEVELS}`;
  livesDisplay.textContent = lives > 0 ? '❤️'.repeat(lives) : '💀';

  if (score > highScore) {
    highScore = score;
    localStorage.setItem('invasoresHighScore', highScore);
  }
  highScoreDisplay.textContent = highScore;

  const isReady = !player.laserActive && player.laserCharge >= LASER_MAX_CHARGE;

  if (pcLaserStatus) {
    if (player.laserActive) {
      pcLaserStatus.textContent = `Rayo (${player.laserTimer.toFixed(1)}s)`;
      pcLaserStatus.parentElement.classList.add('laser-ready-text');
    } else if (isReady) {
      pcLaserStatus.textContent = '¡Rayo LISTO!';
      pcLaserStatus.parentElement.classList.add('laser-ready-text');
    } else {
      pcLaserStatus.textContent = `Rayo (${player.laserCharge}/${LASER_MAX_CHARGE})`;
      pcLaserStatus.parentElement.classList.remove('laser-ready-text');
    }
  }

  if (btnLaserTouch) {
    btnLaserTouch.disabled = !isReady;
    btnLaserTouch.classList.toggle('ready-btn', isReady);
  }
}

function updateBossHud() {
  if (!boss) return;
  const currentHp = Math.max(0, Math.ceil(boss.hp));
  const pct = (currentHp / boss.maxHp) * 100;
  bossHpText.textContent = `${currentHp} / ${boss.maxHp}`;
  bossHpFill.style.width = `${pct}%`;
}

/* ==========================================================================
   SISTEMA DE PUNTOS, CARGA DE RAYO Y EFECTOS VISUALES
   ========================================================================== */
function addScore(points) {
  score += points;
  levelScoreProgress += points;

  if (!player.laserActive && player.laserCharge < LASER_MAX_CHARGE) {
    player.laserCharge = Math.min(LASER_MAX_CHARGE, player.laserCharge + points);
  }
  updateHud();
}

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 3,
      color,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6
    });
  }
}

function addFloatingText(x, y, text, color = '#facc15') {
  floatingTexts.push({ x, y, text, color, life: 0.85 });
}

function damagePlayer() {
  if (player.invulnerableTimer > 0 || gameState !== 'PLAYING') return;

  lives--;
  player.invulnerableTimer = 1.6;
  sfx.hitPlayer();
  spawnParticles(player.x + player.width / 2, player.y + player.height / 2, '#f43f5e', 18);
  updateHud();

  if (lives <= 0) {
    endGame(false);
  }
}

/* ==========================================================================
   DISPAROS Y RAYO LÁSER DEL JUGADOR
   ========================================================================== */
function shootPlayerBullet() {
  if (player.shootCooldown > 0 || gameState !== 'PLAYING') return;

  bullets.push({
    x: player.x + player.width / 2 - 2.5,
    y: player.y - 10,
    width: 5,
    height: 14,
    speed: 460
  });
  player.shootCooldown = 0.2;
  sfx.shoot();
}

function activatePlayerLaser() {
  if (gameState !== 'PLAYING') return;
  if (player.laserActive || player.laserCharge < LASER_MAX_CHARGE) return;

  player.laserCharge = 0;
  player.laserActive = true;
  player.laserTimer = LASER_DURATION;
  player.laserTickAccumulator = 0;
  sfx.laser();
  triggerBanner('⚡ ¡RAYO LÁSER ACTIVADO (5s)! ⚡', 1.4);
  updateHud();
}

/* ==========================================================================
   LÓGICA DE ACTUALIZACIÓN (60 FPS)
   ========================================================================== */
function update(dt) {
  // Mover estrellas del fondo
  stars.forEach(st => {
    st.y += st.speed * dt;
    if (st.y > canvas.height) {
      st.y = 0;
      st.x = Math.random() * canvas.width;
    }
  });

  if (bannerTimer > 0) bannerTimer -= dt;
  if (player.shootCooldown > 0) player.shootCooldown -= dt;
  if (player.invulnerableTimer > 0) player.invulnerableTimer -= dt;

  // Movimiento horizontal del jugador (Flechas en PC o Joystick circular en móvil)
  let moveDir = joystickAxisX;
  if (keys.ArrowLeft) moveDir -= 1;
  if (keys.ArrowRight) moveDir += 1;
  moveDir = Math.max(-1, Math.min(1, moveDir));

  player.x += moveDir * player.speed * dt;
  player.x = Math.max(4, Math.min(canvas.width - player.width - 4, player.x));

  // Disparo continuo con tecla A en PC o botón de Fuego en móvil
  if (keys.KeyA || mobileFirePressed) {
    shootPlayerBullet();
  }

  // Rayo Láser activo del jugador (5 segundos)
  if (player.laserActive) {
    player.laserTimer -= dt;
    player.laserTickAccumulator += dt;

    if (player.laserTickAccumulator >= 0.45) {
      player.laserTickAccumulator -= 0.45;
      sfx.laser();
    }

    const beamCenterX = player.x + player.width / 2;
    const beamHalfWidth = 14;

    // Desintegra naves enemigas comunes
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (Math.abs(en.x + en.width / 2 - beamCenterX) < en.width / 2 + beamHalfWidth) {
        spawnParticles(en.x + en.width / 2, en.y + en.height / 2, '#38bdf8', 12);
        addFloatingText(en.x, en.y, '+10', '#38bdf8');
        enemies.splice(i, 1);
        addScore(10);
      }
    }

    // Destruye balas y bombas enemigas
    enemyBullets = enemyBullets.filter(b => Math.abs(b.x + b.width / 2 - beamCenterX) > beamHalfWidth);
    bossBombs = bossBombs.filter(b => Math.abs(b.x - beamCenterX) > beamHalfWidth + b.radius);

    // Daño al jefe: 20 pts por segundo
    if (boss) {
      const overlapsBoss =
        beamCenterX + beamHalfWidth >= boss.x &&
        beamCenterX - beamHalfWidth <= boss.x + boss.width;

      if (overlapsBoss) {
        boss.hp -= LASER_BOSS_DPS * dt;
        boss.hitFlash = 0.08;
        if (Math.random() < 0.35) {
          spawnParticles(beamCenterX, boss.y + boss.height, '#22d3ee', 2);
        }
        updateBossHud();
      }
    }

    if (player.laserTimer <= 0) {
      player.laserActive = false;
      player.laserTimer = 0;
    }
    updateHud();
  }

  // Mover balas del jugador
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= bullets[i].speed * dt;
    if (bullets[i].y + bullets[i].height < 0) {
      bullets.splice(i, 1);
    }
  }

  // Oleada normal o Jefe
  if (!boss) {
    updateNormalWave(dt);
  } else {
    updateBoss(dt);
  }

  // Mover balas enemigas
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += (b.vx || 0) * dt;
    b.y += b.vy * dt;

    if (b.y > canvas.height || b.x < -10 || b.x > canvas.width + 10) {
      enemyBullets.splice(i, 1);
      continue;
    }

    if (rectsOverlap(b, { x: player.x + 5, y: player.y + 5, width: player.width - 10, height: player.height - 10 })) {
      enemyBullets.splice(i, 1);
      damagePlayer();
    }
  }

  // Mover bombas del jefe
  for (let i = bossBombs.length - 1; i >= 0; i--) {
    const bomb = bossBombs[i];
    bomb.y += bomb.vy * dt;
    bomb.fuse -= dt;

    const distPlayer = Math.hypot(
      bomb.x - (player.x + player.width / 2),
      bomb.y - (player.y + player.height / 2)
    );
    if (distPlayer < bomb.radius + 13) {
      spawnParticles(bomb.x, bomb.y, '#f97316', 18);
      bossBombs.splice(i, 1);
      damagePlayer();
      continue;
    }

    if (bomb.fuse <= 0 || bomb.y > canvas.height - 110) {
      spawnParticles(bomb.x, bomb.y, '#f97316', 16);
      sfx.explosion();
      const shrapnelCount = boss ? 3 + Math.min(3, boss.tier) : 4;
      for (let s = 0; s < shrapnelCount; s++) {
        const angle = (Math.PI / (shrapnelCount + 1)) * (s + 1);
        enemyBullets.push({
          x: bomb.x,
          y: bomb.y,
          width: 6,
          height: 6,
          vx: Math.cos(angle) * 115 * (s % 2 === 0 ? 1 : -1),
          vy: Math.sin(angle) * 145 + 60,
          isBombShrapnel: true
        });
      }
      bossBombs.splice(i, 1);
    }
  }

  // Partículas y textos flotantes
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 35 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }
}

/* ==========================================================================
   OLEADAS NORMALES
   ========================================================================== */
function updateNormalWave(dt) {
  const maxConcurrentEnemies = Math.min(10, 3 + Math.floor(level * 0.35));
  const spawnInterval = Math.max(0.45, 1.35 - level * 0.035);
  const enemySpeed = 75 + level * 6.5;
  const enemyShootChance = 0.25 + level * 0.025;

  spawnTimer -= dt;
  if (spawnTimer <= 0 && enemies.length < maxConcurrentEnemies) {
    const size = 30;
    enemies.push({
      x: Math.random() * (canvas.width - size - 10) + 5,
      y: -size,
      width: size,
      height: size,
      speed: enemySpeed
    });
    spawnTimer = spawnInterval;
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const en = enemies[i];
    en.y += en.speed * dt;

    if (Math.random() < enemyShootChance * dt) {
      enemyBullets.push({
        x: en.x + en.width / 2 - 2.5,
        y: en.y + en.height,
        width: 5,
        height: 11,
        vx: 0,
        vy: 190 + level * 6
      });
    }

    if (rectsOverlap(en, { x: player.x + 4, y: player.y + 4, width: player.width - 8, height: player.height - 8 })) {
      spawnParticles(en.x + en.width / 2, en.y + en.height / 2, '#f97316', 14);
      enemies.splice(i, 1);
      damagePlayer();
      continue;
    }

    if (en.y > canvas.height) {
      enemies.splice(i, 1);
      continue;
    }

    for (let j = bullets.length - 1; j >= 0; j--) {
      if (rectsOverlap(bullets[j], en)) {
        bullets.splice(j, 1);
        spawnParticles(en.x + en.width / 2, en.y + en.height / 2, '#facc15', 12);
        addFloatingText(en.x, en.y, '+10', '#facc15');
        sfx.explosion();
        enemies.splice(i, 1);
        addScore(10);
        break;
      }
    }
  }

  if (levelScoreProgress >= getLevelTargetScore(level)) {
    sfx.levelUp();
    startLevel(level + 1);
  }
}

/* ==========================================================================
   IA Y ATAQUES DEL JEFE
   ========================================================================== */
function updateBoss(dt) {
  if (!boss) return;

  if (boss.hitFlash > 0) boss.hitFlash -= dt;

  boss.x += boss.dir * boss.speed * dt;
  if (boss.x <= 8) {
    boss.x = 8;
    boss.dir = 1;
  } else if (boss.x + boss.width >= canvas.width - 8) {
    boss.x = canvas.width - boss.width - 8;
    boss.dir = -1;
  }

  // Disparos normales
  boss.shootTimer -= dt;
  if (boss.shootTimer <= 0) {
    boss.shootTimer = boss.shootInterval;
    const bulletSpeed = 195 + boss.tier * 22;

    if (boss.tier === 1) {
      enemyBullets.push({
        x: boss.x + boss.width / 2 - 3,
        y: boss.y + boss.height,
        width: 6,
        height: 12,
        vx: 0,
        vy: bulletSpeed
      });
    } else if (boss.tier <= 3) {
      enemyBullets.push(
        { x: boss.x + 22, y: boss.y + boss.height - 6, width: 6, height: 12, vx: 0, vy: bulletSpeed },
        { x: boss.x + boss.width - 28, y: boss.y + boss.height - 6, width: 6, height: 12, vx: 0, vy: bulletSpeed }
      );
    } else {
      const centerX = boss.x + boss.width / 2 - 3;
      enemyBullets.push(
        { x: centerX, y: boss.y + boss.height, width: 6, height: 12, vx: 0, vy: bulletSpeed },
        { x: boss.x + 20, y: boss.y + boss.height - 6, width: 6, height: 12, vx: -45, vy: bulletSpeed },
        { x: boss.x + boss.width - 26, y: boss.y + boss.height - 6, width: 6, height: 12, vx: 45, vy: bulletSpeed }
      );
    }
  }

  // Bombas
  boss.bombTimer -= dt;
  if (boss.bombTimer <= 0) {
    boss.bombTimer = boss.bombInterval;
    bossBombs.push({
      x: boss.x + boss.width / 2,
      y: boss.y + boss.height,
      radius: 9,
      vy: 135 + boss.tier * 12,
      fuse: 1.55
    });
  }

  // Rayo láser del jefe
  if (boss.beamState === 'IDLE') {
    boss.beamTimer -= dt;
    if (boss.beamTimer <= 0) {
      boss.beamState = 'CHARGING';
      boss.beamPhaseTimer = Math.max(0.85, 1.3 - (boss.tier - 1) * 0.1);
    }
  } else if (boss.beamState === 'CHARGING') {
    boss.beamX = boss.x + boss.width / 2;
    boss.beamPhaseTimer -= dt;
    if (boss.beamPhaseTimer <= 0) {
      boss.beamState = 'FIRING';
      boss.beamPhaseTimer = 0.85 + boss.tier * 0.12;
      sfx.laser();
    }
  } else if (boss.beamState === 'FIRING') {
    boss.beamX = boss.x + boss.width / 2;
    boss.beamPhaseTimer -= dt;

    const bossBeamHalf = 10 + boss.tier * 2;
    const playerCenter = player.x + player.width / 2;
    if (Math.abs(playerCenter - boss.beamX) < bossBeamHalf + player.width * 0.35) {
      damagePlayer();
    }

    if (boss.beamPhaseTimer <= 0) {
      boss.beamState = 'IDLE';
      boss.beamTimer = boss.beamCycle;
    }
  }

  // Impactos normales del jugador contra el jefe (10 pts)
  for (let i = bullets.length - 1; i >= 0; i--) {
    if (rectsOverlap(bullets[i], boss)) {
      const hitX = bullets[i].x;
      const hitY = bullets[i].y;
      bullets.splice(i, 1);

      boss.hp -= NORMAL_BULLET_DAMAGE;
      boss.hitFlash = 0.07;
      spawnParticles(hitX, hitY, '#fbbf24', 5);
      updateBossHud();
    }
  }

  // Derrota del jefe
  if (boss && boss.hp <= 0) {
    const defeatedLevel = boss.level;
    const bonusPoints = 100 * boss.tier;
    spawnParticles(boss.x + boss.width / 2, boss.y + boss.height / 2, '#f97316', 45);
    sfx.explosion();
    setTimeout(() => sfx.levelUp(), 180);

    boss = null;
    bossHud.classList.add('hidden');
    bossBombs = [];
    enemyBullets = [];
    addScore(bonusPoints);
    addFloatingText(canvas.width / 2 - 40, 110, `¡JEFE DERROTADO! +${bonusPoints}`, '#4ade80');

    if (defeatedLevel >= MAX_LEVELS) {
      endGame(true);
    } else {
      startLevel(defeatedLevel + 1);
    }
  }
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/* ==========================================================================
   RENDERIZADO VISUAL (DRAW)
   ========================================================================== */
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Fondo espacial con estrellas en movimiento
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  stars.forEach(st => {
    ctx.globalAlpha = st.alpha;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(st.x, st.y, st.size, st.size);
  });
  ctx.globalAlpha = 1;

  // 2. Rayo láser activo del jugador
  if (player.laserActive) {
    const beamX = player.x + player.width / 2;
    const pulse = Math.sin(performance.now() * 0.04) * 3;

    ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.fillRect(beamX - 15 - pulse / 2, 0, 30 + pulse, player.y);

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(beamX - 6, 0, 12, player.y);
  }

  // 3. Dibujar Nave del Jugador (assets/player.png)
  const blinkSkip = player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 16) % 2 === 0;
  if (!blinkSkip) {
    if (playerImage.complete && playerImage.naturalWidth > 0) {
      ctx.drawImage(playerImage, player.x, player.y, player.width, player.height);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(player.x, player.y, player.width, player.height);
    }

    // Indicador de carga del rayo en la punta de la nave
    drawNoseLaserIndicator();
  }

  // 4. Balas del jugador
  ctx.fillStyle = '#fde047';
  bullets.forEach(b => {
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });

  // 5. Enemigos comunes (assets/enemy.png)
  enemies.forEach(en => {
    if (enemyImage.complete && enemyImage.naturalWidth > 0) {
      ctx.drawImage(enemyImage, en.x, en.y, en.width, en.height);
    } else {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(en.x, en.y, en.width, en.height);
    }
  });

  // 6. Jefe (assets/boss.png al tamaño de la mitad de la pantalla horizontal)
  if (boss) {
    if (boss.beamState === 'CHARGING') {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(boss.beamX, boss.y + boss.height);
      ctx.lineTo(boss.beamX, canvas.height);
      ctx.stroke();
      ctx.restore();
    } else if (boss.beamState === 'FIRING') {
      const halfW = 10 + boss.tier * 2;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
      ctx.fillRect(boss.beamX - halfW, boss.y + boss.height, halfW * 2, canvas.height);
      ctx.fillStyle = '#fee2e2';
      ctx.fillRect(boss.beamX - halfW * 0.4, boss.y + boss.height, halfW * 0.8, canvas.height);
    }

    ctx.save();
    if (boss.hitFlash > 0) {
      ctx.filter = 'brightness(2.2)';
    }
    if (bossImage.complete && bossImage.naturalWidth > 0) {
      ctx.drawImage(bossImage, boss.x, boss.y, boss.width, boss.height);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
    }
    ctx.restore();
  }

  // 7. Bombas del jefe
  bossBombs.forEach(bomb => {
    ctx.beginPath();
    ctx.arc(bomb.x, bomb.y, bomb.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
  });

  // 8. Balas enemigas
  enemyBullets.forEach(b => {
    ctx.fillStyle = b.isBombShrapnel ? '#fb923c' : '#f43f5e';
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });

  // 9. Partículas
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;

  // 10. Textos flotantes
  ctx.font = 'bold 14px Tektur, sans-serif';
  floatingTexts.forEach(ft => {
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  });

  // 11. Banner central
  if (bannerTimer > 0 && bannerMessage) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 17, 0.72)';
    ctx.fillRect(0, canvas.height / 2 - 26, canvas.width, 46);
    ctx.font = 'bold 18px Tektur, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.fillText(bannerMessage, canvas.width / 2, canvas.height / 2 + 3);
    ctx.restore();
  }
}

/* ==========================================================================
   INDICADOR VISUAL DEL RAYO EN LA PUNTA DE LA NAVE (BRILLO INTERMITENTE)
   ========================================================================== */
function drawNoseLaserIndicator() {
  const noseX = player.x + player.width / 2;
  const noseY = player.y - 3;
  const chargeRatio = Math.min(1, player.laserCharge / LASER_MAX_CHARGE);
  const isReady = !player.laserActive && player.laserCharge >= LASER_MAX_CHARGE;

  if (player.laserActive) {
    // Mientras dispara, esfera energética intensa en la punta
    ctx.save();
    ctx.beginPath();
    ctx.arc(noseX, noseY, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.restore();
    return;
  }

  if (chargeRatio <= 0) return;

  ctx.save();
  if (isReady) {
    // Brillo intermitente cuando ya está cargado al 100% (200 pts)
    const blink = 0.5 + 0.5 * Math.sin(performance.now() * 0.018);
    const radius = 5 + blink * 3.5;

    ctx.beginPath();
    ctx.arc(noseX, noseY, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(34, 211, 238, ${0.25 + blink * 0.45})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(noseX, noseY, radius, 0, Math.PI * 2);
    ctx.fillStyle = blink > 0.5 ? '#ffffff' : '#22d3ee';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 15;
    ctx.fill();
  } else {
    // Se va llenando gradualmente en la punta de la nave conforme acumula puntos
    const radius = 2.2 + chargeRatio * 3.8;
    ctx.beginPath();
    ctx.arc(noseX, noseY, radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.4 + chargeRatio * 0.5})`;
    ctx.fill();

    // Arco de progreso alrededor de la punta
    ctx.beginPath();
    ctx.arc(noseX, noseY, 6.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

/* ==========================================================================
   BUCLE PRINCIPAL Y CONTROL DE ESTADOS
   ========================================================================== */
function gameLoop(timestamp) {
  if (gameState !== 'PLAYING') return;

  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  update(dt);
  draw();

  if (gameState === 'PLAYING') {
    requestAnimationFrame(gameLoop);
  }
}

function startNewGame() {
  score = 0;
  lives = 3;
  bullets = [];
  enemies = [];
  enemyBullets = [];
  bossBombs = [];
  particles = [];
  floatingTexts = [];
  boss = null;
  joystickAxisX = 0;
  if (joystickKnob) joystickKnob.style.transform = 'translateX(0px)';

  player.x = canvas.width / 2 - player.width / 2;
  player.shootCooldown = 0;
  player.invulnerableTimer = 0;
  player.laserCharge = 0;
  player.laserActive = false;
  player.laserTimer = 0;

  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  endScreen.classList.add('hidden');

  gameState = 'PLAYING';
  startLevel(1);
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (gameState === 'PLAYING') {
    gameState = 'PAUSED';
    pauseScreen.classList.remove('hidden');
  } else if (gameState === 'PAUSED') {
    gameState = 'PLAYING';
    pauseScreen.classList.add('hidden');
    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);
  }
}

function endGame(isVictory) {
  gameState = isVictory ? 'VICTORY' : 'GAMEOVER';
  bossHud.classList.add('hidden');

  endTitle.textContent = isVictory ? '🏆 ¡VICTORIA TOTAL!' : '💥 GAME OVER';
  endTitle.style.color = isVictory ? '#4ade80' : '#f43f5e';
  endStats.innerHTML = `
    Nivel alcanzado: <strong>${level} / ${MAX_LEVELS}</strong><br>
    Puntuación final: <strong>${score} pts</strong><br>
    Récord máximo: <strong>${highScore} pts</strong>
  `;
  endScreen.classList.remove('hidden');
}

/* ==========================================================================
   CONTROLES DE TECLADO (PC) Y JOYSTICK CIRCULAR + BOTONES (MÓVIL)
   ========================================================================== */
startButton.addEventListener('click', startNewGame);
restartButton.addEventListener('click', startNewGame);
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