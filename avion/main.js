/* ==========================================================================
   CONFIGURACIÓN DEL CANVAS, ESTADO PRINCIPAL Y RENDERIZADO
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

  let moveDir = joystickAxisX;
  if (keys.ArrowLeft) moveDir -= 1;
  if (keys.ArrowRight) moveDir += 1;
  moveDir = Math.max(-1, Math.min(1, moveDir));

  player.x += moveDir * player.speed * dt;
  player.x = Math.max(4, Math.min(canvas.width - player.width - 4, player.x));

  if (keys.KeyA || mobileFirePressed) {
    shootPlayerBullet();
  }

  if (player.laserActive) {
    player.laserTimer -= dt;
    player.laserTickAccumulator += dt;

    if (player.laserTickAccumulator >= 0.45) {
      player.laserTickAccumulator -= 0.45;
      sfx.laser();
    }

    const beamCenterX = player.x + player.width / 2;
    const beamHalfWidth = 14;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (Math.abs(en.x + en.width / 2 - beamCenterX) < en.width / 2 + beamHalfWidth) {
        spawnParticles(en.x + en.width / 2, en.y + en.height / 2, '#38bdf8', 12);
        addFloatingText(en.x, en.y, '+10', '#38bdf8');
        enemies.splice(i, 1);
        addScore(10);
      }
    }

    enemyBullets = enemyBullets.filter(b => Math.abs(b.x + b.width / 2 - beamCenterX) > beamHalfWidth);
    bossBombs = bossBombs.filter(b => Math.abs(b.x - beamCenterX) > beamHalfWidth + b.radius);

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

  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= bullets[i].speed * dt;
    if (bullets[i].y + bullets[i].height < 0) {
      bullets.splice(i, 1);
    }
  }

  if (!boss) {
    updateNormalWave(dt);
  } else {
    updateBoss(dt);
  }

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

  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  stars.forEach(st => {
    ctx.globalAlpha = st.alpha;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(st.x, st.y, st.size, st.size);
  });
  ctx.globalAlpha = 1;

  if (player.laserActive) {
    const beamX = player.x + player.width / 2;
    const pulse = Math.sin(performance.now() * 0.04) * 3;

    ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.fillRect(beamX - 15 - pulse / 2, 0, 30 + pulse, player.y);

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(beamX - 6, 0, 12, player.y);
  }

  const blinkSkip = player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 16) % 2 === 0;
  if (!blinkSkip) {
    if (playerImage.complete && playerImage.naturalWidth > 0) {
      ctx.drawImage(playerImage, player.x, player.y, player.width, player.height);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(player.x, player.y, player.width, player.height);
    }

    drawNoseLaserIndicator();
  }

  ctx.fillStyle = '#fde047';
  bullets.forEach(b => {
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });

  enemies.forEach(en => {
    if (enemyImage.complete && enemyImage.naturalWidth > 0) {
      ctx.drawImage(enemyImage, en.x, en.y, en.width, en.height);
    } else {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(en.x, en.y, en.width, en.height);
    }
  });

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

  bossBombs.forEach(bomb => {
    ctx.beginPath();
    ctx.arc(bomb.x, bomb.y, bomb.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
  });

  enemyBullets.forEach(b => {
    ctx.fillStyle = b.isBombShrapnel ? '#fb923c' : '#f43f5e';
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });

  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;

  ctx.font = 'bold 14px Tektur, sans-serif';
  floatingTexts.forEach(ft => {
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  });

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

function drawNoseLaserIndicator() {
  const noseX = player.x + player.width / 2;
  const noseY = player.y - 3;
  const chargeRatio = Math.min(1, player.laserCharge / LASER_MAX_CHARGE);
  const isReady = !player.laserActive && player.laserCharge >= LASER_MAX_CHARGE;

  if (player.laserActive) {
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
    const radius = 2.2 + chargeRatio * 3.8;
    ctx.beginPath();
    ctx.arc(noseX, noseY, radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.4 + chargeRatio * 0.5})`;
    ctx.fill();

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

  exitMobileFullscreen();

  endTitle.textContent = isVictory ? '🏆 ¡VICTORIA TOTAL!' : '💥 GAME OVER';
  endTitle.style.color = isVictory ? '#4ade80' : '#f43f5e';
  endStats.innerHTML = `
    Nivel alcanzado: <strong>${level} / ${MAX_LEVELS}</strong><br>
    Puntuación final: <strong>${score} pts</strong><br>
    Récord máximo: <strong>${highScore} pts</strong>
  `;
  endScreen.classList.remove('hidden');
}