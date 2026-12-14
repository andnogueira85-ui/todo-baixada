import { HEROES, WEAPONS, SPECIAL_RELICS } from "./roster.js";
import { STAGES } from "../stages/stagesConfig.js";
import { loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ArcadeAudio } from "../audio/soundEngine.js";
import { updateEnemies } from "./enemyAI.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const audio = new ArcadeAudio();

const state = {
  phase: "intro", // "intro" | "combat" | "transition" | "victory" | "gameover"
  stageIdx: 0,
  heroIdx: 0,
  score: 0,
  weaponKey: "pistol",
  ammo: 24,
  relicIdx: 0,
  combo: 0,
  comboTimer: 0,
  attackChain: 0,
  attackChainTimer: 0,
  shakeTimer: 0,
  bannerTimer: 0,
  bannerText: "",
  bannerColor: "#fbbf24",
  player: {
    x: 240,
    y: 540,
    z: 0,
    vz: 0,
    hp: 100,
    maxHp: 100,
    invulnTimer: 0,
    flip: false,
    animTimer: 0,
    frame: 0,
    action: "idle",
    isMoving: false,
    comboStep: 0
  },
  enemies: [],
  projectiles: [],
  slashEffects: [],
  particles: [],
  keys: new Set(),
  assets: {}
};

function showBanner(text, color = "#fbbf24", duration = 1.1) {
  state.bannerText = text;
  state.bannerColor = color;
  state.bannerTimer = duration;
}

async function initAssets() {
  const stage = STAGES[state.stageIdx];
  state.assets.stageBg = await loadKeyedImage(stage.backgroundPath, { r: -1, g: -1, b: -1 }, 0);
  state.assets.transitionBg = stage.transitionImage
    ? await loadKeyedImage(stage.transitionImage, { r: -1, g: -1, b: -1 }, 0)
    : null;
  state.assets.andersonSheet = await loadKeyedImage("../assets/sprites/sprite_anderson.jpg");
  state.assets.andressaSheet = await loadKeyedImage("../assets/sprites/sprite_andressa.jpg");
  state.assets.familySheet = await loadKeyedImage("../assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg");
  state.assets.enemySheet = await loadKeyedImage("../assets/sprites/sprite_inimigos_baixada.jpg");
  state.assets.bossSheet = await loadKeyedImage("../assets/sprites/sprite_chefoes_estacoes.jpg");
  state.assets.itemsSheet = await loadKeyedImage("../assets/sprites/sprite_arsenal_logan2013_itens_vfx.jpg");
  spawnWave();
}

function spawnWave() {
  const stage = STAGES[state.stageIdx];
  const hpBoost = state.stageIdx * 20;
  state.enemies = [
    { x: 860, y: 525, hp: 65 + hpBoost, maxHp: 65 + hpBoost, isBoss: false, frame: 0, flip: true, hurtTimer: 0, attackCooldown: 1.0 },
    { x: 1020, y: 590, hp: 65 + hpBoost, maxHp: 65 + hpBoost, isBoss: false, frame: 1, flip: true, hurtTimer: 0, attackCooldown: 1.3 },
    { x: 1130, y: 555, hp: 170 + hpBoost * 2, maxHp: 170 + hpBoost * 2, isBoss: true, name: stage.bossName, frame: 0, flip: true, hurtTimer: 0, attackCooldown: 1.2 }
  ];
  state.projectiles = [];
  state.slashEffects = [];
  state.particles = [];
}

function selectWeapon(key) {
  state.weaponKey = key;
  state.ammo = WEAPONS[key].ammo;
  showBanner(`ARMA: ${WEAPONS[key].label.toUpperCase()}`, "#38bdf8", 0.9);
}

function cycleRelic() {
  state.relicIdx = (state.relicIdx + 1) % SPECIAL_RELICS.length;
  const relic = SPECIAL_RELICS[state.relicIdx];
  spawnBurst(state.player.x, state.player.y - 70, "#fbbf24", 10);
  showBanner(`RELÍQUIA: ${relic.name.toUpperCase()}`, "#fbbf24", 1.0);
}

