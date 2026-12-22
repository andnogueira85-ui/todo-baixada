// src/engine/main.js — ToDo Baixada (v2.3.1)
import { STAGES } from "../stages/stagesConfig.js";
import { SpriteLoader, loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ScrollingStage } from "./scrollingStage.js";
import { updateEnemies } from "./enemyAI.js";
import { HEROES, WEAPONS } from "./roster.js";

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

const state = {
  stageIndex: 0,
  waveIndex: 0,
  waveSpawned: false,
  showGoArrow: false,
  stageClearTimer: 0,
  weaponOrder: ["pistol", "shotgun", "rifle", "melee"],
  weaponIndex: 0,
  stickVec: { x: 0, y: 0 },
  assets: {
    playerSheet: null,
    enemySheet: null,
    autoridadesSheet: null,
    bossSheet: null,
    stageBgs: {},
  },
  player: {
    heroId: HEROES[0].id,
    x: 180,
    y: 550,
    z: 0,
    vz: 0,
    w: 112,
    h: 150,
    hp: 100,
    maxHp: 100,
    facing: 1,
    animTime: 0,
    attackTimer: 0,
    invulnTimer: 0,
    speedX: 290,
    speedY: 195,
  },
  enemies: [],
  keys: new Set(),
  lastTime: 0,
};

function sortEntitiesByDepth(list) {
  return [...list].sort((a, b) => (a.y || 0) - (b.y || 0));
}

function getHud() {
  const stageEl = document.getElementById("hud-stage");
  const infoEl = document.getElementById("hud-info");
  const stage = STAGES[state.stageIndex];
  const weapon = WEAPONS[state.weaponOrder[state.weaponIndex]] || WEAPONS.melee;
  if (stageEl && stage) {
    stageEl.textContent = `TODO BAIXADA — ${(stage.title || stage.name || stage.id).toUpperCase()}`;
  }
  if (infoEl) {
    infoEl.textContent = `1P: ANDERSON • ARMA: ${weapon.name.toUpperCase()} • HP: ${Math.max(0, state.player.hp)}`;
  }
}

