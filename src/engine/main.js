import { HEROES, WEAPONS as IMPORTED_WEAPONS, SPECIAL_RELICS as IMPORTED_RELICS } from "./roster.js";
import { STAGES } from "../stages/stagesConfig.js";
import { loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ArcadeAudio } from "../audio/soundEngine.js";
import { updateEnemies as externalUpdateEnemies } from "./enemyAI.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const audio = new ArcadeAudio();

// -------------------------------------------------
//  CONSTANTES DE MUNDO
// -------------------------------------------------
const Z_LANE_MIN = 450;
const Z_LANE_MAX = 655;
const Z_HIT_TOLERANCE = 38;
const GRAVITY = 1650;
const WORLD_WIDTH = 2560;

// -------------------------------------------------
//  LORE + DADOS DE JOGO
// -------------------------------------------------
const HERO_LORE = {
  anderson: "Cabelo baixo com dreads/twists, óculos nerd, cavanhaque longo, camisa branca dobrada, calça marfim, sapato marrom, mochila de notebook e Havaianas. Arma 100%.",
  priscila: "Visual Lara Croft negra com tranças longas e coldres táticos. Força 100%, Velocidade 80%, Agilidade 80%.",
  andressa: "Estética Barbie negra estilosa, cabelo longo liso escuro e visual rosa. Tesoura profissional e navalha de barbeiro.",
  adrielly: "Estatura menor, pele mais clara, óculos, blusa rosa e jeans. Faixas de Muay Thai e enciclopédias pesadas."
};

const TITLE_MENU_ITEMS = ["GAME START", "HERO SELECT", "OPTION MODE"];
const DIFFICULTIES = [
  { id: "normal", label: "NORMAL", hpMult: 1.0, dmgMult: 1.0 },
  { id: "hard",   label: "DIFÍCIL", hpMult: 1.35, dmgMult: 1.25 },
  { id: "arcade", label: "ARCADE",  hpMult: 1.7,  dmgMult: 1.5 }
];

const COMBO_RANKS = [
  { min: 0,  label: "",         color: "#94a3b8" },
  { min: 5,  label: "NICE!",    color: "#38bdf8" },
  { min: 10, label: "GREAT!",   color: "#4ade80" },
  { min: 18, label: "AWESOME!", color: "#fbbf24" },
  { min: 28, label: "SUPER!",   color: "#f97316" },
  { min: 40, label: "ULTRA!",   color: "#ef4444" },
  { min: 55, label: "LEGEND!",  color: "#e879f9" }
];

// Ranking de clear de estágio (S/A/B/C)
const CLEAR_RANKS = [
  { id: "S", minScore: 0.88, color: "#fef08a", bonus: 5000, label: "RANK S — PERFEITO" },
  { id: "A", minScore: 0.72, color: "#4ade80", bonus: 2500, label: "RANK A — ÓTIMO" },
  { id: "B", minScore: 0.50, color: "#38bdf8", bonus: 1000, label: "RANK B — BOM" },
  { id: "C", minScore: 0.00, color: "#94a3b8", bonus: 300,  label: "RANK C — CLEAR" }
];

// -------------------------------------------------
//  FALLBACK WEAPONS + RELICS (caso roster.js não tenha tudo)
// -------------------------------------------------
const FALLBACK_WEAPONS = {
  pistol:  { name: "Pistola Logan",   dmg: 28, speed: 760, spread: 0.70, ammoCost: 1, spread: 0,     color: "#fbbf24", spread: 0 },
  shotgun: { name: "Espingarda",      dmg: 36, speed: 620, life: 0.55, ammoCost: 2, spread: 0.12, color: "#fb923c", spread: 2 },
  smg:     { name: "SMG Baixada",     dmg: 16, speed: 920, life: 0.45, ammoCost: 1, spread: 0,     color: "#a3e635", spread: 0 },
  rifle:   { name: "Rifle Supervia",  dmg: 44, speed: 980, life: 0.80, ammoCost: 1, cooldown: 0.18, color: "#f87171", spread: 0 }
};

const FALLBACK_RELICS = {
  cafe_expresso:  { name: "Café Expresso",   duration: 8,  effect: "speed",   value: 1.35, color: "#92400e", desc: "Velocidade +35%" },
  biblia_pesada:  { name: "Bíblia Pesada",   duration: 10, effect: "damage",  value: 1.40, color: "#1e3a8a", desc: "Dano +40%" },
  chinelo_havaianas: { name: "Chinelo Havaianas", duration: 7, effect: "invuln", value: 0,    color: "#f472b6", desc: "Invulnerável" },
  notebook_gamer: { name: "Notebook Gamer",  duration: 9,  effect: "sp_regen",value: 3.0,  color: "#22c55e", desc: "SP x3" }
};

const WEAPONS = (IMPORTED_WEAPONS && Object.keys(IMPORTED_WEAPONS).length > 0)
  ? IMPORTED_WEAPONS
  : FALLBACK_WEAPONS;

const SPECIAL_RELICS = (IMPORTED_RELICS && Object.keys(IMPORTED_RELICS).length > 0)
  ? IMPORTED_RELICS
  : FALLBACK_RELICS;

const WEAPON_KEYS = Object.keys(WEAPONS);
const RELIC_KEYS = Object.keys(SPECIAL_RELICS);

// -------------------------------------------------
//  ANIMAÇÃO POR AÇÃO (frame mapping 16-bit)
// -------------------------------------------------
// Cada ação usa um range de frames dentro do spritesheet (cols x rows)
const ACTION_FRAMES = {
  idle:     { start: 0, count: 2, speed: 0.22 },
  walk:     { start: 2, count: 4, speed: 0.11 },
  jump:     { start: 1, count: 1, speed: 0.20 },
  combo:    { start: 0, count: 3, speed: 0.08 },
  signature:{ start: 3, count: 2, speed: 0.10 },
  special:  { start: 4, count: 2, speed: 0.09 },
  hurt:     { start: 5, count: 1, speed: 0.15 }
};

// -------------------------------------------------
//  ESTADO GLOBAL
// -------------------------------------------------
const state = {
  phase: "title",
  titleCursor: 0,
  optionCursor: 0,
  difficultyIdx: 0,
  stageIdx: 0,
  heroIdx: 0,
  score: 0,
  highScore: 0,
  weaponKey: "pistol",
  ammo: 24,
  maxAmmo: 48,
  combo: 0,
  comboTimer: 0,
  maxCombo: 0,
  kills: 0,
  zoomProgress: 0,
  cameraX: 0,
  titleBgScroll: 0,
  titleBlinkTimer: 0,
  stageIntroTimer: 0,
  stageTime: 0,
  damageTaken: 0,
  lastClearRank: null,
  paused: false,
  loganPos: { x: STAGES[0].mapX, y: STAGES[0].mapY, facing: 1 },
  player: {
    x: 240, y: 555, z: 0, vz: 0,
    hp: 100, maxHp: 100,
    sp: 100, maxSp: 100,
    invulnTimer: 0,
    flip: false,
    action: "idle",
    actionTimer: 0,
    animTimer: 0,
    animFrame: 0,
    comboStep: 0,
    comboWindow: 0,
    attackId: 0,
    hitstop: 0,
    dashTimer: 0,
    speedMul: 1.0,
    damageMul: 1.0,
    spRegenMul: 1.0,
    activeRelic: null,      // { key, timer, ... }
    fireCooldown: 0
  },
  enemies: [],
  projectiles: [],
  particles: [],
  floatTexts: [],
  pickups: [],
  screenShake: { amount: 0, timer: 0 },
  assets: {},
  input: { mx: 0, my: 0, btn: { X: false, Y: false, A: false, B: false } },
  prevBtn: { X: false, Y: false, A: false, B: false },
  navLock: false
};

// -------------------------------------------------
//  CARREGAMENTO
// -------------------------------------------------
(async () => {
  try {
    state.assets.titleBg = await loadKeyedImage(STAGES[0].backgroundPath, { r: -1, g: -1, b: -1 }, 0);
    const hero = HEROES[state.heroIdx];
    state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
  } catch (e) {
    console.warn("Assets iniciais ainda não carregados", e);
  }
})();

// -------------------------------------------------
//  VFX HELPERS
// -------------------------------------------------
function spawnBurst(x, y, color, count = 8, speed = 160) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
    const s = speed * (0.55 + Math.random() * 0.75);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.28 + Math.random() * 0.28,
      maxLife: 0.5,
      color,
      size: 3 + Math.random() * 5,
      type: "spark"
    });
  }
}

