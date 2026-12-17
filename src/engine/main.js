import { HEROES, WEAPONS, SPECIAL_RELICS } from "./roster.js";
import { STAGES } from "../stages/stagesConfig.js";
import { loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ArcadeAudio } from "../audio/soundEngine.js";
import { updateEnemies } from "./enemyAI.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const audio = new ArcadeAudio();

// Faixa jogável do piso da estação/rua no canvas 1280x720
const Z_LANE_MIN = 450;
const Z_LANE_MAX = 655;
const Z_HIT_TOLERANCE = 38;
const GRAVITY = 1650;
const WORLD_WIDTH = 2560;

const HERO_LORE = {
  anderson: "Cabelo baixo com dreads/twists, óculos nerd, cavanhaque longo, camisa branca dobrada, calça marfim, sapato marrom, mochila de notebook e Havaianas. Arma 100%.",
  priscila: "Visual Lara Croft negra com tranças longas e coldres táticos. Força 100%, Velocidade 80%, Agilidade 80%.",
  andressa: "Estética Barbie negra estilosa, cabelo longo liso escuro e visual rosa. Tesoura profissional e navalha de barbeiro.",
  adrielly: "Estatura menor, pele mais clara, óculos, blusa rosa e jeans. Faixas de Muay Thai e enciclopédias pesadas."
};

const TITLE_MENU_ITEMS = ["GAME START", "HERO SELECT", "OPTION MODE"];
const DIFFICULTIES = [
  { id: "normal", label: "NORMAL", hpMult: 1.0, dmgMult: 1.0 },
  { id: "hard", label: "DIFÍCIL", hpMult: 1.35, dmgMult: 1.25 },
  { id: "arcade", label: "ARCADE", hpMult: 1.7, dmgMult: 1.5 }
];

const state = {
  // Fases: "title" | "options" | "hero_select" | "menu" | "zooming" | "combat" | "victory" | "gameover"
  phase: "title",
  titleCursor: 0,
  optionCursor: 0,
  difficultyIdx: 0,
  stageIdx: 0,
  heroIdx: 0,
  score: 0,
  weaponKey: "pistol",
  ammo: 24,
  combo: 0,
  comboTimer: 0,
  zoomProgress: 0,
  cameraX: 0,
  titleBgScroll: 0,
  titleBlinkTimer: 0,
  loganPos: { x: STAGES[0].mapX, y: STAGES[0].mapY, facing: 1 },
  player: {
    x: 240,
    y: 555,
    z: 0,
    vz: 0,
    hp: 100,
    maxHp: 100,
    sp: 100,
    maxSp: 100,
    invulnTimer: 0,
    flip: false,
    action: "idle",
    actionTimer: 0,
    animTimer: 0,
    animFrame: 0,
    comboStep: 0,
    comboWindow: 0,
    attackId: 0,
    hitstop: 0
  },
  enemies: [],
  projectiles: [],
  particles: [],
  assets: {},
  input: { mx: 0, my: 0, btn: { X: false, Y: false, A: false, B: false } },
  prevBtn: { X: false, Y: false, A: false, B: false },
  navLock: false
};

// Carrega o fundo da estação inicial para a tela de título estilo Mega Man
(async () => {
  state.assets.titleBg = await loadKeyedImage(STAGES[0].backgroundPath, { r: -1, g: -1, b: -1 }, 0);
  const hero = HEROES[state.heroIdx];
  state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
})();