function spawnBurst(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 70 + Math.random() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.35 + Math.random() * 0.2,
      color
    });
  }
}

function addSlashArc(x, y, dir, color, step, isAndressa = false) {
  const angles = [-0.55, 0.45, 0];
  state.slashEffects.push({
    x,
    y,
    dir,
    color,
    step,
    isAndressa,
    angle: angles[(step - 1) % angles.length],
    life: step === 3 ? 0.26 : 0.18,
    maxLife: step === 3 ? 0.26 : 0.18
  });
}

function registerHit(enemy, damage, dir, basePoints, knockPush = 140) {
  state.combo += 1;
  state.comboTimer = 2.4;
  const comboMult = 1 + Math.min(state.combo - 1, 10) * 0.12;
  enemy.hp -= Math.round(damage * comboMult);
  enemy.hurtTimer = 0.2;
  enemy.knockDir = dir;
  enemy.knockSpeed = knockPush;
  state.score += Math.round(basePoints * comboMult);
  spawnBurst(enemy.x, enemy.y - 65, enemy.isBoss ? "#fbbf24" : "#38bdf8", knockPush > 200 ? 13 : 7);
}

function handlePlayerHit(dmg, dir) {
  const p = state.player;
  if (p.invulnTimer > 0 || state.phase !== "combat") return;
  p.hp = Math.max(0, p.hp - dmg);
  p.invulnTimer = 0.65;
  p.x = Math.max(80, Math.min(1180, p.x - dir * 32));
  state.combo = 0;
  state.attackChain = 0;
  state.player.comboStep = 0;
  state.shakeTimer = 0.16;
  spawnBurst(p.x, p.y - 60, "#ef4444", 9);
  if (p.hp <= 0) {
    state.phase = "gameover";
  }
}

function advanceComboStep() {
  state.attackChain = (state.attackChain % 3) + 1;
  state.attackChainTimer = 0.85;
  state.player.comboStep = state.attackChain;
  return state.attackChain;
}

