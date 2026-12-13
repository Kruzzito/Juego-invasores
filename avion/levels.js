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