// main.js — Loop principal do ToDo Baixada (Plugado em spriteLoader, scrollingStage e stagesConfig)
import { STAGES } from "../stages/stagesConfig.js";
import { SpriteLoader, loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ScrollingStage } from "./scrollingStage.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;

const VIRTUAL_W = 1280;
const VIRTUAL_H = 720;
if (canvas) {
  canvas.width = VIRTUAL_W;
  canvas.height = VIRTUAL_H;
}

const stageScroll = new ScrollingStage(VIRTUAL_W, VIRTUAL_H);
let spriteLoader = null;

function sortEntitiesByDepth(list) {
  return [...list].sort((a, b) => (a.y || 0) - (b.y || 0));
}

const state = {
  stageIndex: 0,
  waveIndex: 0,
  waveSpawned: false,
  waveCleared: false,
  showGoArrow: false,
  assets: {
    playerSheet: null,
    enemySheet: null,
    bossSheet: null,
    autoridadesSheet: null,
    stageBgs: {},
  },
  player: {
    x: 180,
    y: 550,
    vx: 0,
    vy: 0,
    w: 112,
    h: 150,
    hp: 100,
    maxHp: 100,
    facing: 1,
    animTime: 0,
    attackTimer: 0,
    hitTimer: 0,
    invulnTimer: 0,
    speedX: 290,
    speedY: 195,
  },
  enemies: [],
  keys: new Set(),
  lastTime: 0,
};

// Controles de teclado
window.addEventListener("keydown", (e) => {
  state.keys.add(e.code);
  if ((e.code === "KeyJ" || e.code === "Space") && state.player.attackTimer <= 0) {
    triggerPlayerAttack();
  }
});
window.addEventListener("keyup", (e) => state.keys.delete(e.code));