function performAttack() {
  audio.unlock();
  if (state.phase === "intro") {
    state.phase = "combat";
    return;
  }
  if (state.phase !== "combat") return;

  const hero = HEROES[state.heroIdx];
  const w = WEAPONS[state.weaponKey];
  const dir = state.player.flip ? -1 : 1;
  const step = advanceComboStep();
  const comboStepMult = step === 1 ? 1.0 : step === 2 ? 1.25 : 1.75;
  const knockPush = step === 3 ? 320 : step === 2 ? 185 : 120;

  if (state.weaponKey !== "melee" && state.ammo > 0) {
    state.player.action = "shoot";
    const isPriscilaDouble = hero.id === "priscila" && step === 3;
    const heroMult = hero.id === "anderson" ? 1.5 : hero.id === "priscila" ? 1.25 : 1.0;
    audio.shot(state.weaponKey);

    state.projectiles.push({
      x: state.player.x + dir * 42,
      y: state.player.y - 68 + state.player.z,
      vx: dir * 740,
      life: 0.45,
      color: state.weaponKey === "shotgun" ? "#fb923c" : "#fde047"
    });

    if (isPriscilaDouble) {
      state.projectiles.push({
        x: state.player.x + dir * 42,
        y: state.player.y - 52 + state.player.z,
        vx: dir * 740,
        life: 0.45,
        color: "#38bdf8"
      });
      showBanner("TIRO DUPLO TÁTICO!", "#38bdf8", 0.7);
    }

    const hitCount = isPriscilaDouble ? 2 : 1;
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -25;
      if (inFront && Math.abs(e.x - state.player.x) <= w.range && Math.abs(e.y - state.player.y) <= 75) {
        registerHit(e, w.damage * heroMult * comboStepMult * hitCount, dir, 150 * step, knockPush);
      }
    });

    if (Number.isFinite(state.ammo)) {
      state.ammo -= 1;
      if (state.ammo <= 0) selectWeapon("melee");
    }
    state.player.animTimer = 0.26;
    return;
  }

  state.player.action = "attack";
  audio.hit();

  if (hero.id === "andressa") {
    const slashColor = step === 3 ? "#f43f5e" : "#fb7185";
    const reachX = step === 3 ? 175 : 145;
    const reachY = step === 3 ? 75 : 65;
    const dmg = w.damage * 1.35 * comboStepMult;
    state.player.x = Math.max(80, Math.min(1180, state.player.x + dir * (step === 3 ? 28 : 12)));
    addSlashArc(state.player.x + dir * 56, state.player.y - 68 + state.player.z, dir, slashColor, step, true);
    spawnBurst(state.player.x + dir * 64, state.player.y - 68 + state.player.z, slashColor, step === 3 ? 14 : 8);
    if (step === 3) {
      state.shakeTimer = 0.14;
      showBanner("CORTE FINAL DA NAVALHA!", "#fb7185", 0.75);
    }
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -30;
      if (inFront && Math.abs(e.x - state.player.x) <= reachX && Math.abs(e.y - state.player.y) <= reachY) {
        registerHit(e, dmg, dir, 130 * step, knockPush);
      }
    });
  } else if (hero.id === "adrielly") {
    const muayColor = step === 3 ? "#ec4899" : "#f472b6";
    const reachX = step === 3 ? 170 : 140;
    const reachY = step === 3 ? 78 : 66;
    const dmg = w.damage * 1.45 * comboStepMult;
    state.player.x = Math.max(80, Math.min(1180, state.player.x + dir * (step === 3 ? 32 : 14)));
    addSlashArc(state.player.x + dir * 54, state.player.y - 66 + state.player.z, dir, muayColor, step, false);
    spawnBurst(state.player.x + dir * 60, state.player.y - 66 + state.player.z, muayColor, step === 3 ? 15 : 9);
    if (step === 3) {
      state.shakeTimer = 0.15;
      showBanner("CHUTÃO ALTO MUAY THAI!", "#f472b6", 0.75);
    }
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -30;
      if (inFront && Math.abs(e.x - state.player.x) <= reachX && Math.abs(e.y - state.player.y) <= reachY) {
        registerHit(e, dmg, dir, 135 * step, knockPush + 40);
      }
    });
  } else if (hero.id === "priscila") {
    const dmg = w.damage * 1.6 * comboStepMult;
    addSlashArc(state.player.x + dir * 52, state.player.y - 68 + state.player.z, dir, "#38bdf8", step, false);
    spawnBurst(state.player.x + dir * 56, state.player.y - 68 + state.player.z, "#38bdf8", step === 3 ? 14 : 8);
    if (step === 3) showBanner("IMPACTO PESADO PRISCILA!", "#38bdf8", 0.75);
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -30;
      if (inFront && Math.abs(e.x - state.player.x) <= 145 && Math.abs(e.y - state.player.y) <= 68) {
        registerHit(e, dmg, dir, 125 * step, knockPush + 35);
      }
    });
  } else {
    const dmg = w.damage * comboStepMult;
    addSlashArc(state.player.x + dir * 50, state.player.y - 68 + state.player.z, dir, "#facc15", step, false);
    spawnBurst(state.player.x + dir * 54, state.player.y - 68 + state.player.z, "#facc15", step === 3 ? 12 : 7);
    if (step === 3) showBanner("COMBO 3x ANDERSON!", "#facc15", 0.75);
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -30;
      if (inFront && Math.abs(e.x - state.player.x) <= 135 && Math.abs(e.y - state.player.y) <= 65) {
        registerHit(e, dmg, dir, 110 * step, knockPush);
      }
    });
  }

  state.player.animTimer = step === 3 ? 0.32 : 0.25;
}