function spawnDust(x, y, facing) {
  for (let i = 0; i < 3; i++) {
    state.particles.push({
      x: x - facing * (8 + Math.random() * 14),
      y: y + 4,
      vx: -facing * (18 + Math.random() * 35),
      vy: -12 - Math.random() * 22,
      life: 0.32,
      maxLife: 0.32,
      color: "rgba(148, 163, 184, 0.5)",
      size: 4 + Math.random() * 5,
      type: "dust"
    });
  }
}

function spawnFloatText(x, y, text, color = "#fbbf24", size = 18) {
  state.floatTexts.push({
    x, y,
    text: String(text),
    color,
    size,
    life: 0.95,
    maxLife: 0.95,
    vy: -52
  });
}

function applyScreenShake(amount = 6, duration = 0.18) {
  state.screenShake.amount = Math.max(state.screenShake.amount, amount);
  state.screenShake.timer = Math.max(state.screenShake.timer, duration);
}

function getComboRank(combo) {
  let rank = COMBO_RANKS[0];
  for (const r of COMBO_RANKS) if (combo >= r.min) rank = r;
  return rank;
}

function getWeapon() {
  return WEAPONS[state.weaponKey] || FALLBACK_WEAPONS.pistol;
}

function cycleWeapon(dir = 1) {
  const keys = WEAPON_KEYS.length ? WEAPON_KEYS : Object.keys(FALLBACK_WEAPONS);
  const idx = keys.indexOf(state.weaponKey);
  const next = (idx + dir + keys.length) % keys.length;
  state.weaponKey = keys[next];
  state.ammo = Math.min(state.maxAmmo, state.ammo + 6);
  const w = getWeapon();
  spawnFloatText(state.player.x, state.player.y - 95, w.name || state.weaponKey.toUpperCase(), w.color || "#38bdf8", 15);
  audio.hit();
}

// -------------------------------------------------
//  PICKUPS
// -------------------------------------------------
function spawnPickup(x, y, forcedType = null) {
  const roll = Math.random();
  let type = forcedType;
  if (!type) {
    if (roll < 0.28) type = "health";
    else if (roll < 0.52) type = "ammo";
    else if (roll < 0.68) type = "relic";
    else return; // nada
  }

  let color = "#22c55e";
  let label = "HP";
  let relicKey = null;

  if (type === "ammo") {
    color = "#fbbf24";
    label = "AMMO";
  } else if (type === "relic") {
    relicKey = RELIC_KEYS[Math.floor(Math.random() * RELIC_KEYS.length)] || "cafe_expresso";
    const r = SPECIAL_RELICS[relicKey] || FALLBACK_RELICS.cafe_expresso;
    color = r.color || "#e879f9";
    label = r.name ? r.name.split(" ")[0].toUpperCase() : "RELIC";
  }

  state.pickups.push({
    x, y,
    type,
    relicKey,
    color,
    label,
    life: 12,
    bob: Math.random() * Math.PI * 2,
    collected: false
  });
}

function activateRelic(key) {
  const relic = SPECIAL_RELICS[key] || FALLBACK_RELICS[key];
  if (!relic) return;

  const p = state.player;
  // limpa buff anterior
  p.speedMul = 1.0;
  p.damageMul = 1.0;
  p.spRegenMul = 1.0;

  p.activeRelic = {
    key,
    name: relic.name,
    timer: relic.duration || 8,
    effect: relic.effect,
    value: relic.value,
    color: relic.color
  };

  if (relic.effect === "speed") p.speedMul = relic.value || 1.3;
  if (relic.effect === "damage") p.damageMul = relic.value || 1.35;
  if (relic.effect === "sp_regen") p.spRegenMul = relic.value || 2.5;
  if (relic.effect === "invuln") p.invulnTimer = Math.max(p.invulnTimer, relic.duration || 6);

  spawnFloatText(p.x, p.y - 110, relic.name || "RELIC!", relic.color || "#e879f9", 18);
  applyScreenShake(5, 0.15);
  audio.special();
}

// -------------------------------------------------
//  STAGE RANK
// -------------------------------------------------
function calculateClearRank() {
  // Fórmula: 40% combo + 30% vida restante + 20% tempo + 10% kills
  const maxPossibleCombo = 40;
  const comboScore = Math.min(1, state.maxCombo / maxPossibleCombo);

  const hpScore = Math.max(0, state.player.hp / state.player.maxHp);

  // Tempo ideal ~ 45s, pior depois de 90s
  const timeScore = Math.max(0, 1 - Math.max(0, state.stageTime - 45) / 50);

  const killScore = Math.min(1, state.kills / 4);

  const damagePenalty = Math.min(0.35, state.damageTaken / 180);

  const total = (comboScore * 0.40 + hpScore * 0.30 + timeScore * 0.20 + killScore * 0.10) - damagePenalty;

  for (const r of CLEAR_RANKS) {
    if (total >= r.minScore) return { ...r, score: total };
  }
  return { ...CLEAR_RANKS[CLEAR_RANKS.length - 1], score: total };
}

// -------------------------------------------------
//  SPAWN / INIT
// -------------------------------------------------
function spawnWave() {
  const stage = STAGES[state.stageIdx];
  const diff = DIFFICULTIES[state.difficultyIdx];
  const hpBoost = state.stageIdx * 22;
  const baseHp = Math.round((68 + hpBoost) * diff.hpMult);
  const bossHp = Math.round((165 + hpBoost * 2.1) * diff.hpMult);

  const baseX = 600 + state.stageIdx * 50;

  state.enemies = [
    {
      x: baseX, y: 520, hp: baseHp, maxHp: baseHp, isBoss: false,
      hurtTimer: 0, attackCooldown: 1.1, lastHitId: -1,
      animTimer: 0, animFrame: 0, flash: 0,
      state: "idle", stateTimer: 0, vx: 0, patternPhase: 0
    },
    {
      x: baseX + 260, y: 580, hp: baseHp, maxHp: baseHp, isBoss: false,
      hurtTimer: 0, attackCooldown: 1.25, lastHitId: -1,
      animTimer: 0, animFrame: 0, flash: 0,
      state: "idle", stateTimer: 0, vx: 0, patternPhase: 0
    },
    {
      x: baseX + 500, y: 550, hp: bossHp, maxHp: bossHp, isBoss: true,
      name: stage.bossName || "CHEFE",
      hurtTimer: 0, attackCooldown: 1.0, lastHitId: -1,
      animTimer: 0, animFrame: 0, flash: 0,
      state: "idle", stateTimer: 1.2, vx: 0, patternPhase: 0,
      specialCooldown: 3.5
    }
  ];

  if (state.stageIdx >= 1) {
    state.enemies.push({
      x: baseX + 130, y: 500, hp: Math.round(baseHp * 0.8), maxHp: Math.round(baseHp * 0.8),
      isBoss: false, hurtTimer: 0, attackCooldown: 0.95, lastHitId: -1,
      animTimer: 0, animFrame: 0, flash: 0,
      state: "idle", stateTimer: 0, vx: 0, patternPhase: 0
    });
  }
  if (state.stageIdx >= 3) {
    state.enemies.push({
      x: baseX + 380, y: 610, hp: Math.round(baseHp * 0.9), maxHp: Math.round(baseHp * 0.9),
      isBoss: false, hurtTimer: 0, attackCooldown: 1.05, lastHitId: -1,
      animTimer: 0, animFrame: 0, flash: 0,
      state: "idle", stateTimer: 0, vx: 0, patternPhase: 0
    });
  }

  state.projectiles = [];
  state.particles = [];
  state.floatTexts = [];
  state.pickups = [];
  state.stageIntroTimer = 2.5;
  state.stageTime = 0;
  state.damageTaken = 0;
  state.kills = 0;
  state.maxCombo = 0;
  state.lastClearRank = null;
}

