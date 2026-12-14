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
  shakeTimer: 0,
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
    isMoving: false
  },
  enemies: [],
  projectiles: [],
  particles: [],
  keys: new Set(),
  assets: {}
};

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
  state.particles = [];
}

function selectWeapon(key) {
  state.weaponKey = key;
  state.ammo = WEAPONS[key].ammo;
}

function cycleRelic() {
  state.relicIdx = (state.relicIdx + 1) % SPECIAL_RELICS.length;
  spawnBurst(state.player.x, state.player.y - 70, "#fbbf24", 10);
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

function registerHit(enemy, damage, dir, basePoints) {
  state.combo += 1;
  state.comboTimer = 2.2;
  const comboMult = 1 + Math.min(state.combo - 1, 10) * 0.1;
  enemy.hp -= Math.round(damage * comboMult);
  enemy.hurtTimer = 0.18;
  enemy.knockDir = dir;
  state.score += Math.round(basePoints * comboMult);
  spawnBurst(enemy.x, enemy.y - 65, enemy.isBoss ? "#fbbf24" : "#38bdf8", 7);
}

function handlePlayerHit(dmg, dir) {
  const p = state.player;
  if (p.invulnTimer > 0 || state.phase !== "combat") return;
  p.hp = Math.max(0, p.hp - dmg);
  p.invulnTimer = 0.65;
  p.x = Math.max(80, Math.min(1180, p.x - dir * 32));
  state.combo = 0;
  state.shakeTimer = 0.16;
  spawnBurst(p.x, p.y - 60, "#ef4444", 9);
  if (p.hp <= 0) {
    state.phase = "gameover";
  }
}

function performAttack() {
  audio.unlock();
  if (state.phase !== "combat") return;
  const hero = HEROES[state.heroIdx];
  const w = WEAPONS[state.weaponKey];
  const dir = state.player.flip ? -1 : 1;

  if (hero.id === "adrielly" && state.weaponKey === "melee") {
    state.player.action = "attack";
    audio.hit();
    spawnBurst(state.player.x + dir * 58, state.player.y - 66 + state.player.z, "#f472b6", 10);
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -25;
      if (inFront && Math.abs(e.x - state.player.x) <= 135 && Math.abs(e.y - state.player.y) <= 60) {
        registerHit(e, w.damage * 1.45, dir, 120);
      }
    });
    state.player.animTimer = 0.25;
    return;
  }

  if (state.weaponKey !== "melee" && state.ammo > 0) {
    state.player.action = "shoot";
    const mult = hero.id === "anderson" ? 1.5 : 1.0;
    audio.shot(state.weaponKey);

    state.projectiles.push({
      x: state.player.x + dir * 42,
      y: state.player.y - 68 + state.player.z,
      vx: dir * 720,
      life: 0.45,
      color: state.weaponKey === "shotgun" ? "#fb923c" : "#fde047"
    });

    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -20;
      if (inFront && Math.abs(e.x - state.player.x) <= w.range && Math.abs(e.y - state.player.y) <= 65) {
        registerHit(e, w.damage * mult, dir, 150);
      }
    });

    if (Number.isFinite(state.ammo)) {
      state.ammo -= 1;
      if (state.ammo <= 0) selectWeapon("melee");
    }
  } else {
    state.player.action = "attack";
    audio.hit();
    const strBonus = hero.id === "priscila" ? 1.6 : hero.id === "adrielly" ? 1.3 : 1.0;
    state.enemies.forEach((e) => {
      const inFront = (e.x - state.player.x) * dir >= -25;
      if (inFront && Math.abs(e.x - state.player.x) <= 120 && Math.abs(e.y - state.player.y) <= 55) {
        registerHit(e, w.damage * strBonus, dir, 100);
      }
    });
  }
  state.player.animTimer = 0.25;
}