function performSpecial() {
  audio.unlock();
  if (state.phase === "intro") {
    state.phase = "combat";
    return;
  }
  if (state.phase !== "combat") return;

  const hero = HEROES[state.heroIdx];
  const relic = SPECIAL_RELICS[state.relicIdx];
  const dir = state.player.flip ? -1 : 1;
  state.player.action = "special";
  state.player.animTimer = 0.48;
  state.player.invulnTimer = Math.max(state.player.invulnTimer, 0.55);
  state.shakeTimer = 0.25;

  let dmg = 65;
  let color = "#a855f7";
  let label = hero.specialName.toUpperCase();

  if (relic?.id === "logan_2013") {
    audio.loganHorn();
    state.player.x = Math.max(100, Math.min(1160, state.player.x + dir * 165));
    color = "#38bdf8";
    dmg = 75;
    label = "LOGAN 2013 TURBO!";
  } else if (relic?.id === "chinelao") {
    audio.special();
    color = "#f97316";
    dmg = 70;
    label = "CHINELÃO SÔNICO!";
  } else {
    audio.special();
    if (hero.id === "andressa") {
      color = "#fb7185";
      dmg = 72;
    } else if (hero.id === "adrielly") {
      color = "#f472b6";
      dmg = 72;
    } else if (hero.id === "priscila") {
      color = "#38bdf8";
      dmg = 70;
    }
  }

  addSlashArc(state.player.x + dir * 64, state.player.y - 68 + state.player.z, dir, color, 3, hero.id === "andressa");
  spawnBurst(state.player.x + dir * 60, state.player.y - 65, color, 20);
  showBanner(label, color, 1.0);

  state.enemies.forEach((e) => {
    if (Math.abs(e.x - state.player.x) <= 290 && Math.abs(e.y - state.player.y) <= 95) {
      registerHit(e, dmg, dir, 250, 340);
    }
  });
}

function jump() {
  if (state.phase === "intro") {
    state.phase = "combat";
    return;
  }
  if (state.phase === "combat" && state.player.z === 0) {
    state.player.vz = -520;
  }
}

function restartGame() {
  state.stageIdx = 0;
  state.score = 0;
  state.combo = 0;
  state.attackChain = 0;
  state.player.comboStep = 0;
  state.player.hp = state.player.maxHp;
  state.player.x = 240;
  state.player.y = 540;
  state.player.z = 0;
  state.player.vz = 0;
  state.phase = "intro";
  selectWeapon(HEROES[state.heroIdx].defaultWeapon);
  initAssets();
}

function advanceFlow() {
  if (state.phase === "gameover") {
    restartGame();
    return;
  }
  if (state.phase === "intro") {
    state.phase = "combat";
  } else if (state.phase === "combat") {
    const nextId = STAGES[state.stageIdx].nextStageId;
    if (nextId) {
      audio.stageClear();
      state.phase = "transition";
    } else {
      audio.stageClear();
      state.phase = "victory";
    }
  } else if (state.phase === "transition") {
    const nextIdx = STAGES.findIndex((s) => s.id === STAGES[state.stageIdx].nextStageId);
    if (nextIdx >= 0) {
      state.stageIdx = nextIdx;
      state.phase = "intro";
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 25);
      state.player.x = 220;
      state.player.y = 550;
      initAssets();
    }
  }
}