async function initAssets() {
  const stage = STAGES[state.stageIdx];
  const hero = HEROES[state.heroIdx];
  state.cameraX = 0;
  state.player.x = 240;
  state.player.y = 555;
  state.player.z = 0;
  state.player.vz = 0;
  state.player.hp = state.player.maxHp;
  state.player.sp = state.player.maxSp;
  state.player.action = "idle";
  state.player.invulnTimer = 1.0;
  state.player.speedMul = 1.0;
  state.player.damageMul = 1.0;
  state.player.spRegenMul = 1.0;
  state.player.activeRelic = null;
  state.player.fireCooldown = 0;
  state.combo = 0;
  state.comboTimer = 0;

  try {
    state.assets.stageBg = await loadKeyedImage(stage.backgroundPath, { r: -1, g: -1, b: -1 }, 0);
    state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
    state.assets.enemySheet = await loadKeyedImage("../assets/sprites/sprite_inimigos_baixada.jpg", { r: 255, g: 0, b: 255 }, 55);
    state.assets.bossSheet = await loadKeyedImage("../assets/sprites/sprite_chefoes_estacoes.jpg", { r: 255, g: 0, b: 255 }, 55);
    state.assets.arsenalSheet = await loadKeyedImage("../assets/sprites/sprite_arsenal_logan2013_itens_vfx.jpg", { r: 255, g: 0, b: 255 }, 55);
  } catch (e) {
    console.warn("Falha parcial de assets", e);
  }
  spawnWave();
}

function cycleStage(dir) {
  state.stageIdx = (state.stageIdx + dir + STAGES.length) % STAGES.length;
  updateHudHeader();
}

async function cycleHero(dir = 1) {
  state.heroIdx = (state.heroIdx + dir + HEROES.length) % HEROES.length;
  updateHudHeader();
  const hero = HEROES[state.heroIdx];
  try {
    state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
  } catch (_) {}
  if (state.phase === "combat") initAssets();
}

function startZoomIntoStage() {
  if (state.phase !== "menu") return;
  audio.unlock();
  state.phase = "zooming";
  state.zoomProgress = 0;
  initAssets();
}

function updateHudHeader() {
  const stage = STAGES[state.stageIdx];
  const hero = HEROES[state.heroIdx];
  const stageEl = document.getElementById("hud-stage");
  const infoEl = document.getElementById("hud-info");
  if (state.phase === "title" || state.phase === "options" || state.phase === "hero_select") {
    if (stageEl) stageEl.textContent = "TODO BAIXADA — ARCADE 16-BIT";
    if (infoEl) infoEl.textContent = `MODO: ${DIFFICULTIES[state.difficultyIdx].label} • SOM: ${audio.muted ? "OFF" : "ON"}`;
  } else if (state.phase === "menu") {
    if (stageEl) stageEl.textContent = `TODO BAIXADA — MAPA RIO: ${stage.title}`;
    if (infoEl) infoEl.textContent = `1P: ${hero.name.toUpperCase()} • SCORE: ${String(state.score).padStart(6, "0")}`;
  } else {
    if (stageEl) stageEl.textContent = `${stage.title} (${stage.zone || ""})`;
    if (infoEl) infoEl.textContent = `1P: ${hero.name.toUpperCase()} • HP: ${Math.ceil(state.player.hp)} • ${state.weaponKey.toUpperCase()}`;
  }
}

// -------------------------------------------------
//  CONTROLES
// -------------------------------------------------
const stickZone = document.getElementById("stick-zone");
const stickKnob = document.getElementById("stick-knob");
let stickPointerId = null;
const maxRadius = 36;
const deadzone = 0.15;
let menuStepLock = false;

function handleStick(clientX, clientY) {
  if (!stickZone) return;
  const rect = stickZone.getBoundingClientRect();
  let dx = clientX - (rect.left + rect.width / 2);
  let dy = clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }
  if (stickKnob) stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / maxRadius;
  const ny = dy / maxRadius;
  state.input.mx = Math.hypot(nx, ny) < deadzone ? 0 : nx;
  state.input.my = Math.hypot(nx, ny) < deadzone ? 0 : ny;

  if (state.phase === "menu") {
    if (!menuStepLock && Math.abs(state.input.mx) > 0.72) {
      cycleStage(state.input.mx > 0 ? 1 : -1);
      menuStepLock = true;
    } else if (Math.abs(state.input.mx) < 0.35) {
      menuStepLock = false;
    }
  }
}

function resetStick() {
  stickPointerId = null;
  menuStepLock = false;
  state.navLock = false;
  if (stickKnob) stickKnob.style.transform = "translate(0px, 0px)";
  state.input.mx = 0;
  state.input.my = 0;
}

if (stickZone) {
  stickZone.addEventListener("pointerdown", (e) => {
    stickPointerId = e.pointerId;
    stickZone.setPointerCapture(e.pointerId);
    handleStick(e.clientX, e.clientY);
  });
  stickZone.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickPointerId) handleStick(e.clientX, e.clientY);
  });
  stickZone.addEventListener("pointerup", (e) => {
    if (e.pointerId === stickPointerId) resetStick();
  });
  stickZone.addEventListener("pointercancel", resetStick);
}

document.querySelectorAll(".btn-xyab").forEach((btn) => {
  const key = btn.dataset.key;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    state.input.btn[key] = true;
    btn.classList.add("pressed");
  });
  const release = () => {
    state.input.btn[key] = false;
    btn.classList.remove("pressed");
  };
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointerleave", release);
  btn.addEventListener("pointercancel", release);
});

const keyMap = { j: "X", x: "X", k: "Y", y: "Y", l: "A", " ": "A", i: "B", b: "B", enter: "A", escape: "B" };
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) state.input.btn[keyMap[k]] = true;
  if (e.key === "ArrowLeft" || k === "a") state.input.mx = -1;
  if (e.key === "ArrowRight" || k === "d") state.input.mx = 1;
  if (e.key === "ArrowUp" || k === "w") state.input.my = -1;
  if (e.key === "ArrowDown" || k === "s") state.input.my = 1;
  if (k === "q" || k === "c") cycleWeapon(-1);
  if (k === "e") cycleWeapon(1);
  if ((k === "p" || e.key === "Escape") && state.phase === "combat") {
    state.paused = !state.paused;
    audio.hit();
  }
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) state.input.btn[keyMap[k]] = false;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight" || k === "a" || k === "d") state.input.mx = 0;
  if (e.key === "ArrowUp" || e.key === "ArrowDown" || k === "w" || k === "s") state.input.my = 0;
});

function getJustPressed() {
  const cur = state.input.btn;
  const prev = state.prevBtn;
  const jp = {
    X: cur.X && !prev.X,
    Y: cur.Y && !prev.Y,
    A: cur.A && !prev.A,
    B: cur.B && !prev.B
  };
  state.prevBtn = { ...cur };
  return jp;
}

// -------------------------------------------------
//  TITLE / OPTIONS / HERO SELECT
// -------------------------------------------------
function updateTitleScreen(dt, pressed) {
  state.titleBlinkTimer += dt;
  state.titleBgScroll = (state.titleBgScroll + dt * 18) % 240;

  if (Math.abs(state.input.my) < 0.35 && Math.abs(state.input.mx) < 0.35) state.navLock = false;

  if (state.phase === "title") {
    if (!state.navLock && state.input.my > 0.6) {
      state.titleCursor = (state.titleCursor + 1) % TITLE_MENU_ITEMS.length;
      state.navLock = true; audio.hit();
    } else if (!state.navLock && state.input.my < -0.6) {
      state.titleCursor = (state.titleCursor - 1 + TITLE_MENU_ITEMS.length) % TITLE_MENU_ITEMS.length;
      state.navLock = true; audio.hit();
    }
    if (pressed.X) { state.titleCursor = (state.titleCursor - 1 + TITLE_MENU_ITEMS.length) % TITLE_MENU_ITEMS.length; audio.hit(); }
    if (pressed.Y) { state.titleCursor = (state.titleCursor + 1) % TITLE_MENU_ITEMS.length; audio.hit(); }
    if (pressed.A) {
      audio.special();
      if (state.titleCursor === 0) state.phase = "menu";
      else if (state.titleCursor === 1) state.phase = "hero_select";
      else if (state.titleCursor === 2) { state.optionCursor = 0; state.phase = "options"; }
    }
  } else if (state.phase === "options") {
    if (!state.navLock && (state.input.my > 0.6 || state.input.my < -0.6)) {
      state.optionCursor = (state.optionCursor + 1) % 3;
      state.navLock = true; audio.hit();
    }
    if (pressed.X || (!state.navLock && state.input.mx < -0.6)) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) state.difficultyIdx = (state.difficultyIdx - 1 + DIFFICULTIES.length) % DIFFICULTIES.length;
      state.navLock = true; audio.hit();
    }
    if (pressed.Y || (!state.navLock && state.input.mx > 0.6)) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) state.difficultyIdx = (state.difficultyIdx + 1) % DIFFICULTIES.length;
      state.navLock = true; audio.hit();
    }
    if (pressed.A) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) state.difficultyIdx = (state.difficultyIdx + 1) % DIFFICULTIES.length;
      else state.phase = "title";
      audio.hit();
    }
    if (pressed.B) { state.phase = "title"; audio.hit(); }
  } else if (state.phase === "hero_select") {
    if (pressed.X || (!state.navLock && state.input.mx < -0.6)) { cycleHero(-1); state.navLock = true; audio.hit(); }
    if (pressed.Y || (!state.navLock && state.input.mx > 0.6)) { cycleHero(1); state.navLock = true; audio.hit(); }
    if (pressed.A) { audio.special(); state.phase = "menu"; }
    if (pressed.B) { audio.hit(); state.phase = "title"; }
  }
}