function spawnWave() {
  const stage = STAGES[state.stageIdx];
  const diff = DIFFICULTIES[state.difficultyIdx];
  const hpBoost = state.stageIdx * 20;
  const baseHp = Math.round((70 + hpBoost) * diff.hpMult);
  const bossHp = Math.round((170 + hpBoost * 2) * diff.hpMult);
  state.enemies = [
    { x: 640, y: 525, hp: baseHp, maxHp: baseHp, isBoss: false, hurtTimer: 0, attackCooldown: 1.1, lastHitId: -1, animTimer: 0, animFrame: 0 },
    { x: 960, y: 585, hp: baseHp, maxHp: baseHp, isBoss: false, hurtTimer: 0, attackCooldown: 1.35, lastHitId: -1, animTimer: 0, animFrame: 0 },
    { x: 1180, y: 555, hp: bossHp, maxHp: bossHp, isBoss: true, name: stage.bossName, hurtTimer: 0, attackCooldown: 1.25, lastHitId: -1, animTimer: 0, animFrame: 0 }
  ];
  state.projectiles = [];
  state.particles = [];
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

  state.assets.stageBg = await loadKeyedImage(stage.backgroundPath, { r: -1, g: -1, b: -1 }, 0);
  state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
  state.assets.enemySheet = await loadKeyedImage("../assets/sprites/sprite_inimigos_baixada.jpg", { r: 255, g: 0, b: 255 }, 55);
  state.assets.bossSheet = await loadKeyedImage("../assets/sprites/sprite_chefoes_estacoes.jpg", { r: 255, g: 0, b: 255 }, 55);
  state.assets.arsenalSheet = await loadKeyedImage("../assets/sprites/sprite_arsenal_logan2013_itens_vfx.jpg", { r: 255, g: 0, b: 255 }, 55);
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
  state.assets.heroSheet = await loadKeyedImage(hero.spritePath, { r: 255, g: 0, b: 255 }, 55);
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
    if (infoEl) infoEl.textContent = `1P: ${hero.name.toUpperCase()} • SCORE: ${String(state.score).padStart(6, "0")} • SP: ${Math.floor(state.player.sp)}%`;
  } else {
    if (stageEl) stageEl.textContent = `${stage.title} (${stage.zone})`;
    if (infoEl) infoEl.textContent = `1P: ${hero.name.toUpperCase()} • HP: ${Math.ceil(state.player.hp)} • SP: ${Math.floor(state.player.sp)}%`;
  }
}

// --- CONTROLE ANALÓGICO BOLINHA (THUMBSTICK) ---
const stickZone = document.getElementById("stick-zone");
const stickKnob = document.getElementById("stick-knob");
let stickPointerId = null;
const maxRadius = 36;
const deadzone = 0.15;
let menuStepLock = false;

function handleStick(clientX, clientY) {
  const rect = stickZone.getBoundingClientRect();
  let dx = clientX - (rect.left + rect.width / 2);
  let dy = clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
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
  stickKnob.style.transform = "translate(0px, 0px)";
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

// --- BOTÕES X, Y, A, B ---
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
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) state.input.btn[keyMap[k]] = false;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight" || k === "a" || k === "d") state.input.mx = 0;
  if (e.key === "ArrowUp" || e.key === "ArrowDown" || k === "w" || k === "s") state.input.my = 0;
});

function spawnBurst(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    state.particles.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.35, color });
  }
}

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

// --- TELA DE TÍTULO ESTILO MEGA MAN ---
function updateTitleScreen(dt, pressed) {
  state.titleBlinkTimer += dt;
  state.titleBgScroll = (state.titleBgScroll + dt * 18) % 240;

  if (Math.abs(state.input.my) < 0.35 && Math.abs(state.input.mx) < 0.35) {
    state.navLock = false;
  }

  if (state.phase === "title") {
    if (!state.navLock && state.input.my > 0.6) {
      state.titleCursor = (state.titleCursor + 1) % TITLE_MENU_ITEMS.length;
      state.navLock = true;
      audio.hit();
    } else if (!state.navLock && state.input.my < -0.6) {
      state.titleCursor = (state.titleCursor - 1 + TITLE_MENU_ITEMS.length) % TITLE_MENU_ITEMS.length;
      state.navLock = true;
      audio.hit();
    }
    if (pressed.X) {
      state.titleCursor = (state.titleCursor - 1 + TITLE_MENU_ITEMS.length) % TITLE_MENU_ITEMS.length;
      audio.hit();
    }
    if (pressed.Y) {
      state.titleCursor = (state.titleCursor + 1) % TITLE_MENU_ITEMS.length;
      audio.hit();
    }
    if (pressed.A) {
      audio.special();
      if (state.titleCursor === 0) state.phase = "menu";
      else if (state.titleCursor === 1) state.phase = "hero_select";
      else if (state.titleCursor === 2) {
        state.optionCursor = 0;
        state.phase = "options";
      }
    }
  } else if (state.phase === "options") {
    if (!state.navLock && (state.input.my > 0.6 || state.input.my < -0.6)) {
      state.optionCursor = (state.optionCursor + 1) % 3;
      state.navLock = true;
      audio.hit();
    }
    if (pressed.X || (!state.navLock && state.input.mx < -0.6)) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) {
        state.difficultyIdx = (state.difficultyIdx - 1 + DIFFICULTIES.length) % DIFFICULTIES.length;
      }
      state.navLock = true;
      audio.hit();
    }
    if (pressed.Y || (!state.navLock && state.input.mx > 0.6)) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) {
        state.difficultyIdx = (state.difficultyIdx + 1) % DIFFICULTIES.length;
      }
      state.navLock = true;
      audio.hit();
    }
    if (pressed.A) {
      if (state.optionCursor === 0) audio.toggleMute();
      else if (state.optionCursor === 1) {
        state.difficultyIdx = (state.difficultyIdx + 1) % DIFFICULTIES.length;
      } else {
        state.phase = "title";
      }
      audio.hit();
    }
    if (pressed.B) {
      state.phase = "title";
      audio.hit();
    }
  } else if (state.phase === "hero_select") {
    if (pressed.X || (!state.navLock && state.input.mx < -0.6)) {
      cycleHero(-1);
      state.navLock = true;
      audio.hit();
    }
    if (pressed.Y || (!state.navLock && state.input.mx > 0.6)) {
      cycleHero(1);
      state.navLock = true;
      audio.hit();
    }
    if (pressed.A) {
      audio.special();
      state.phase = "menu";
    }
    if (pressed.B) {
      audio.hit();
      state.phase = "title";
    }
  }
}