async function initAssets() {
  try {
    spriteLoader = await SpriteLoader.fromManifestUrl("../assets/manifest.assets.json");
  } catch (_) {
    spriteLoader = null;
  }

  state.assets.playerSheet =
    spriteLoader?.heroSlices?.get("andersao")?.source ||
    (await loadKeyedImage("../assets/sprites/sprite_anderson.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.enemySheet =
    spriteLoader?.keyedCache?.get("key:./assets/sprites/sprite_inimigos_baixada.jpg:enemies") ||
    (await loadKeyedImage("../assets/sprites/sprite_inimigos_baixada.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.bossSheet =
    spriteLoader?.keyedCache?.get("key:./assets/sprites/sprite_chefoes_estacoes.jpg:bosses") ||
    (await loadKeyedImage("../assets/sprites/sprite_chefoes_estacoes.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.autoridadesSheet =
    spriteLoader?.keyedCache?.get("key:./assets/sprites/sprite_inimigos_autoridades.jpg:enemiesAuthorities") ||
    (await loadKeyedImage("../assets/sprites/sprite_inimigos_autoridades.jpg", { r: 255, g: 0, b: 255 }, 56));

  // Pré-carrega os cenários de todas as fases
  for (const st of STAGES) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = st.backgroundPath;
    state.assets.stageBgs[st.id] = img;
  }
}

function loadStage(index) {
  state.stageIndex = Math.max(0, Math.min(STAGES.length - 1, index));
  const stage = STAGES[state.stageIndex];
  state.waveIndex = 0;
  state.waveSpawned = false;
  state.waveCleared = false;
  state.showGoArrow = false;
  state.enemies = [];
  state.player.x = 160;
  state.player.y = 550;

  const bgImg = state.assets.stageBgs[stage.id] || null;
  stageScroll.setStageConfig({ bounds: { worldWidth: 3200 } }, bgImg);
}

function spawnWave(wave) {
  state.waveSpawned = true;
  state.showGoArrow = false;
  stageScroll.lockCameraAt(Math.max(0, wave.lockX - 380));

  state.enemies = wave.enemies.map((def, i) => ({
    id: `${state.waveIndex}_${i}`,
    name: def.name,
    x: wave.lockX + 340 + i * 115,
    y: def.y || 550,
    w: def.isBoss ? 140 : 112,
    h: def.isBoss ? 185 : 150,
    hp: def.hp,
    maxHp: def.hp,
    isBoss: Boolean(def.isBoss),
    sheet: def.sheet || "enemy",
    rowOffset: def.rowOffset || 0,
    facing: -1,
    animTime: Math.random() * 2,
    hitTimer: 0,
    attackCooldown: 0.9 + Math.random() * 0.8,
  }));
}

function triggerPlayerAttack() {
  const p = state.player;
  p.attackTimer = 0.28;
  const reachX = 115;
  const reachY = 58;

  for (const e of state.enemies) {
    const dx = e.x - p.x;
    const dy = Math.abs(e.y - p.y);
    const inFront = (p.facing > 0 && dx >= -20 && dx <= reachX) || (p.facing < 0 && dx <= 20 && dx >= -reachX);
    if (inFront && dy <= reachY) {
      e.hp -= 24;
      e.hitTimer = 0.22;
      e.x += p.facing * 24;
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function update(dt) {
  const p = state.player;
  const stage = STAGES[state.stageIndex];
  const currentWave = stage.waves[state.waveIndex];

  // Movimento do jogador
  let mx = 0;
  let my = 0;
  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) mx -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) mx += 1;
  if (state.keys.has("ArrowUp") || state.keys.has("KeyW")) my -= 1;
  if (state.keys.has("ArrowDown") || state.keys.has("KeyS")) my += 1;

  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  p.x += mx * p.speedX * dt;
  p.y += my * p.speedY * dt;

  // Limites verticais da pista caminhável e horizontais da câmera
  p.y = Math.max(455, Math.min(675, p.y));
  const minX = stageScroll.cameraLocked ? stageScroll.lockMinX + 40 : 40;
  const maxX = stageScroll.cameraLocked
    ? stageScroll.lockMinX + VIRTUAL_W - 60
    : stageScroll.worldWidth - 60;
  p.x = Math.max(minX, Math.min(maxX, p.x));

  if (mx !== 0 || my !== 0) p.animTime += dt * 7;
  if (p.attackTimer > 0) p.attackTimer -= dt;
  if (p.hitTimer > 0) p.hitTimer -= dt;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;

  // Gatilho de onda
  if (currentWave && !state.waveSpawned && p.x >= currentWave.lockX) {
    spawnWave(currentWave);
  }

  // Atualiza inimigos
  for (const e of state.enemies) {
    if (e.hitTimer > 0) {
      e.hitTimer -= dt;
      continue;
    }
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    e.facing = dx >= 0 ? 1 : -1;

    if (dist > 82) {
      const spd = e.isBoss ? 105 : 120;
      e.x += (dx / dist) * spd * dt;
      e.y += (dy / dist) * (spd * 0.72) * dt;
      e.animTime += dt * 5;
    } else {
      e.attackCooldown -= dt;
      if (e.attackCooldown <= 0 && p.invulnTimer <= 0) {
        p.hp = Math.max(0, p.hp - (e.isBoss ? 12 : 7));
        p.hitTimer = 0.22;
        p.invulnTimer = 0.6;
        e.attackCooldown = e.isBoss ? 1.0 : 1.35;
      }
    }
  }

  // Checa se onda foi limpa
  if (state.waveSpawned && state.enemies.length === 0) {
    state.waveSpawned = false;
    state.waveIndex += 1;
    stageScroll.unlockCamera();
    if (state.waveIndex < stage.waves.length) {
      state.showGoArrow = true;
    } else if (state.stageIndex + 1 < STAGES.length) {
      loadStage(state.stageIndex + 1);
    } else {
      state.waveCleared = true;
    }
  }

  stageScroll.update(p.x, dt);
}

function drawCombat() {
  if (!ctx) return;
  stageScroll.drawBackground(ctx, 0.85);

  const entities = sortEntitiesByDepth([
    { type: "player", y: state.player.y, ref: state.player },
    ...state.enemies.map((enemy) => ({ type: "enemy", y: enemy.y, enemy })),
  ]);

  for (const item of entities) {
    if (item.type === "player") {
      const p = item.ref;
      const drawX = p.x - stageScroll.cameraX - p.w * 0.5;
      const drawY = p.y - p.h;
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(drawX + p.w * 0.5, p.y - 6, 36, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      const frame = p.hitTimer > 0 ? 3 : p.attackTimer > 0 ? 2 : Math.floor(p.animTime) % 2;
      if (!drawGridFrame(ctx, state.assets.playerSheet, 4, 2, frame, drawX, drawY, p.w, p.h, p.facing < 0)) {
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(drawX + 20, drawY + 20, p.w - 40, p.h - 24);
      }
    } else {
      const e = item.enemy;
      const drawX = e.x - stageScroll.cameraX - e.w * 0.5;
      const drawY = e.y - e.h;

      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(drawX + e.w * 0.5, e.y - 6, e.isBoss ? 44 : 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      const isAutoridade = e.sheet === "autoridades";
      const sheet = e.isBoss
        ? (state.assets.bossSheet || state.assets.enemySheet)
        : isAutoridade
          ? (state.assets.autoridadesSheet || state.assets.enemySheet)
          : state.assets.enemySheet;
      const enemyCfg = isAutoridade
        ? { cols: 4, rows: 2, rowOffset: e.rowOffset || 0 }
        : { cols: 3, rows: 2, rowOffset: 0 };

      const colFrame = e.hitTimer > 0 ? Math.min(3, enemyCfg.cols - 1) : Math.floor(e.animTime) % 2;
      const frameIndex = enemyCfg.rowOffset * enemyCfg.cols + colFrame;

      if (!drawGridFrame(ctx, sheet, enemyCfg.cols, enemyCfg.rows, frameIndex, drawX, drawY, e.w, e.h, e.facing < 0)) {
        ctx.fillStyle = e.isBoss ? "#a855f7" : isAutoridade ? "#2563eb" : "#f59e0b";
        ctx.fillRect(drawX + 18, drawY + 20, e.w - 36, e.h - 24);
      }

      const bw = 64;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(drawX + (e.w - bw) * 0.5, drawY - 12, bw, 7);
      ctx.fillStyle = e.isBoss ? "#ef4444" : "#22c55e";
      ctx.fillRect(drawX + (e.w - bw) * 0.5, drawY - 12, bw * ratio, 7);
    }
  }

  const stage = STAGES[state.stageIndex];
  ctx.fillStyle = "rgba(15,23,42,0.72)";
  ctx.fillRect(20, 16, 420, 58);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 20px monospace";
  ctx.fillText(`FASE ${stage.number}: ${stage.title}`, 34, 42);
  ctx.font = "14px monospace";
  ctx.fillStyle = "#fde047";
  ctx.fillText(`HP: ${state.player.hp}/${state.player.maxHp} | ONDA ${Math.min(state.waveIndex + 1, stage.waves.length)}/${stage.waves.length}`, 34, 62);

  if (state.showGoArrow) {
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 40px monospace";
    ctx.fillText("AVANCE ➔", VIRTUAL_W - 250, 96);
  }
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0.016);
  state.lastTime = timestamp;
  update(dt);
  drawCombat();
  requestAnimationFrame(loop);
}

(async () => {
  await initAssets();
  loadStage(0);
  requestAnimationFrame(loop);
})();