function drawTitleScreen() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (state.assets.titleBg) {
    ctx.drawImage(state.assets.titleBg, -state.titleBgScroll * 0.25, 0, canvas.width + 80, canvas.height);
  } else {
    ctx.fillStyle = "#090f1d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, "rgba(7, 12, 26, 0.88)");
  grad.addColorStop(0.5, "rgba(7, 12, 26, 0.58)");
  grad.addColorStop(1, "rgba(7, 12, 26, 0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
  for (let y = 0; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 1);

  // Estrelas
  ctx.fillStyle = "rgba(254, 240, 138, 0.4)";
  for (let i = 0; i < 20; i++) {
    const sx = (i * 137 + state.titleBgScroll * 0.7) % canvas.width;
    const sy = 30 + (i * 49) % 190;
    const pulse = 0.4 + Math.sin(state.titleBlinkTimer * 3.2 + i) * 0.6;
    ctx.globalAlpha = pulse * 0.7;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.2 + pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = "center";
  ctx.font = "900 84px monospace";
  ctx.fillStyle = "#0f172a";
  ctx.fillText("TODO BAIXADA", canvas.width / 2 + 6, 176);
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 10;
  ctx.strokeText("TODO BAIXADA", canvas.width / 2, 170);
  const logoGrad = ctx.createLinearGradient(0, 95, 0, 175);
  logoGrad.addColorStop(0, "#fef08a");
  logoGrad.addColorStop(0.5, "#f59e0b");
  logoGrad.addColorStop(1, "#ea580c");
  ctx.fillStyle = logoGrad;
  ctx.fillText("TODO BAIXADA", canvas.width / 2, 170);

  ctx.font = "bold 22px monospace";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("SUPERVIA • 16-BIT FAMILY ARCADE", canvas.width / 2, 214);

  if (state.highScore > 0) {
    ctx.font = "16px monospace";
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`HI-SCORE  ${String(state.highScore).padStart(6, "0")}`, canvas.width / 2, 248);
  }

  if (state.phase === "title") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.fillRect(canvas.width / 2 - 210, 310, 420, 210);
    ctx.strokeRect(canvas.width / 2 - 210, 310, 420, 210);

    TITLE_MENU_ITEMS.forEach((item, idx) => {
      const y = 372 + idx * 56;
      const selected = idx === state.titleCursor;
      ctx.font = selected ? "bold 32px monospace" : "bold 26px monospace";
      ctx.fillStyle = selected ? "#fde047" : "#cbd5e1";
      ctx.fillText(item, canvas.width / 2 + 12, y);
      if (selected && Math.floor(state.titleBlinkTimer * 4) % 2 === 0) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillText("►", canvas.width / 2 - 145, y);
      }
    });
    ctx.font = "16px monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("[CIMA/BAIXO] ou [X/Y] MOVER  •  [A / ENTER] CONFIRMAR", canvas.width / 2, 585);
  } else if (state.phase === "options") {
    const bx = canvas.width / 2 - 250, by = 290;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.fillRect(bx, by, 500, 250);
    ctx.strokeRect(bx, by, 500, 250);
    ctx.font = "bold 28px monospace";
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("OPTION MODE", canvas.width / 2, by + 48);
    const rows = [
      `ÁUDIO / SFX:  < ${audio.muted ? "OFF" : "ON"} >`,
      `DIFICULDADE:  < ${DIFFICULTIES[state.difficultyIdx].label} >`,
      "VOLTAR AO TÍTULO"
    ];
    rows.forEach((txt, idx) => {
      const y = by + 110 + idx * 50;
      const selected = idx === state.optionCursor;
      ctx.font = selected ? "bold 24px monospace" : "22px monospace";
      ctx.fillStyle = selected ? "#fde047" : "#e2e8f0";
      ctx.fillText(selected ? `► ${txt}` : txt, canvas.width / 2, y);
    });
    ctx.font = "15px monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("[A] ALTERAR / CONFIRMAR  •  [B / ESC] VOLTAR", canvas.width / 2, 590);
  } else if (state.phase === "hero_select") {
    const hero = HEROES[state.heroIdx];
    const bx = canvas.width / 2 - 330, by = 270;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 3;
    ctx.fillRect(bx, by, 660, 290);
    ctx.strokeRect(bx, by, 660, 290);
    ctx.font = "bold 26px monospace";
    ctx.fillStyle = "#22c55e";
    ctx.fillText(`◄  ${hero.name.toUpperCase()}  ►`, canvas.width / 2, by + 46);
    ctx.font = "16px monospace";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`${hero.tag || ""}  •  ESPECIAL: ${hero.specialName || "—"}`, canvas.width / 2, by + 76);

    if (state.assets.heroSheet) {
      drawGridFrame(ctx, state.assets.heroSheet, hero.cols || 3, hero.rows || 2,
        (hero.rowOffset || 0) * (hero.cols || 3), canvas.width / 2 - 64, by + 92, 128, 148, false);
    }
    ctx.font = "14px monospace";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(HERO_LORE[hero.id] ? HERO_LORE[hero.id].slice(0, 72) : "", canvas.width / 2, by + 264);
    ctx.font = "15px monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("[ESQ/DIR] ou [X/Y] TROCAR  •  [A] MAPA RIO  •  [B] VOLTAR", canvas.width / 2, 608);
  }
  ctx.textAlign = "left";
}

// -------------------------------------------------
//  MELEE HIT
// -------------------------------------------------
function applyMeleeHit(rangeX, damage, knock, isSpecial = false) {
  const p = state.player;
  const dir = p.flip ? -1 : 1;
  let hitCount = 0;
  const finalBase = Math.round(damage * p.damageMul);

  for (const e of state.enemies) {
    if (e.hp <= 0 || e.lastHitId === p.attackId) continue;
    const inFront = (e.x - p.x) * dir >= -22;
    if (inFront && Math.abs(e.x - p.x) <= rangeX && Math.abs(e.y - p.y) <= Z_HIT_TOLERANCE) {
      const finalDmg = Math.round(finalBase * (1 + state.combo * 0.018));
      e.hp -= finalDmg;
      e.hurtTimer = 0.24;
      e.flash = 0.2;
      e.knockDir = dir;
      e.x = Math.max(80, Math.min(WORLD_WIDTH - 80, e.x + dir * knock));
      e.lastHitId = p.attackId;
      e.state = "hurt";
      e.stateTimer = 0.25;

      p.hitstop = isSpecial ? 0.075 : 0.048;
      p.sp = Math.min(p.maxSp, p.sp + (isSpecial ? 14 : 8));
      state.combo += 1;
      state.comboTimer = 2.5;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      state.score += Math.round(110 * state.combo * (isSpecial ? 1.6 : 1));

      spawnBurst(e.x, e.y - 60, isSpecial ? "#38bdf8" : "#fbbf24", isSpecial ? 16 : 9);
      spawnFloatText(e.x, e.y - 82, finalDmg, isSpecial ? "#7dd3fc" : "#fde047", isSpecial ? 22 : 16);
      applyScreenShake(isSpecial ? 10 : 4.5, isSpecial ? 0.24 : 0.13);
      audio.hit();
      hitCount++;

      if (e.hp <= 0) {
        state.kills++;
        state.score += e.isBoss ? 3000 : 550;
        spawnBurst(e.x, e.y - 40, "#ef4444", 20, 230);
        spawnFloatText(e.x, e.y - 115, e.isBoss ? "BOSS DOWN!" : "KO!", "#ef4444", 20);
        applyScreenShake(e.isBoss ? 16 : 8, 0.3);
        // Chance de pickup
        spawnPickup(e.x, e.y - 20);
        if (e.isBoss) spawnPickup(e.x + 30, e.y - 10, "relic");
      }
    }
  }
  state.enemies = state.enemies.filter(e => e.hp > 0);

  if (hitCount > 0) {
    const rank = getComboRank(state.combo);
    if (rank.label && state.combo % 5 === 0) {
      spawnFloatText(p.x, p.y - 125, rank.label, rank.color, 20);
    }
  }
}