function drawTitleScreen() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Fundo da estação com escurecimento dramático estilo arcade 16-bit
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

  // Faixa de scanlines sutis
  ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }

  // Logo principal estilo Mega Man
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

  if (state.phase === "title") {
    // Menu central estilo Mega Man X (GAME START / HERO SELECT / OPTION MODE)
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
    // Sub-painel OPTION MODE
    const bx = canvas.width / 2 - 250;
    const by = 290;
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
    // Tela HERO SELECT antes do mapa
    const hero = HEROES[state.heroIdx];
    const bx = canvas.width / 2 - 330;
    const by = 270;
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
    ctx.fillText(`${hero.tag}  •  ESPECIAL: ${hero.specialName}`, canvas.width / 2, by + 76);

    // Prévia do sprite do herói
    if (state.assets.heroSheet) {
      drawGridFrame(
        ctx,
        state.assets.heroSheet,
        hero.cols || 3,
        hero.rows || 2,
        (hero.rowOffset || 0) * (hero.cols || 3),
        canvas.width / 2 - 64,
        by + 92,
        128,
        148,
        false
      );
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

function applyMeleeHit(rangeX, damage, knock) {
  const p = state.player;
  const dir = p.flip ? -1 : 1;
  for (const e of state.enemies) {
    if (e.hp <= 0 || e.lastHitId === p.attackId) continue;
    const inFront = (e.x - p.x) * dir >= -20;
    if (inFront && Math.abs(e.x - p.x) <= rangeX && Math.abs(e.y - p.y) <= Z_HIT_TOLERANCE) {
      e.hp -= damage;
      e.hurtTimer = 0.22;
      e.knockDir = dir;
      e.x = Math.max(80, Math.min(WORLD_WIDTH - 80, e.x + dir * knock));
      e.lastHitId = p.attackId;
      p.hitstop = 0.045;
      p.sp = Math.min(p.maxSp, p.sp + 7);
      state.combo += 1;
      state.comboTimer = 2.2;
      state.score += 100 * state.combo;
      spawnBurst(e.x, e.y - 60, "#fbbf24", 8);
      audio.hit();
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function updateCombat(dt, pressed) {
  const p = state.player;
  const diff = DIFFICULTIES[state.difficultyIdx];
  if (p.hitstop > 0) {
    p.hitstop = Math.max(0, p.hitstop - dt);
    return;
  }
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.comboWindow > 0) p.comboWindow -= dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  p.sp = Math.min(p.maxSp, p.sp + dt * 4);

  if (pressed.A && p.z === 0) {
    p.vz = -640;
    p.action = "jump";
  }
  if (p.z < 0 || p.vz < 0) {
    p.z += p.vz * dt;
    p.vz += GRAVITY * dt;
    if (p.z >= 0) { p.z = 0; p.vz = 0; if (p.action === "jump") p.action = "idle"; }
  }

  if (pressed.B && p.sp >= 35) {
    p.sp -= 50;
    p.action = "special";
    p.actionTimer = 0.5;
    p.invulnTimer = 0.55;
    p.attackId += 1;
    audio.special();
    applyMeleeHit(260, 56, 65);
    const dir = p.flip ? -1 : 1;
    state.projectiles.push({ x: p.x + dir * 40, y: p.y - 50, vx: dir * 700, life: 0.78, color: "#38bdf8", damage: 45 });
  } else if (pressed.Y && p.action !== "special") {
    p.action = "signature";
    p.actionTimer = 0.24;
    p.attackId += 1;
    const dir = p.flip ? -1 : 1;
    state.projectiles.push({ x: p.x + dir * 40, y: p.y - 50, vx: dir * 760, life: 0.65, color: "#fbbf24", damage: 30 });
    audio.hit();
  } else if (pressed.X && !["signature", "special"].includes(p.action)) {
    p.comboStep = (p.comboWindow > 0 && p.comboStep < 3) ? p.comboStep + 1 : 1;
    p.comboWindow = 0.45;
    p.action = "combo";
    p.actionTimer = 0.18;
    p.attackId += 1;
    audio.hit();
    applyMeleeHit(98 + p.comboStep * 10, 16 + p.comboStep * 6, 18 + p.comboStep * 8);
  }

  if (p.actionTimer > 0) {
    p.actionTimer -= dt;
    if (p.actionTimer <= 0) p.action = p.z < 0 ? "jump" : "idle";
  }

  let moving = false;
  if (["idle", "walk", "jump"].includes(p.action)) {
    if (Math.abs(state.input.mx) > 0.05) p.flip = state.input.mx < 0;
    const prevX = p.x;
    const prevY = p.y;
    p.x = Math.max(80, Math.min(WORLD_WIDTH - 80, p.x + state.input.mx * 320 * dt));
    p.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, p.y + state.input.my * 190 * dt));
    moving = Math.hypot(p.x - prevX, p.y - prevY) > 0.1;
    if (p.z === 0) p.action = moving ? "walk" : "idle";
  }

  p.animTimer += dt;
  if (p.animTimer >= 0.14) {
    p.animTimer = 0;
    p.animFrame = (p.animFrame + 1) % 6;
  }

  for (const e of state.enemies) {
    e.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, e.y));
    e.animTimer = (e.animTimer || 0) + dt;
    if (e.animTimer >= 0.18) {
      e.animTimer = 0;
      e.animFrame = ((e.animFrame || 0) + 1) % 6;
    }
  }

  const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - canvas.width, p.x - canvas.width * 0.35));
  state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 8);

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.life -= dt;
    for (const e of state.enemies) {
      if (Math.abs(e.x - pr.x) < 38 && Math.abs(e.y - pr.y) < Z_HIT_TOLERANCE) {
        e.hp -= pr.damage;
        e.hurtTimer = 0.25;
        pr.life = 0;
        spawnBurst(e.x, e.y - 50, pr.color, 10);
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    if (pr.life <= 0) state.projectiles.splice(i, 1);
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  updateEnemies(state, dt, audio, (dmg) => {
    if (p.invulnTimer <= 0) {
      p.hp = Math.max(0, p.hp - Math.round(dmg * diff.dmgMult));
      p.invulnTimer = 0.6;
      if (p.hp <= 0) state.phase = "gameover";
    }
  });

  if (state.enemies.length === 0) {
    if (STAGES[state.stageIdx].nextStageId) {
      state.stageIdx += 1;
      state.phase = "menu";
    } else {
      state.phase = "victory";
    }
  }
}

function drawLogan(x, y, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);

  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#090d16";
  ctx.beginPath();
  ctx.arc(-16, 7, 7, 0, Math.PI * 2);
  ctx.arc(16, 7, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(-16, 7, 3, 0, Math.PI * 2);
  ctx.arc(16, 7, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-28, 5);
  ctx.lineTo(-26, -5);
  ctx.lineTo(-12, -16);
  ctx.lineTo(10, -16);
  ctx.lineTo(24, -6);
  ctx.lineTo(29, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1e3a8a";
  ctx.fillRect(-10, -13, 18, 6);

  ctx.fillStyle = "#fef08a";
  ctx.fillRect(24, -2, 5, 4);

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
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.lineTo(0, 560);
  ctx.quadraticCurveTo(320, 520, 640, 310);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const waveX = ((i * 190 + t * 28) % 1240) + 20;
    const waveY = 440 + (i % 4) * 65;
    ctx.beginPath();
    ctx.moveTo(waveX, waveY);
    ctx.lineTo(waveX + 36, waveY);
    ctx.stroke();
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
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, h.rx, h.ry, 0, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.beginPath();
  ctx.arc(1030, 415, 22, Math.PI, 0);
  ctx.lineTo(1058, 435);
  ctx.lineTo(1002, 435);
  ctx.closePath();
  ctx.fill();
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
  STAGES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.mapX, s.mapY);
    else ctx.lineTo(s.mapX, s.mapY);
  });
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
      ctx.beginPath();
      ctx.arc(s.mapX, s.mapY, pulse + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = active ? "#22c55e" : "#f97316";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.mapX, s.mapY, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = active ? "bold 17px monospace" : "bold 14px monospace";
    const labelW = ctx.measureText(s.title).width + 16;
    const lx = s.mapX + 20;
    const ly = s.mapY - 14;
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
    ctx.fillText(`ROTA: ${target.number} • ${target.line}`, 46, 82);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 24px monospace";
    ctx.fillText(`${hero.name.toUpperCase()}`, 46, 112);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "14px monospace";
    ctx.fillText(`Especial [B]: ${hero.specialName}  •  Chefe: ${target.bossName}`, 46, 136);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "13px monospace";
    const lore = target.introText || HERO_LORE[hero.id] || "";
    const words = lore.split(" ");
    let line = "", y = 162;
    for (const w of words) {
      if ((line + w).length > 52) {
        ctx.fillText(line, 46, y);
        line = w + " ";
        y += 18;
      } else line += w + " ";
    }
    ctx.fillText(line, 46, y);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px monospace";
    ctx.fillText("[X/Y] Fase • [B] Trocar Herói • [A] Entrar (Zoom)", 46, 252);
  }
}