function performSpecial() {
  audio.unlock();
  if (state.phase !== "combat") return;
  const relic = SPECIAL_RELICS[state.relicIdx];
  const dir = state.player.flip ? -1 : 1;
  state.player.action = "special";
  state.player.animTimer = 0.48;
  state.player.invulnTimer = Math.max(state.player.invulnTimer, 0.5);
  state.shakeTimer = 0.25;

  if (relic?.id === "logan_2013") {
    audio.loganHorn();
    state.player.x = Math.max(100, Math.min(1160, state.player.x + dir * 150));
  } else {
    audio.special();
  }

  const color = relic?.id === "logan_2013" ? "#38bdf8" : relic?.id === "chinelao" ? "#f97316" : "#a855f7";
  spawnBurst(state.player.x + dir * 60, state.player.y - 65, color, 18);

  state.enemies.forEach((e) => {
    if (Math.abs(e.x - state.player.x) <= 280 && Math.abs(e.y - state.player.y) <= 95) {
      registerHit(e, 60, dir, 250);
    }
  });
}

function jump() {
  if (state.phase === "combat" && state.player.z === 0) {
    state.player.vz = -520;
  }
}

function restartGame() {
  state.stageIdx = 0;
  state.score = 0;
  state.combo = 0;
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
  const speedScale = hero.stats.speed / 75;
  let vx = 0, vy = 0;

  const left = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
  const right = state.keys.has("ArrowRight") || state.keys.has("KeyD");
  const up = state.keys.has("ArrowUp") || state.keys.has("KeyW");
  const down = state.keys.has("ArrowDown") || state.keys.has("KeyS");

  if (left) {
    vx = -260 * speedScale;
    state.player.flip = true;
  }
  if (right) {
    vx = 260 * speedScale;
    state.player.flip = false;
  }
  if (up) vy = -165 * speedScale;
  if (down) vy = 165 * speedScale;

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

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  state.projectiles.forEach((pr) => {
    pr.x += pr.vx * dt;
    pr.life -= dt;
  });
  state.projectiles = state.projectiles.filter((pr) => pr.life > 0);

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
  document.getElementById("hudStage").textContent = `FASE ${stage.number}: ${stage.title}`;
  document.getElementById("hudHero").textContent = `${hero.name.toUpperCase()} • HP ${state.player.hp}% • ${WEAPONS[state.weaponKey].label}${ammoLabel} • ${relic.name}`;
  document.getElementById("hudScore").textContent = `PONTOS: ${String(state.score).padStart(6, "0")}${comboLabel}`;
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
    ctx.fillStyle = hero.id === "adrielly" ? "#f472b6" : "#38bdf8";
    ctx.fillRect(px + 34, py + 24, 68, 110);
  }

  if (state.player.action === "attack") {
    const dir = state.player.flip ? -1 : 1;
    ctx.fillStyle = hero.id === "adrielly" ? "rgba(244, 114, 182, 0.72)" : "rgba(250, 204, 21, 0.65)";
    ctx.beginPath();
    ctx.arc(state.player.x + dir * 56, py + 74, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  const stage = STAGES[state.stageIdx];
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

document.querySelectorAll(".t-btn[data-key]").forEach((btn) => {
  const k = btn.dataset.key;
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); audio.unlock(); state.keys.add(k); btn.classList.add("active"); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
    btn.addEventListener(ev, () => { state.keys.delete(k); btn.classList.remove("active"); })
  );
});
document.getElementById("btnAttack").addEventListener("pointerdown", (e) => { e.preventDefault(); performAttack(); });
document.getElementById("btnSpecial").addEventListener("pointerdown", (e) => { e.preventDefault(); performSpecial(); });
document.getElementById("btnJump").addEventListener("pointerdown", (e) => { e.preventDefault(); audio.unlock(); jump(); });
document.getElementById("btnChar").addEventListener("click", () => {
  state.heroIdx = (state.heroIdx + 1) % HEROES.length;
  selectWeapon(HEROES[state.heroIdx].defaultWeapon);
});
document.getElementById("btnAudio").addEventListener("click", (e) => {
  const muted = audio.toggleMute();
  e.target.textContent = muted ? "SOM: OFF" : "SOM: ON";
});
document.getElementById("btnSkip").addEventListener("click", () => advanceFlow());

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