// -------------------------------------------------
//  BOSS / ENEMY LOCAL AI (complementa ou substitui external)
// -------------------------------------------------
function updateLocalEnemyAI(dt, onPlayerHit) {
  const p = state.player;
  const diff = DIFFICULTIES[state.difficultyIdx];

  for (const e of state.enemies) {
    if (e.hp <= 0) continue;

    // Timers
    if (e.hurtTimer > 0) e.hurtTimer -= dt;
    if (e.flash > 0) e.flash -= dt;
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.specialCooldown !== undefined) e.specialCooldown = Math.max(0, e.specialCooldown - dt);
    e.stateTimer = Math.max(0, e.stateTimer - dt);

    // Animação
    e.animTimer = (e.animTimer || 0) + dt;
    if (e.animTimer >= 0.16) {
      e.animTimer = 0;
      e.animFrame = ((e.animFrame || 0) + 1) % 6;
    }

    // Se está em hurt, não age
    if (e.state === "hurt" && e.stateTimer > 0) continue;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const dir = dx > 0 ? 1 : -1;

    if (e.isBoss) {
      // ===== BOSS PATTERNS =====
      // Phase baseada em HP
      const hpPct = e.hp / e.maxHp;
      const phase = hpPct > 0.6 ? 0 : hpPct > 0.3 ? 1 : 2;

      if (e.state === "idle" || e.stateTimer <= 0) {
        // Decide próximo padrão
        if (e.specialCooldown <= 0 && phase >= 1 && Math.random() < 0.45) {
          e.state = "special";
          e.stateTimer = 1.1;
          e.specialCooldown = 4.0 - phase * 0.6;
          e.patternPhase = 0;
        } else if (dist > 160) {
          e.state = "chase";
          e.stateTimer = 0.9 + Math.random() * 0.5;
        } else if (e.attackCooldown <= 0) {
          e.state = "attack";
          e.stateTimer = 0.55;
          e.attackCooldown = 1.15 - phase * 0.15;
        } else {
          e.state = "idle";
          e.stateTimer = 0.4;
        }
      }

      if (e.state === "chase") {
        e.x += dir * (95 + phase * 25) * dt;
        e.y += Math.sign(dy) * 55 * dt;
        e.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, e.y));
      } else if (e.state === "attack") {
        // Melee boss
        if (e.stateTimer < 0.25 && Math.abs(dx) < 95 && Math.abs(dy) < Z_HIT_TOLERANCE + 15) {
          onPlayerHit(22 + phase * 6);
          e.state = "idle";
          e.stateTimer = 0.3;
        }
      } else if (e.state === "special") {
        // Dispara 2-3 projéteis em leque
        if (e.patternPhase === 0 && e.stateTimer < 0.85) {
          e.patternPhase = 1;
          const baseSpeed = 320 + phase * 40;
          const colors = ["#c084fc", "#e879f9", "#a855f7"];
          for (let i = -1; i <= 1; i++) {
            if (phase < 2 && i === 0) continue; // fase baixa só 2
            state.projectiles.push({
              x: e.x, y: e.y - 50,
              vx: dir * baseSpeed,
              vy: i * 90,
              life: 1.6,
              color: colors[i + 1] || "#c084fc",
              damage: 18 + phase * 5,
              fromEnemy: true
            });
          }
          spawnBurst(e.x, e.y - 50, "#c084fc", 10);
          applyScreenShake(5, 0.12);
        }
      }
    } else {
      // ===== GRUNT =====
      if (e.state === "idle" || e.stateTimer <= 0) {
        if (dist > 140) {
          e.state = "chase";
          e.stateTimer = 0.8 + Math.random() * 0.6;
        } else if (e.attackCooldown <= 0 && dist < 100) {
          e.state = "attack";
          e.stateTimer = 0.4;
          e.attackCooldown = 1.2 + Math.random() * 0.4;
        } else {
          e.state = "idle";
          e.stateTimer = 0.5;
        }
      }

      if (e.state === "chase") {
        e.x += dir * 110 * dt;
        e.y += Math.sign(dy) * 50 * dt;
        e.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, e.y));
      } else if (e.state === "attack") {
        if (e.stateTimer < 0.18 && Math.abs(dx) < 80 && Math.abs(dy) < Z_HIT_TOLERANCE + 10) {
          onPlayerHit(14);
          e.state = "idle";
          e.stateTimer = 0.35;
        }
      }
    }
  }
}