function triggerPlayerAttack() {
  const p = state.player;
  if (p.attackTimer > 0) return;
  const weapon = WEAPONS[state.weaponOrder[state.weaponIndex]] || WEAPONS.melee;
  p.attackTimer = weapon.cooldown || 0.24;

  const reachX = Math.max(115, weapon.range * 0.25);
  const reachY = 58;

  for (const e of state.enemies) {
    const dx = e.x - p.x;
    const dy = Math.abs(e.y - p.y);
    const inFront =
      (p.facing > 0 && dx >= -20 && dx <= reachX) ||
      (p.facing < 0 && dx <= 20 && dx >= -reachX);
    if (inFront && dy <= reachY) {
      e.hp -= weapon.dmg || 24;
      e.hurtTimer = 0.22;
      e.knockDir = p.facing;
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function triggerPlayerJump() {
  if (state.player.z === 0) state.player.vz = -540;
}

function cycleWeapon() {
  state.weaponIndex = (state.weaponIndex + 1) % state.weaponOrder.length;
  getHud();
}

function bindStick() {
  const zone = document.getElementById("stick-zone");
  const knob = document.getElementById("stick-knob");
  if (!zone || !knob) return;

  const maxR = 38;
  let activeId = null;

  const updateKnob = (clientX, clientY) => {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    state.stickVec.x = Math.abs(dx) > 6 ? dx / maxR : 0;
    state.stickVec.y = Math.abs(dy) > 6 ? dy / maxR : 0;
  };

  zone.addEventListener("pointerdown", (e) => {
    activeId = e.pointerId;
    zone.setPointerCapture(activeId);
    updateKnob(e.clientX, e.clientY);
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activeId) return;
    updateKnob(e.clientX, e.clientY);
  });
  const reset = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    knob.style.transform = "translate(0px, 0px)";
    state.stickVec.x = 0;
    state.stickVec.y = 0;
  };
  zone.addEventListener("pointerup", reset);
  zone.addEventListener("pointercancel", reset);
}

function bindControls() {
  window.addEventListener("keydown", (e) => {
    state.keys.add(e.code);
    if (e.code === "KeyJ" || e.code === "Space") triggerPlayerAttack();
    if (e.code === "KeyK" || (e.code === "KeyA" && e.shiftKey)) triggerPlayerJump();
    if (e.code === "KeyE") cycleWeapon();
  });
  window.addEventListener("keyup", (e) => state.keys.delete(e.code));

  const btnX = document.getElementById("btn-x");
  const btnY = document.getElementById("btn-y");
  const btnA = document.getElementById("btn-a");
  const btnB = document.getElementById("btn-b");
  const btnArma = document.getElementById("btn-arma");

  btnX?.addEventListener("pointerdown", () => triggerPlayerAttack());
  btnY?.addEventListener("pointerdown", () => triggerPlayerAttack());
  btnA?.addEventListener("pointerdown", () => triggerPlayerJump());
  btnB?.addEventListener("pointerdown", () => triggerPlayerAttack());
  btnArma?.addEventListener("pointerdown", () => cycleWeapon());

  bindStick();
}

async function initAssets() {
  try {
    spriteLoader = await SpriteLoader.fromManifestUrl("../assets/manifest.assets.json");
  } catch (err) {
    console.warn("SpriteLoader fallback:", err);
    spriteLoader = null;
  }

  state.assets.playerSheet =
    spriteLoader?.heroSlices?.get("andersao")?.source ||
    (await loadKeyedImage("../assets/sprites/sprite_anderson.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.enemySheet =
    spriteLoader?.keyedCache?.get("key:../assets/sprites/sprite_inimigos_baixada.jpg:enemies") ||
    (await loadKeyedImage("../assets/sprites/sprite_inimigos_baixada.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.autoridadesSheet =
    spriteLoader?.keyedCache?.get("key:../assets/sprites/sprite_inimigos_autoridades.jpg:enemiesAuthorities") ||
    (await loadKeyedImage("../assets/sprites/sprite_inimigos_autoridades.jpg", { r: 255, g: 0, b: 255 }, 56));
  state.assets.bossSheet =
    spriteLoader?.keyedCache?.get("key:../assets/sprites/sprite_chefoes_estacoes.jpg:bosses") ||
    (await loadKeyedImage("../assets/sprites/sprite_chefoes_estacoes.jpg", { r: 255, g: 0, b: 255 }, 56));

  for (const st of STAGES || []) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = st.backgroundPath;
    state.assets.stageBgs[st.id] = img;
  }
}

function loadStage(index) {
  if (!STAGES || !STAGES.length) return;
  state.stageIndex = Math.max(0, Math.min(STAGES.length - 1, index));
  const stage = STAGES[state.stageIndex];
  state.waveIndex = 0;
  state.waveSpawned = false;
  state.showGoArrow = false;
  state.stageClearTimer = 0;
  state.enemies = [];
  state.player.x = 160;
  state.player.y = 550;
  state.player.z = 0;
  state.player.vz = 0;

  const bgImg = state.assets.stageBgs[stage.id] || null;
  stageScroll.setStageConfig({ bounds: { worldWidth: 3200 } }, bgImg);
  getHud();
}

function spawnWave(wave) {
  state.waveSpawned = true;
  state.showGoArrow = false;
  stageScroll.lockCameraAt(Math.max(0, wave.lockX - 380));
  state.enemies = (wave.enemies || []).map((def, i) => ({
    id: `${state.waveIndex}_${i}`,
    name: def.name,
    x: wave.lockX + 340 + i * 115,
    y: def.y || 550,
    w: def.isBoss ? 140 : 112,
    h: def.isBoss ? 185 : 150,
    hp: def.hp || 80,
    maxHp: def.hp || 80,
    isBoss: Boolean(def.isBoss),
    sheet: def.sheet || "enemy",
    facing: -1,
    animTime: Math.random() * 2,
    hurtTimer: 0,
    attackCooldown: 0.9 + Math.random() * 0.8,
  }));
}

function update(dt) {
  const p = state.player;
  const stage = STAGES?.[state.stageIndex];
  const currentWave = stage?.waves?.[state.waveIndex];

  let mx = state.stickVec.x;
  let my = state.stickVec.y;
  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) mx -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) mx += 1;
  if (state.keys.has("ArrowUp") || state.keys.has("KeyW")) my -= 1;
  if (state.keys.has("ArrowDown") || state.keys.has("KeyS")) my += 1;
  mx = Math.max(-1, Math.min(1, mx));
  my = Math.max(-1, Math.min(1, my));

  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  p.x = Math.max(80, Math.min(3120, p.x + mx * p.speedX * dt));
  p.y = Math.max(450, Math.min(655, p.y + my * p.speedY * dt));

  if (p.z < 0 || p.vz !== 0) {
    p.z += p.vz * dt;
    p.vz += 1500 * dt;
    if (p.z >= 0) {
      p.z = 0;
      p.vz = 0;
    }
  }
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.animTime += dt;

  if (currentWave && !state.waveSpawned && p.x >= currentWave.lockX - 180) {
    spawnWave(currentWave);
  }

  updateEnemies(state, dt, null, (dmg) => {
    if (p.invulnTimer > 0) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.65;
    getHud();
  });

  if (state.waveSpawned && state.enemies.length === 0) {
    stageScroll.unlockCamera();
    state.showGoArrow = true;
    state.waveSpawned = false;
    state.waveIndex += 1;
    if (stage && state.waveIndex >= (stage.waves?.length || 0)) {
      state.stageClearTimer = 2.0;
    }
  }

  if (state.stageClearTimer > 0) {
    state.stageClearTimer -= dt;
    if (state.stageClearTimer <= 0 && state.stageIndex + 1 < STAGES.length) {
      loadStage(state.stageIndex + 1);
    }
  }

  stageScroll.update(p.x, dt);
}

function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
  stageScroll.drawBackground(ctx, 0.85);

  const camX = stageScroll.cameraX;
  const entities = sortEntitiesByDepth([{ ...state.player, isPlayer: true }, ...state.enemies]);

  for (const ent of entities) {
    const sx = Math.round(ent.x - camX - ent.w / 2);
    const sy = Math.round(ent.y + (ent.z || 0) - ent.h);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(ent.x - camX, ent.y - 6, ent.w * 0.32, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const sheet = ent.isPlayer
      ? state.assets.playerSheet
      : ent.isBoss
      ? state.assets.bossSheet
      : ent.sheet === "autoridades"
      ? state.assets.autoridadesSheet || state.assets.enemySheet
      : state.assets.enemySheet;

    if (sheet) {
      const frame = Math.floor((ent.animTime || 0) * 6) % 4;
      drawGridFrame(ctx, sheet, 3, 2, frame, sx, sy, ent.w, ent.h, ent.facing < 0);
    } else {
      ctx.fillStyle = ent.isPlayer ? "#fbbf24" : ent.isBoss ? "#dc2626" : "#38bdf8";
      ctx.fillRect(sx, sy, ent.w, ent.h);
    }
  }

  if (state.showGoArrow) {
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 42px Courier New, monospace";
    ctx.fillText("GO ->", VIRTUAL_W - 180, 120);
  }
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - (state.lastTime || ts)) / 1000);
  state.lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

async function boot() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("../sw.js").catch(() => {});
  }
  bindControls();
  await initAssets();
  loadStage(0);
  requestAnimationFrame(loop);
}

boot();