function update(dt) {
  const hero = HEROES[state.heroIdx];
  const speedScale = (hero.stats?.speed || 75) / 75;
  let vx = 0, vy = 0;

  const left = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
  const right = state.keys.has("ArrowRight") || state.keys.has("KeyD");
  const up = state.keys.has("ArrowUp") || state.keys.has("KeyW");
  const down = state.keys.has("ArrowDown") || state.keys.has("KeyS");

  if (state.phase === "intro" && (left || right || up || down)) {
    state.phase = "combat";
  }

  if (left) {
    vx = -290 * speedScale;
    state.player.flip = true;
  }
  if (right) {
    vx = 290 * speedScale;
    state.player.flip = false;
  }
  if (up) vy = -180 * speedScale;
  if (down) vy = 180 * speedScale;

  state.player.isMoving = vx !== 0 || vy !== 0;

  if (state.phase === "combat") {
    state.player.x = Math.max(80, Math.min(1180, state.player.x + vx * dt));
    state.player.y = Math.max(460, Math.min(640, state.player.y + vy * dt));
    updateEnemies(state, dt, audio, handlePlayerHit);
  }

  if (state.player.z < 0 || state.player.vz < 0) {
    state.player.z += state.player.vz * dt;
    state.player.vz += 1400 * dt;
    if (state.player.z >= 0) {
      state.player.z = 0;
      state.player.vz = 0;
    }
  }

  if (state.player.animTimer > 0) {
    state.player.animTimer -= dt;
    if (state.player.animTimer <= 0) state.player.action = "idle";
  }
  if (state.player.invulnTimer > 0) state.player.invulnTimer -= dt;
  if (state.shakeTimer > 0) state.shakeTimer -= dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  if (state.attackChainTimer > 0) {
    state.attackChainTimer -= dt;
    if (state.attackChainTimer <= 0) {
      state.attackChain = 0;
      state.player.comboStep = 0;
    }
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  state.projectiles.forEach((pr) => {
    pr.x += pr.vx * dt;
    pr.life -= dt;
  });
  state.projectiles = state.projectiles.filter((pr) => pr.life > 0);

  state.slashEffects.forEach((sl) => {
    sl.life -= dt;
  });
  state.slashEffects = state.slashEffects.filter((sl) => sl.life > 0);

  state.particles.forEach((pt) => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.life -= dt;
  });
  state.particles = state.particles.filter((pt) => pt.life > 0);

  state.player.frame = Math.floor(performance.now() / (state.player.isMoving ? 110 : 180)) % 6;

  if (state.phase === "combat" && state.enemies.length === 0) {
    advanceFlow();
  }

  const stage = STAGES[state.stageIdx];
  const relic = SPECIAL_RELICS[state.relicIdx];
  const ammoLabel = Number.isFinite(state.ammo) ? ` (${state.ammo})` : "";
  const comboLabel = state.combo > 1 ? ` • ${state.combo}x COMBO` : "";
  const stepLabel = state.attackChain > 0 ? ` • HIT ${state.attackChain}/3` : "";
  document.getElementById("hudStage").textContent = `FASE ${stage.number}: ${stage.title}`;
  document.getElementById("hudHero").textContent = `${hero.name.toUpperCase()} • HP ${state.player.hp}% • ${WEAPONS[state.weaponKey].label}${ammoLabel} • ${relic.name}${stepLabel}`;
  document.getElementById("hudScore").textContent = `PONTOS: ${String(state.score).padStart(6, "0")}${comboLabel}`;
}