// -------------------------------------------------
//  UPDATE COMBAT
// -------------------------------------------------
function updateCombat(dt, pressed) {
  if (state.paused) return;

  const p = state.player;
  const diff = DIFFICULTIES[state.difficultyIdx];

  state.stageTime += dt;

  // Screen shake
  if (state.screenShake.timer > 0) {
    state.screenShake.timer -= dt;
    if (state.screenShake.timer <= 0) state.screenShake.amount = 0;
  }

  if (state.stageIntroTimer > 0) state.stageIntroTimer -= dt;

  // Relic timer
  if (p.activeRelic) {
    p.activeRelic.timer -= dt;
    if (p.activeRelic.timer <= 0) {
      spawnFloatText(p.x, p.y - 100, "RELIC END", "#94a3b8", 14);
      p.speedMul = 1.0;
      p.damageMul = 1.0;
      p.spRegenMul = 1.0;
      p.activeRelic = null;
    }
  }

  if (p.hitstop > 0) {
    p.hitstop = Math.max(0, p.hitstop - dt);
    return;
  }
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.comboWindow > 0) p.comboWindow -= dt;
  if (p.fireCooldown > 0) p.fireCooldown -= dt;

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      if (state.combo >= 10) spawnFloatText(p.x, p.y - 100, `COMBO x${state.combo}`, "#fbbf24", 22);
      state.combo = 0;
    }
  }

  p.sp = Math.min(p.maxSp, p.sp + dt * 4.2 * p.spRegenMul);

  // Jump
  if (pressed.A && p.z === 0 && !["special", "signature"].includes(p.action)) {
    p.vz = -640;
    p.action = "jump";
    audio.hit();
  }
  if (p.z < 0 || p.vz < 0) {
    p.z += p.vz * dt;
    p.vz += GRAVITY * dt;
    if (p.z >= 0) {
      p.z = 0; p.vz = 0;
      if (p.action === "jump") p.action = "idle";
      spawnDust(p.x, p.y, p.flip ? -1 : 1);
    }
  }

  // Special [B]
  if (pressed.B && p.sp >= 35 && p.action !== "special") {
    p.sp -= 50;
    p.action = "special";
    p.actionTimer = 0.58;
    p.invulnTimer = 0.65;
    p.attackId += 1;
    audio.special();
    applyMeleeHit(290, 60, 75, true);

    const dir = p.flip ? -1 : 1;
    state.projectiles.push({
      x: p.x + dir * 40, y: p.y - 50,
      vx: dir * 740, life: 0.85, color: "#38bdf8", damage: Math.round(50 * p.damageMul), isSpecial: true
    });
    // segunda onda
    setTimeout(() => {
      if (state.phase === "combat") {
        state.projectiles.push({
          x: p.x + dir * 28, y: p.y - 58,
          vx: dir * 700, life: 0.55, color: "#7dd3fc", damage: Math.round(30 * p.damageMul), isSpecial: true
        });
      }
    }, 110);
  }
  // Ranged [Y]
  else if (pressed.Y && p.action !== "special" && state.ammo > 0 && p.fireCooldown <= 0) {
    const w = getWeapon();
    const cost = w.ammoCost || 1;
    if (state.ammo >= cost) {
      p.action = "signature";
      p.actionTimer = 0.20;
      p.attackId += 1;
      state.ammo -= cost;
      p.fireCooldown = w.cooldown || 0.12;

      const dir = p.flip ? -1 : 1;
      const dmg = Math.round((w.dmg || 28) * p.damageMul);
      const speed = w.speed || 760;
      const color = w.color || "#fbbf24";

      state.projectiles.push({
        x: p.x + dir * 44, y: p.y - 52,
        vx: dir * speed, life: w.life || 0.7, color, damage: dmg
      });

      // Spread (shotgun)
      const spread = w.spread || 0;
      for (let s = 1; s <= spread; s++) {
        state.projectiles.push({
          x: p.x + dir * 40, y: p.y - 52 - s * 12,
          vx: dir * speed * 0.92, life: (w.life || 0.7) * 0.8, color, damage: Math.round(dmg * 0.55)
        });
        state.projectiles.push({
          x: p.x + dir * 40, y: p.y - 52 + s * 12,
          vx: dir * speed * 0.92, life: (w.life || 0.7) * 0.8, color, damage: Math.round(dmg * 0.55)
        });
      }
      audio.hit();
    }
  }
  // Melee combo [X]
  else if (pressed.X && !["signature", "special"].includes(p.action)) {
    p.comboStep = (p.comboWindow > 0 && p.comboStep < 4) ? p.comboStep + 1 : 1;
    p.comboWindow = 0.42;
    p.action = "combo";
    p.actionTimer = 0.15 + p.comboStep * 0.025;
    p.attackId += 1;
    audio.hit();
    const range = 90 + p.comboStep * 13;
    const dmg = 13 + p.comboStep * 8;
    const knock = 13 + p.comboStep * 10;
    applyMeleeHit(range, dmg, knock, false);
  }

  if (p.actionTimer > 0) {
    p.actionTimer -= dt;
    if (p.actionTimer <= 0) p.action = p.z < 0 ? "jump" : "idle";
  }

  // Movimento
  let moving = false;
  if (["idle", "walk", "jump"].includes(p.action)) {
    if (Math.abs(state.input.mx) > 0.05) p.flip = state.input.mx < 0;
    const prevX = p.x, prevY = p.y;
    const spd = 320 * p.speedMul;
    p.x = Math.max(80, Math.min(WORLD_WIDTH - 80, p.x + state.input.mx * spd * dt));
    p.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, p.y + state.input.my * 190 * p.speedMul * dt));
    moving = Math.hypot(p.x - prevX, p.y - prevY) > 0.12;
    if (p.z === 0) {
      p.action = moving ? "walk" : "idle";
      if (moving && Math.random() < 0.16) spawnDust(p.x, p.y, p.flip ? -1 : 1);
    }
  }

  // Animação por ação
  const animCfg = ACTION_FRAMES[p.action] || ACTION_FRAMES.idle;
  p.animTimer += dt;
  if (p.animTimer >= animCfg.speed) {
    p.animTimer = 0;
    p.animFrame = (p.animFrame + 1) % Math.max(1, animCfg.count);
  }

  // Camera look-ahead
  const lookAhead = p.flip ? -90 : 130;
  const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - canvas.width, p.x - canvas.width * 0.35 + lookAhead));
  state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 7.8);

  // Projectiles update
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    if (pr.vy) pr.y += pr.vy * dt;
    pr.life -= dt;

    if (pr.fromEnemy) {
      // Atinge o player
      if (Math.abs(pr.x - p.x) < 36 && Math.abs(pr.y - (p.y + p.z - 40)) < 50) {
        if (p.invulnTimer <= 0) {
          const dmg = Math.round(pr.damage * diff.dmgMult);
          p.hp = Math.max(0, p.hp - dmg);
          state.damageTaken += dmg;
          p.invulnTimer = 0.7;
          applyScreenShake(9, 0.2);
          spawnFloatText(p.x, p.y - 90, `-${dmg}`, "#ef4444", 18);
          if (p.hp <= 0) {
            state.phase = "gameover";
            if (state.score > state.highScore) state.highScore = state.score;
          }
        }
        pr.life = 0;
      }
    } else {
      // Atinge inimigos
      for (const e of state.enemies) {
        if (Math.abs(e.x - pr.x) < 42 && Math.abs(e.y - pr.y) < Z_HIT_TOLERANCE + 12) {
          e.hp -= pr.damage;
          e.hurtTimer = 0.22;
          e.flash = 0.16;
          e.state = "hurt";
          e.stateTimer = 0.2;
          pr.life = 0;
          state.combo += 1;
          state.comboTimer = 2.3;
          if (state.combo > state.maxCombo) state.maxCombo = state.combo;
          state.score += 85 * state.combo;
          spawnBurst(e.x, e.y - 50, pr.color, pr.isSpecial ? 12 : 8);
          spawnFloatText(e.x, e.y - 70, pr.damage, pr.color, 15);
          applyScreenShake(pr.isSpecial ? 6 : 3);

          if (e.hp <= 0) {
            state.kills++;
            state.score += e.isBoss ? 3000 : 550;
            spawnBurst(e.x, e.y - 40, "#ef4444", 18, 210);
            spawnFloatText(e.x, e.y - 105, e.isBoss ? "BOSS DOWN!" : "KO!", "#ef4444", 18);
            spawnPickup(e.x, e.y - 15);
            if (e.isBoss) spawnPickup(e.x + 25, e.y - 5, "relic");
          }
        }
      }
    }
    state.enemies = state.enemies.filter(e => e.hp > 0);
    if (pr.life <= 0) state.projectiles.splice(i, 1);
  }

  // Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.type === "dust") pt.vy += 45 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  // Float texts
  for (let i = state.floatTexts.length - 1; i >= 0; i--) {
    const ft = state.floatTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatTexts.splice(i, 1);
  }

  // Pickups
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pk = state.pickups[i];
    pk.life -= dt;
    pk.bob += dt * 4;
    if (pk.life <= 0) { state.pickups.splice(i, 1); continue; }

    // Coleta
    if (Math.abs(pk.x - p.x) < 42 && Math.abs(pk.y - p.y) < 55) {
      if (pk.type === "health") {
        const heal = 28;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        spawnFloatText(p.x, p.y - 80, `+${heal} HP`, "#22c55e", 16);
      } else if (pk.type === "ammo") {
        state.ammo = Math.min(state.maxAmmo, state.ammo + 12);
        spawnFloatText(p.x, p.y - 80, "+12 AMMO", "#fbbf24", 16);
      } else if (pk.type === "relic" && pk.relicKey) {
        activateRelic(pk.relicKey);
      }
      audio.special();
      spawnBurst(pk.x, pk.y, pk.color, 8, 100);
      state.pickups.splice(i, 1);
    }
  }

  // Enemy AI — tenta external, fallback local
  const onHit = (dmg) => {
    if (p.invulnTimer <= 0) {
      const final = Math.round(dmg * diff.dmgMult);
      p.hp = Math.max(0, p.hp - final);
      state.damageTaken += final;
      p.invulnTimer = 0.68;
      applyScreenShake(8, 0.2);
      spawnFloatText(p.x, p.y - 90, `-${final}`, "#ef4444", 18);
      if (p.hp <= 0) {
        state.phase = "gameover";
        if (state.score > state.highScore) state.highScore = state.score;
      }
    }
  };

  try {
    externalUpdateEnemies(state, dt, audio, onHit);
  } catch (_) {
    // fallback local com padrões de boss
    updateLocalEnemyAI(dt, onHit);
  }

  // Always run local boss patterns as enhancement
  updateLocalEnemyAI(dt, onHit);

  // Vitória de wave
  if (state.enemies.length === 0 && state.stageIntroTimer <= 0) {
    const rank = calculateClearRank();
    state.lastClearRank = rank;
    state.score += rank.bonus;

    if (STAGES[state.stageIdx].nextStageId) {
      state.stageIdx += 1;
      state.phase = "menu";
      spawnFloatText(p.x, p.y - 130, rank.label, rank.color, 22);
    } else {
      state.phase = "victory";
      if (state.score > state.highScore) state.highScore = state.score;
    }
  }
}