function drawStageBackground() {
  if (!state.assets.stageBg) {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }
  ctx.drawImage(state.assets.stageBg, 0, 0, canvas.width, canvas.height);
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

function drawCombat() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawStageBackground();

  const p = state.player;
  const hero = HEROES[state.heroIdx];
  const pScreenX = p.x - state.cameraX;

  const renderList = [];
  renderList.push({ type: "player", y: p.y, screenX: pScreenX });

  for (const e of state.enemies) {
    const sx = e.x - state.cameraX;
    if (sx < -120 || sx > canvas.width + 120) continue;
    renderList.push({ type: "enemy", y: e.y, screenX: sx, enemy: e });
  }

  renderList.sort((a, b) => a.y - b.y);

  for (const item of renderList) {
    if (item.type === "player") {
      const drew = drawCharacterSprite(
        state.assets.heroSheet,
        hero,
        p.animFrame,
        item.screenX,
        p.y,
        p.z,
        1.0,
        p.flip
      );
      if (!drew) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(item.screenX - 20, p.y + p.z - 84, 40, 84);
      }
    } else if (item.type === "enemy") {
      const e = item.enemy;
      const scaleMul = e.isBoss ? 1.25 : 1.0;
      const sheet = e.isBoss ? (state.assets.bossSheet || state.assets.enemySheet) : state.assets.enemySheet;
      const enemyCfg = { cols: 3, rows: 2, rowOffset: 0 };
      const drewEnemy = drawCharacterSprite(
        sheet,
        enemyCfg,
        e.animFrame || 0,
        item.screenX,
        e.y,
        0,
        scaleMul,
        true
      );
      if (!drewEnemy) {
        ctx.fillStyle = e.isBoss ? "#9333ea" : "#ef4444";
        ctx.fillRect(item.screenX - 20, e.y - 80, 40, 80);
      }
      const barW = e.isBoss ? 68 : 48;
      const barY = e.y - (e.isBoss ? 158 : 128);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(item.screenX - barW / 2, barY, barW, 6);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(item.screenX - barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), 6);
    }
  }

  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(pr.x - state.cameraX, pr.y, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - state.cameraX, pt.y, 6, 6);
  }
}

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
    drawCombat();
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 46px monospace";
    ctx.textAlign = "center";
    ctx.fillText(state.phase === "victory" ? "VITÓRIA DA FAMÍLIA!" : "GAME OVER", canvas.width / 2, canvas.height / 2);
    ctx.font = "20px monospace";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("[A / ENTER] VOLTAR AO TÍTULO", canvas.width / 2, canvas.height / 2 + 54);
    ctx.textAlign = "left";
    if (pressed.A) {
      state.phase = "title";
      state.score = 0;
    }
  }

  updateHudHeader();
  requestAnimationFrame(loop);
}

updateHudHeader();
requestAnimationFrame(loop);