function drawPlayerAura(hero, px, py) {
  const accentMap = {
    anderson: "rgba(250, 204, 21, 0.22)",
    priscila: "rgba(56, 189, 248, 0.24)",
    andressa: "rgba(251, 113, 133, 0.28)",
    adrielly: "rgba(244, 114, 182, 0.28)"
  };
  ctx.save();
  ctx.fillStyle = accentMap[hero.id] || "rgba(56, 189, 248, 0.2)";
  ctx.beginPath();
  ctx.ellipse(state.player.x, py + 76, 48, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  const hero = HEROES[state.heroIdx];
  const walkBob = state.player.isMoving && state.player.z === 0 ? Math.abs(Math.sin(performance.now() * 0.014)) * 6 : 0;
  const px = state.player.x - 64;
  const py = state.player.y - 140 + state.player.z - walkBob;

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(state.player.x, state.player.y + 8, 42, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.player.invulnTimer > 0 && Math.floor(state.player.invulnTimer * 20) % 2 === 0) {
    return;
  }

  drawPlayerAura(hero, px, py);

  let drawn = false;
  if (hero.id === "anderson" && state.assets.andersonSheet) {
    const idx = state.player.action === "shoot" ? 2 : state.player.action === "special" ? 5 : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.andersonSheet, 3, 2, idx, px, py, 136, 150, state.player.flip);
  } else if (hero.id === "andressa" && state.assets.andressaSheet) {
    const idx = state.player.action === "attack" ? 2 : state.player.action === "special" ? 5 : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.andressaSheet, 3, 2, idx, px, py, 136, 150, state.player.flip);
  } else if ((hero.id === "priscila" || hero.id === "adrielly") && state.assets.familySheet) {
    const base = hero.rowOffset === 1 ? 4 : 0;
    const offset = state.player.action === "attack" || state.player.action === "shoot"
      ? 2
      : state.player.action === "special"
        ? 3
        : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.familySheet, 4, 2, base + offset, px, py, 136, 150, state.player.flip);
  }

  if (!drawn) {
    const fallbackColors = {
      anderson: "#facc15",
      priscila: "#38bdf8",
      andressa: "#fb7185",
      adrielly: "#f472b6"
    };
    ctx.fillStyle = fallbackColors[hero.id] || "#38bdf8";
    ctx.fillRect(px + 34, py + 24, 68, 110);
  }

  // Indicador visual claro de golpe ativo no corpo do personagem mesmo sem sprite recortado
  if (state.player.action === "attack" || state.player.action === "special") {
    const dir = state.player.flip ? -1 : 1;
    const accent = hero.id === "andressa" ? "#fb7185" : hero.id === "adrielly" ? "#f472b6" : hero.id === "priscila" ? "#38bdf8" : "#facc15";
    ctx.save();
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(state.player.x + dir * 56, py + 76, state.player.action === "special" ? 30 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawVisualHud(stage, hero, relic) {
  ctx.save();
  const barX = 24;
  const barY = 18;
  const barW = 240;
  const barH = 16;
  const hpRatio = Math.max(0, Math.min(1, state.player.hp / state.player.maxHp));

  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 26);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.strokeRect(barX - 4, barY - 4, barW + 8, barH + 26);

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = hpRatio > 0.35 ? "#22c55e" : "#ef4444";
  ctx.fillRect(barX, barY, barW * hpRatio, barH);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`${hero.name.toUpperCase()} • ${hero.tag.split("•")[1]?.trim() || "AÇÃO"}`, barX, barY + barH + 14);

  if (state.combo > 0 || state.attackChain > 0) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY + 42, 220, 28);
    ctx.fillStyle = state.attackChain === 3 ? "#fbbf24" : "#f472b6";
    ctx.font = "bold 13px system-ui";
    ctx.fillText(
      `COMBO ${state.combo}x  |  GOLPE ${Math.max(1, state.attackChain)}/3`,
      barX + 10,
      barY + 61
    );
  }

  const boss = state.enemies.find((e) => e.isBoss);
  if (boss && state.phase === "combat") {
    const bw = 360;
    const bh = 14;
    const bx = (canvas.width - bw) / 2;
    const by = 18;
    const bRatio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(bx - 6, by - 4, bw + 12, bh + 24);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 6, by - 4, bw + 12, bh + 24);

    ctx.fillStyle = "#334155";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(bx, by, bw * bRatio, bh);

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(`CHEFÃO: ${(boss.name || stage.bossName).toUpperCase()}`, bx, by + bh + 13);
  }

  if (state.bannerTimer > 0 && state.bannerText) {
    const alpha = Math.min(1, state.bannerTimer * 1.4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(9, 13, 22, 0.86)";
    ctx.fillRect(canvas.width / 2 - 210, 82, 420, 40);
    ctx.strokeStyle = state.bannerColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(canvas.width / 2 - 210, 82, 420, 40);
    ctx.fillStyle = state.bannerColor;
    ctx.font = "bold 17px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(state.bannerText, canvas.width / 2, 108);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(24, canvas.height - 46, 520, 26);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "12px system-ui";
  ctx.fillText(
    `Relíquia: ${relic.name} (R)  •  Armas: 1 Pistola / 2 Escopeta / 3 Fuzil  •  Golpe: Z/Espaço  •  Especial: X`,
    34,
    canvas.height - 29
  );
  ctx.restore();
}

function render() {
  const stage = STAGES[state.stageIdx];
  const hero = HEROES[state.heroIdx];
  const relic = SPECIAL_RELICS[state.relicIdx];

  ctx.save();
  if (state.shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (state.phase === "transition" && state.assets.transitionBg) {
    ctx.drawImage(state.assets.transitionBg, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(9, 13, 22, 0.65)";
    ctx.fillRect(0, canvas.height - 160, canvas.width, 160);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 24px system-ui";
    ctx.fillText(`TRANSIÇÃO DE ETAPA • ${stage.title}`, 48, canvas.height - 110);
    ctx.font = "18px system-ui";
    ctx.fillText(stage.transitionCaption, 48, canvas.height - 70);
    ctx.restore();
    return;
  }

  if (state.assets.stageBg) {
    ctx.drawImage(state.assets.stageBg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const renderables = [
    ...state.enemies.map((e) => ({ y: e.y, kind: "enemy", data: e })),
    { y: state.player.y, kind: "player", data: state.player }
  ].sort((a, b) => a.y - b.y);

  renderables.forEach((item) => {
    if (item.kind === "enemy") {
      const e = item.data;
      const w = e.isBoss ? 168 : 128;
      const h = e.isBoss ? 185 : 145;
      const sheet = e.isBoss ? state.assets.bossSheet : state.assets.enemySheet;
      const cols = e.isBoss ? 3 : 4;
      const rows = 2;
      const ok = drawGridFrame(ctx, sheet, cols, rows, e.frame, e.x - w / 2, e.y - h + 8, w, h, e.flip);
      if (!ok) {
        ctx.fillStyle = e.isBoss ? "#f59e0b" : "#ef4444";
        ctx.fillRect(e.x - 30, e.y - 90, 60, 90);
      }
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(e.x - 35, e.y - h - 8, 70, 8);
      ctx.fillStyle = e.isBoss ? "#f59e0b" : "#ef4444";
      ctx.fillRect(e.x - 35, e.y - h - 8, Math.max(0, (e.hp / e.maxHp) * 70), 8);
    } else {
      drawPlayer();
    }
  });

  state.slashEffects.forEach((sl) => {
    const ratio = Math.max(0, sl.life / sl.maxLife);
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(sl.dir, 1);
    ctx.rotate(sl.angle);
    ctx.globalAlpha = ratio;
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = sl.isAndressa ? (sl.step === 3 ? 9 : 6) : 5;
    ctx.beginPath();
    ctx.arc(0, 0, sl.step === 3 ? 46 : 34, -0.85, 0.85);
    ctx.stroke();
    if (sl.isAndressa) {
      ctx.beginPath();
      ctx.moveTo(-26, -18);
      ctx.lineTo(34, 18);
      ctx.stroke();
    }
    ctx.restore();
  });

  state.projectiles.forEach((pr) => {
    ctx.fillStyle = pr.color;
    ctx.fillRect(pr.x - 10, pr.y - 3, 20, 6);
  });

  state.particles.forEach((pt) => {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2.5));
    ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
    ctx.globalAlpha = 1;
  });

  drawVisualHud(stage, hero, relic);

  if (state.phase === "intro") {
    ctx.fillStyle = "rgba(9, 13, 22, 0.72)";
    ctx.fillRect(60, 120, canvas.width - 120, 150);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 28px system-ui";
    ctx.fillText(`ENTRADA • ${stage.title} (${stage.line})`, 90, 175);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "19px system-ui";
    ctx.fillText(stage.introText, 90, 220);
  } else if (state.phase === "victory") {
    ctx.fillStyle = "rgba(9, 13, 22, 0.82)";
    ctx.fillRect(120, 200, canvas.width - 240, 220);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 32px system-ui";
    ctx.fillText("CORREDOR CONCLUÍDO ATÉ A CENTRAL DO BRASIL!", 160, 275);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "22px system-ui";
    ctx.fillText(`Pontuação final: ${state.score} • Relíquia: ${SPECIAL_RELICS[state.relicIdx].name}`, 160, 330);
  } else if (state.phase === "gameover") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fillRect(140, 210, canvas.width - 280, 200);
    ctx.fillStyle = "#f87171";
    ctx.font = "bold 32px system-ui";
    ctx.fillText("A FAMÍLIA CAIU NA PLATAFORMA!", 180, 280);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "20px system-ui";
    ctx.fillText("Toque em AVANÇAR ou pressione Espaço para recomeçar.", 180, 335);
  }

  ctx.restore();
}

function bindTouchPad(selector, code) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const press = (e) => {
    e.preventDefault();
    audio.unlock();
    if (state.phase === "intro") state.phase = "combat";
    state.keys.add(code);
    btn.classList.add("active");
  };
  const release = () => {
    state.keys.delete(code);
    btn.classList.remove("active");
  };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("touchstart", press, { passive: false });
  ["pointerup", "pointerleave", "pointercancel", "touchend", "touchcancel"].forEach((ev) =>
    btn.addEventListener(ev, release)
  );
}

document.querySelectorAll(".t-btn[data-key]").forEach((btn) => {
  const k = btn.dataset.key;
  bindTouchPad(`.t-btn[data-key="${k}"]`, k);
});

const btnAttack = document.getElementById("btnAttack");
const btnSpecial = document.getElementById("btnSpecial");
const btnJump = document.getElementById("btnJump");

if (btnAttack) {
  btnAttack.addEventListener("pointerdown", (e) => { e.preventDefault(); performAttack(); });
  btnAttack.addEventListener("touchstart", (e) => { e.preventDefault(); performAttack(); }, { passive: false });
}
if (btnSpecial) {
  btnSpecial.addEventListener("pointerdown", (e) => { e.preventDefault(); performSpecial(); });
  btnSpecial.addEventListener("touchstart", (e) => { e.preventDefault(); performSpecial(); }, { passive: false });
}
if (btnJump) {
  btnJump.addEventListener("pointerdown", (e) => { e.preventDefault(); audio.unlock(); jump(); });
  btnJump.addEventListener("touchstart", (e) => { e.preventDefault(); audio.unlock(); jump(); }, { passive: false });
}

document.getElementById("btnChar")?.addEventListener("click", () => {
  state.heroIdx = (state.heroIdx + 1) % HEROES.length;
  selectWeapon(HEROES[state.heroIdx].defaultWeapon);
});
document.getElementById("btnAudio")?.addEventListener("click", (e) => {
  const muted = audio.toggleMute();
  e.target.textContent = muted ? "SOM: OFF" : "SOM: ON";
});
document.getElementById("btnSkip")?.addEventListener("click", () => advanceFlow());

window.addEventListener("keydown", (e) => {
  state.keys.add(e.code);
  if (e.code === "KeyZ" || e.code === "Space") {
    if (state.phase === "gameover") restartGame();
    else performAttack();
  }
  if (e.code === "KeyX") performSpecial();
  if (e.code === "KeyC") jump();
  if (e.code === "KeyR") cycleRelic();
  if (e.code === "Digit1") selectWeapon("pistol");
  if (e.code === "Digit2") selectWeapon("shotgun");
  if (e.code === "Digit3") selectWeapon("rifle");
});
window.addEventListener("keyup", (e) => state.keys.delete(e.code));

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("../sw.js").catch(() => {});
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

initAssets().then(() => requestAnimationFrame(loop));