// -------------------------------------------------
//  DRAW HELPERS
// -------------------------------------------------
function drawLogan(x, y, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath(); ctx.ellipse(0, 12, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#090d16";
  ctx.beginPath(); ctx.arc(-16, 7, 7, 0, Math.PI * 2); ctx.arc(16, 7, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath(); ctx.arc(-16, 7, 3, 0, Math.PI * 2); ctx.arc(16, 7, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-28, 5); ctx.lineTo(-26, -5); ctx.lineTo(-12, -16); ctx.lineTo(10, -16); ctx.lineTo(24, -6); ctx.lineTo(29, 5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#1e3a8a"; ctx.fillRect(-10, -13, 18, 6);
  ctx.fillStyle = "#fef08a"; ctx.fillRect(24, -2, 5, 4);
  ctx.restore();
}

function drawMapLandmarks(t) {
  const seaGrad = ctx.createLinearGradient(0, 320, 1280, 720);
  seaGrad.addColorStop(0, "#0284c7");
  seaGrad.addColorStop(0.55, "#0369a1");
  seaGrad.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = seaGrad;
  ctx.beginPath();
  ctx.moveTo(640, 310);
  ctx.quadraticCurveTo(860, 355, 1280, 340);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.lineTo(0, 560);
  ctx.quadraticCurveTo(320, 520, 640, 310);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const waveX = ((i * 190 + t * 28) % 1240) + 20;
    const waveY = 440 + (i % 4) * 65;
    ctx.beginPath(); ctx.moveTo(waveX, waveY); ctx.lineTo(waveX + 36, waveY); ctx.stroke();
  }

  const hills = [
    { x: 150, y: 150, rx: 220, ry: 75, c: "#14532d" },
    { x: 430, y: 120, rx: 260, ry: 85, c: "#166534" },
    { x: 760, y: 165, rx: 240, ry: 80, c: "#15803d" },
    { x: 1050, y: 145, rx: 210, ry: 75, c: "#166534" },
    { x: 250, y: 430, rx: 210, ry: 68, c: "#14532d" }
  ];
  for (const h of hills) {
    ctx.fillStyle = h.c;
    ctx.beginPath(); ctx.ellipse(h.x, h.y, h.rx, h.ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(140, 175);
  ctx.quadraticCurveTo(460, 265, 760, 355);
  ctx.quadraticCurveTo(960, 430, 1120, 560);
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#475569";
  ctx.beginPath(); ctx.arc(1030, 415, 22, Math.PI, 0); ctx.lineTo(1058, 435); ctx.lineTo(1002, 435); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 12px monospace";
  ctx.fillText("ZONA SUL", 996, 452);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "bold 13px monospace";
  ctx.fillText("BAIXADA FLUMINENSE", 150, 96);
  ctx.fillText("ZONA NORTE", 470, 215);
  ctx.fillText("BARRA / RECREIO", 190, 515);
}

function drawMenuAndMap(dt) {
  const t = performance.now() / 1000;
  const target = STAGES[state.stageIdx];
  const dx = target.mapX - state.loganPos.x;
  const dy = target.mapY - state.loganPos.y;
  if (Math.abs(dx) > 1) state.loganPos.facing = dx > 0 ? 1 : -1;
  state.loganPos.x += dx * Math.min(1, dt * 6);
  state.loganPos.y += dy * Math.min(1, dt * 6);

  if (state.phase === "zooming") {
    state.zoomProgress = Math.min(1, state.zoomProgress + dt * 1.15);
    if (state.zoomProgress >= 1) state.phase = "combat";
  }

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const landGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  landGrad.addColorStop(0, "#1e3a2f");
  landGrad.addColorStop(0.6, "#284b36");
  landGrad.addColorStop(1, "#1b362b");
  ctx.fillStyle = landGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const zoom = 1 + state.zoomProgress * 3.1;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-state.loganPos.x, -state.loganPos.y);

  drawMapLandmarks(t);

  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 6;
  ctx.beginPath();
  STAGES.forEach((s, i) => { if (i === 0) ctx.moveTo(s.mapX, s.mapY); else ctx.lineTo(s.mapX, s.mapY); });
  ctx.stroke();
  ctx.strokeStyle = "#fef08a";
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  STAGES.forEach((s, i) => {
    const active = i === state.stageIdx;
    const pulse = active ? 16 + Math.sin(t * 7) * 3 : 11;
    if (active) {
      ctx.strokeStyle = "rgba(74, 222, 128, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.mapX, s.mapY, pulse + 6, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = active ? "#22c55e" : "#f97316";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.mapX, s.mapY, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.font = active ? "bold 17px monospace" : "bold 14px monospace";
    const labelW = ctx.measureText(s.title).width + 16;
    const lx = s.mapX + 20, ly = s.mapY - 14;
    ctx.fillStyle = active ? "rgba(15, 23, 42, 0.92)" : "rgba(15, 23, 42, 0.78)";
    ctx.strokeStyle = active ? "#4ade80" : "#fbbf24";
    ctx.lineWidth = 2;
    ctx.fillRect(lx, ly, labelW, 24);
    ctx.strokeRect(lx, ly, labelW, 24);
    ctx.fillStyle = active ? "#fde047" : "#f8fafc";
    ctx.fillText(s.title, lx + 8, ly + 17);
  });

  drawLogan(state.loganPos.x, state.loganPos.y - 18, state.loganPos.facing);
  ctx.restore();

  if (state.phase === "menu") {
    const hero = HEROES[state.heroIdx];
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.fillRect(28, 56, 470, 210);
    ctx.strokeRect(28, 56, 470, 210);

    ctx.fillStyle = "#4ade80";
    ctx.font = "bold 15px monospace";
    ctx.fillText(`ROTA: ${target.number || ""} • ${target.line || ""}`, 46, 82);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 24px monospace";
    ctx.fillText(`${hero.name.toUpperCase()}`, 46, 112);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "14px monospace";
    ctx.fillText(`Especial [B]: ${hero.specialName || "—"}  •  Chefe: ${target.bossName || "—"}`, 46, 136);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "13px monospace";
    const lore = target.introText || HERO_LORE[hero.id] || "";
    const words = lore.split(" ");
    let line = "", y = 162;
    for (const w of words) {
      if ((line + w).length > 52) { ctx.fillText(line, 46, y); line = w + " "; y += 18; }
      else line += w + " ";
    }
    ctx.fillText(line, 46, y);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px monospace";
    ctx.fillText("[X/Y] Fase • [B] Trocar Herói • [A] Entrar (Zoom)", 46, 252);

    // Último rank
    if (state.lastClearRank) {
      ctx.fillStyle = state.lastClearRank.color;
      ctx.font = "bold 14px monospace";
      ctx.fillText(`ÚLTIMO CLEAR: ${state.lastClearRank.id}`, 46, 275);
    }
  }
}

function drawStageBackground() {
  if (!state.assets.stageBg) {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const parallax = state.cameraX * 0.12;
  ctx.drawImage(state.assets.stageBg, -parallax * 0.25, 0, canvas.width + 50, canvas.height);
}

function drawCharacterSprite(sheet, cfg, frameIdx, screenX, groundY, zOffset, scaleMul, flipX) {
  const dw = 104 * scaleMul;
  const dh = 126 * scaleMul;
  const dx = screenX - dw / 2;
  const dy = groundY + zOffset - dh + 8;

  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.beginPath();
  ctx.ellipse(screenX, groundY + 6, 30 * scaleMul, 8 * scaleMul, 0, 0, Math.PI * 2);
  ctx.fill();

  const cols = cfg.cols || 3;
  const rows = cfg.rows || 2;
  const baseFrame = (cfg.rowOffset || 0) * cols;
  const index = baseFrame + (frameIdx % Math.max(1, cols * rows));
  return drawGridFrame(ctx, sheet, cols, rows, index, dx, dy, dw, dh, flipX);
}

// -------------------------------------------------
//  COMBAT DRAW + HUD
// -------------------------------------------------
function drawCombatHUD() {
  const p = state.player;
  const hero = HEROES[state.heroIdx];
  const stage = STAGES[state.stageIdx];
  const w = getWeapon();

  // Painel esquerdo
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(14, 10, 340, 92);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 10, 340, 92);

  ctx.fillStyle = "#fde047";
  ctx.font = "bold 14px monospace";
  ctx.fillText(hero.name.toUpperCase(), 26, 30);

  // HP
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(26, 40, 210, 13);
  const hpPct = Math.max(0, p.hp / p.maxHp);
  ctx.fillStyle = hpPct > 0.5 ? "#22c55e" : hpPct > 0.25 ? "#fbbf24" : "#ef4444";
  ctx.fillRect(26, 40, 210 * hpPct, 13);
  ctx.strokeStyle = "#0f172a";
  ctx.strokeRect(26, 40, 210, 13);

  // SP
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(26, 58, 170, 9);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(26, 58, 170 * (p.sp / p.maxSp), 9);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px monospace";
  ctx.fillText(`HP ${Math.ceil(p.hp)}`, 244, 51);
  ctx.fillText(`SP ${Math.floor(p.sp)}`, 204, 66);

  // Arma + munição
  ctx.fillStyle = w.color || "#fbbf24";
  ctx.font = "bold 12px monospace";
  ctx.fillText(`${(w.name || state.weaponKey).toUpperCase()}  [${state.ammo}]`, 26, 88);

  // Relic ativo
  if (p.activeRelic) {
    ctx.fillStyle = p.activeRelic.color || "#e879f9";
    ctx.font = "11px monospace";
    ctx.fillText(`${p.activeRelic.name} ${p.activeRelic.timer.toFixed(1)}s`, 200, 88);
  }

  // Painel direito
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(canvas.width - 290, 10, 276, 92);
  ctx.strokeStyle = "#fbbf24";
  ctx.strokeRect(canvas.width - 290, 10, 276, 92);

  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "right";
  ctx.fillText(String(state.score).padStart(6, "0"), canvas.width - 24, 38);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "13px monospace";
  ctx.fillText(stage.title || "", canvas.width - 24, 58);

  if (state.combo > 1) {
    const rank = getComboRank(state.combo);
    ctx.fillStyle = rank.color;
    ctx.font = "bold 16px monospace";
    ctx.fillText(`x${state.combo}  ${rank.label}`, canvas.width - 24, 82);
  } else {
    ctx.fillStyle = "#64748b";
    ctx.font = "12px monospace";
    ctx.fillText(`TIME ${state.stageTime.toFixed(0)}s`, canvas.width - 24, 82);
  }
  ctx.textAlign = "left";

  // Stage intro
  if (state.stageIntroTimer > 0) {
    const alpha = Math.min(1, state.stageIntroTimer * 1.4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(canvas.width / 2 - 270, 270, 540, 110);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.strokeRect(canvas.width / 2 - 270, 270, 540, 110);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 30px monospace";
    ctx.fillText((stage.title || "STAGE").toUpperCase(), canvas.width / 2, 318);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "16px monospace";
    ctx.fillText(`BOSS: ${stage.bossName || "???"}`, canvas.width / 2, 352);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  }

  // Pause
  if (state.paused) {
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 52px monospace";
    ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "18px monospace";
    ctx.fillText("[P] ou [ESC] CONTINUAR", canvas.width / 2, canvas.height / 2 + 32);
    ctx.textAlign = "left";
  }
}

function drawCombat() {
  let shakeX = 0, shakeY = 0;
  if (state.screenShake.timer > 0) {
    shakeX = (Math.random() - 0.5) * state.screenShake.amount * 2;
    shakeY = (Math.random() - 0.5) * state.screenShake.amount * 2;
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);
  ctx.clearRect(-20, -20, canvas.width + 40, canvas.height + 40);
  drawStageBackground();

  const p = state.player;
  const hero = HEROES[state.heroIdx];
  const pScreenX = p.x - state.cameraX;

  // Anim frame baseado na ação
  const animCfg = ACTION_FRAMES[p.action] || ACTION_FRAMES.idle;
  const frameIdx = animCfg.start + (p.animFrame % animCfg.count);

  const renderList = [{ type: "player", y: p.y, screenX: pScreenX }];
  for (const e of state.enemies) {
    const sx = e.x - state.cameraX;
    if (sx < -140 || sx > canvas.width + 140) continue;
    renderList.push({ type: "enemy", y: e.y, screenX: sx, enemy: e });
  }
  // Pickups também
  for (const pk of state.pickups) {
    renderList.push({ type: "pickup", y: pk.y, screenX: pk.x - state.cameraX, pickup: pk });
  }
  renderList.sort((a, b) => a.y - b.y);

  for (const item of renderList) {
    if (item.type === "player") {
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0) ctx.globalAlpha = 0.4;
      const drew = drawCharacterSprite(state.assets.heroSheet, hero, frameIdx, item.screenX, p.y, p.z, 1.0, p.flip);
      ctx.globalAlpha = 1;
      if (!drew) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(item.screenX - 20, p.y + p.z - 84, 40, 84);
      }
    } else if (item.type === "enemy") {
      const e = item.enemy;
      const scaleMul = e.isBoss ? 1.3 : 1.0;
      const sheet = e.isBoss ? (state.assets.bossSheet || state.assets.enemySheet) : state.assets.enemySheet;
      const enemyCfg = { cols: 3, rows: 2, rowOffset: 0 };
      if (e.flash > 0) ctx.globalAlpha = 0.65 + Math.sin(e.flash * 45) * 0.35;
      const drewEnemy = drawCharacterSprite(sheet, enemyCfg, e.animFrame || 0, item.screenX, e.y, 0, scaleMul, true);
      ctx.globalAlpha = 1;
      if (!drewEnemy) {
        ctx.fillStyle = e.isBoss ? "#9333ea" : "#ef4444";
        ctx.fillRect(item.screenX - 22, e.y - 85, 44, 85);
      }
      // HP bar
      const barW = e.isBoss ? 76 : 48;
      const barY = e.y - (e.isBoss ? 170 : 132);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(item.screenX - barW / 2, barY, barW, 7);
      ctx.fillStyle = e.isBoss ? "#c084fc" : "#22c55e";
      ctx.fillRect(item.screenX - barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), 7);
      if (e.isBoss && e.name) {
        ctx.fillStyle = "#e9d5ff";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(e.name, item.screenX, barY - 6);
        ctx.textAlign = "left";
      }
    } else if (item.type === "pickup") {
      const pk = item.pickup;
      const bobY = Math.sin(pk.bob) * 6;
      ctx.fillStyle = pk.color;
      ctx.beginPath();
      ctx.arc(item.screenX, pk.y + bobY - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(pk.label, item.screenX, pk.y + bobY - 6);
      ctx.textAlign = "left";
    }
  }

  // Projectiles
  for (const pr of state.projectiles) {
    const sx = pr.x - state.cameraX;
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(sx, pr.y, pr.isSpecial ? 13 : (pr.fromEnemy ? 11 : 9), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(sx - Math.sign(pr.vx || 1) * 12, pr.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Particles
  for (const pt of state.particles) {
    const alpha = Math.max(0, pt.life / (pt.maxLife || 0.4));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    const s = pt.size || 5;
    ctx.fillRect(pt.x - state.cameraX - s / 2, pt.y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;

  // Float texts
  for (const ft of state.floatTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${ft.size}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x - state.cameraX, ft.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";

  // Scanlines
  ctx.fillStyle = "rgba(0,0,0,0.07)";
  for (let y = 0; y < canvas.height; y += 3) ctx.fillRect(0, y, canvas.width, 1);

  ctx.restore();
  drawCombatHUD();
}

// -------------------------------------------------
//  MAIN LOOP
// -------------------------------------------------
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const pressed = getJustPressed();

  if (state.phase === "title" || state.phase === "options" || state.phase === "hero_select") {
    updateTitleScreen(dt, pressed);
    drawTitleScreen();
  } else if (state.phase === "menu") {
    if (pressed.X) cycleStage(-1);
    if (pressed.Y) cycleStage(1);
    if (pressed.B) cycleHero(1);
    if (pressed.A) startZoomIntoStage();
    drawMenuAndMap(dt);
  } else if (state.phase === "zooming") {
    drawMenuAndMap(dt);
  } else if (state.phase === "combat") {
    updateCombat(dt, pressed);
    drawCombat();
  } else {
    // victory / gameover
    drawCombat();
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.fillStyle = state.phase === "victory" ? "#4ade80" : "#f87171";
    ctx.font = "bold 50px monospace";
    ctx.fillText(state.phase === "victory" ? "VITÓRIA DA FAMÍLIA!" : "GAME OVER", canvas.width / 2, canvas.height / 2 - 90);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 28px monospace";
    ctx.fillText(`SCORE  ${String(state.score).padStart(6, "0")}`, canvas.width / 2, canvas.height / 2 - 30);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "18px monospace";
    ctx.fillText(`MAX COMBO x${state.maxCombo}   •   KILLS ${state.kills}   •   TIME ${state.stageTime.toFixed(0)}s`, canvas.width / 2, canvas.height / 2 + 10);

    if (state.lastClearRank) {
      ctx.fillStyle = state.lastClearRank.color;
      ctx.font = "bold 26px monospace";
      ctx.fillText(state.lastClearRank.label, canvas.width / 2, canvas.height / 2 + 55);
      ctx.font = "16px monospace";
      ctx.fillText(`+${state.lastClearRank.bonus} pts`, canvas.width / 2, canvas.height / 2 + 82);
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px monospace";
    ctx.fillText("[A / ENTER] VOLTAR AO TÍTULO", canvas.width / 2, canvas.height / 2 + 130);
    ctx.textAlign = "left";

    if (pressed.A) {
      state.phase = "title";
      state.score = 0;
      state.combo = 0;
      state.maxCombo = 0;
      state.kills = 0;
      state.ammo = 24;
      state.damageTaken = 0;
      state.stageTime = 0;
      state.lastClearRank = null;
      state.player.activeRelic = null;
      state.player.speedMul = 1;
      state.player.damageMul = 1;
      state.player.spRegenMul = 1;
    }
  }

  updateHudHeader();
  requestAnimationFrame(loop);
}

updateHudHeader();
requestAnimationFrame(loop);
