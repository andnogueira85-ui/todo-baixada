import { HEROES, WEAPONS, SPECIAL_RELICS } from "./roster.js";
import { STAGES } from "../stages/stagesConfig.js";
import { loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ArcadeAudio } from "../audio/soundEngine.js";
import { updateEnemies } from "./enemyAI.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const audio = new ArcadeAudio();

const Z_LANE_MIN = 450;
const Z_LANE_MAX = 650;
const Z_HIT_TOLERANCE = 36;
const GRAVITY = 1650;

const HERO_LORE = {
  anderson: "Cabelo baixo com dreads/twists, óculos nerd, cavanhaque longo, camisa branca dobrada, calça marfim, sapato marrom, mochila de notebook e Havaianas. Arma 100%.",
  priscila: "Visual Lara Croft negra com tranças longas e coldres táticos. Força 100%, Velocidade 80%, Agilidade 80%.",
  andressa: "Estética Barbie negra estilosa, cabelo longo liso escuro e visual rosa. Tesoura profissional e navalha de barbeiro.",
  adrielly: "Estatura menor, pele mais clara, óculos, blusa rosa e jeans. Faixas de Muay Thai e enciclopédias pesadas."
};

const state = {
  phase: "menu", // "menu" | "zooming" | "combat" | "victory" | "gameover"
  stageIdx: 0,
  heroIdx: 0,
  score: 0,
  weaponKey: "pistol",
  ammo: 24,
  combo: 0,
  comboTimer: 0,
  zoomProgress: 0,
  loganPos: { x: STAGES[0].mapX, y: STAGES[0].mapY, facing: 1 },
  player: {
    x: 240,
    y: 545, // eixo Z (profundidade na tela)
    z: 0,   // altura acima do chão (negativo = no ar)
    vz: 0,
    hp: 100,
    maxHp: 100,
    sp: 100,
    maxSp: 100,
    invulnTimer: 0,
    flip: false,
    action: "idle", // idle | walk | jump | combo | signature | special
    actionTimer: 0,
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
  prevBtn: { X: false, Y: false, A: false, B: false }
};

function spawnWave() {
  const stage = STAGES[state.stageIdx];
  const hpBoost = state.stageIdx * 20;
  state.enemies = [
    { x: 860, y: 520, hp: 70 + hpBoost, maxHp: 70 + hpBoost, isBoss: false, hurtTimer: 0, attackCooldown: 1.1, lastHitId: -1 },
    { x: 1030, y: 600, hp: 70 + hpBoost, maxHp: 70 + hpBoost, isBoss: false, hurtTimer: 0, attackCooldown: 1.4, lastHitId: -1 },
    { x: 1140, y: 560, hp: 170 + hpBoost * 2, maxHp: 170 + hpBoost * 2, isBoss: true, name: stage.bossName, hurtTimer: 0, attackCooldown: 1.25, lastHitId: -1 }
  ];
  state.projectiles = [];
  state.particles = [];
}

async function initAssets() {
  const stage = STAGES[state.stageIdx];
  state.assets.stageBg = await loadKeyedImage(stage.backgroundPath, { r: -1, g: -1, b: -1 }, 0);
  state.assets.loganImg = await loadKeyedImage("../assets/sprites/logan_2013_marker.png", { r: 255, g: 0, b: 255 }, 48);
  spawnWave();
}

function cycleStage(dir) {
  state.stageIdx = (state.stageIdx + dir + STAGES.length) % STAGES.length;
  updateHudHeader();
}

function cycleHero(dir = 1) {
  state.heroIdx = (state.heroIdx + dir + HEROES.length) % HEROES.length;
  updateHudHeader();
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
  if (stageEl) stageEl.textContent = state.phase === "menu"
    ? `TODO BAIXADA — MAPA RIO: ${stage.title}`
    : `${stage.title} (${stage.zone})`;
  if (infoEl) infoEl.textContent = `1P: ${hero.name.toUpperCase()} • SCORE: ${String(state.score).padStart(6, "0")} • SP: ${Math.floor(state.player.sp)}%`;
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

// Suporte a teclado para testes no PC
const keyMap = { j: "X", x: "X", k: "Y", y: "Y", l: "A", " ": "A", i: "B", b: "B" };
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) state.input.btn[keyMap[k]] = true;
  if (e.key === "ArrowLeft") state.input.mx = -1;
  if (e.key === "ArrowRight") state.input.mx = 1;
  if (e.key === "ArrowUp") state.input.my = -1;
  if (e.key === "ArrowDown") state.input.my = 1;
  if (e.key === "Enter" && state.phase === "menu") startZoomIntoStage();
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) state.input.btn[keyMap[k]] = false;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") state.input.mx = 0;
  if (e.key === "ArrowUp" || e.key === "ArrowDown") state.input.my = 0;
});

function spawnBurst(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    state.particles.push({ x, y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.35, color });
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
      e.x = Math.max(80, Math.min(1200, e.x + dir * knock));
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
  if (p.hitstop > 0) {
    p.hitstop = Math.max(0, p.hitstop - dt);
    return;
  }
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.comboWindow > 0) p.comboWindow -= dt;
  p.sp = Math.min(p.maxSp, p.sp + dt * 4);

  // Pulo (A)
  if (pressed.A && p.z === 0) {
    p.vz = -640;
    p.action = "jump";
  }
  if (p.z < 0 || p.vz < 0) {
    p.z += p.vz * dt;
    p.vz += GRAVITY * dt;
    if (p.z >= 0) { p.z = 0; p.vz = 0; if (p.action === "jump") p.action = "idle"; }
  }

  // Ataques (X = combo leve, Y = golpe assinatura, B = especial)
  if (pressed.B && p.sp >= 35) {
    p.sp -= 50;
    p.action = "special";
    p.actionTimer = 0.5;
    p.invulnTimer = 0.55;
    p.attackId += 1;
    audio.special();
    applyMeleeHit(260, 55, 65);
    const dir = p.flip ? -1 : 1;
    state.projectiles.push({ x: p.x + dir * 40, y: p.y - 50, vx: dir * 680, life: 0.75, color: "#38bdf8", damage: 45 });
  } else if (pressed.Y && p.action !== "special") {
    p.action = "signature";
    p.actionTimer = 0.28;
    p.attackId += 1;
    audio.hit();
    applyMeleeHit(125, 34, 42);
  } else if (pressed.X && !["signature", "special"].includes(p.action)) {
    p.comboStep = (p.comboWindow > 0 && p.comboStep < 3) ? p.comboStep + 1 : 1;
    p.comboWindow = 0.45;
    p.action = "combo";
    p.actionTimer = 0.18;
    p.attackId += 1;
    audio.hit();
    applyMeleeHit(95 + p.comboStep * 10, 14 + p.comboStep * 6, 18 + p.comboStep * 8);
  }

  if (p.actionTimer > 0) {
    p.actionTimer -= dt;
    if (p.actionTimer <= 0) p.action = p.z < 0 ? "jump" : "idle";
  }

  // Movimento 2.5D pela bolinha
  if (["idle", "walk", "jump"].includes(p.action)) {
    if (Math.abs(state.input.mx) > 0.05) p.flip = state.input.mx < 0;
    p.x = Math.max(80, Math.min(1200, p.x + state.input.mx * 320 * dt));
    p.y = Math.max(Z_LANE_MIN, Math.min(Z_LANE_MAX, p.y + state.input.my * 190 * dt));
  }

  // Projéteis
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

  updateEnemies(state, dt, audio, (dmg) => {
    if (p.invulnTimer <= 0) {
      p.hp = Math.max(0, p.hp - dmg);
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
  if (state.assets.loganImg) {
    ctx.drawImage(state.assets.loganImg, -26, -16, 52, 32);
  } else {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-24, -10, 48, 16);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-11, -15, 22, 10);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-17, 5, 10, 5);
    ctx.fillRect(7, 5, 10, 5);
  }
  ctx.restore();
}

function drawMenuAndMap(dt) {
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

  // Zoom-in no mapa focado no Logan 2013
  const zoom = 1 + state.zoomProgress * 3.1;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-state.loganPos.x, -state.loganPos.y);

  // Fundo estilizado do mapa do Rio (Capital + Baixada)
  ctx.fillStyle = "#102038";
  ctx.fillRect(-600, -400, 2600, 1600);

  // Traçado da rota
  ctx.strokeStyle = "#fbbf24";
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  STAGES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.mapX, s.mapY);
    else ctx.lineTo(s.mapX, s.mapY);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Pontos emblemáticos
  STAGES.forEach((s, i) => {
    const active = i === state.stageIdx;
    ctx.fillStyle = active ? "#22c55e" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(s.mapX, s.mapY, active ? 15 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.font = active ? "bold 20px monospace" : "15px monospace";
    ctx.fillText(s.title, s.mapX + 20, s.mapY + 6);
  });

  drawLogan(state.loganPos.x, state.loganPos.y - 22, state.loganPos.facing);
  ctx.restore();

  // Painel de Seleção de Personagem + História
  if (state.phase === "menu") {
    const hero = HEROES[state.heroIdx];
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.fillRect(34, 62, 460, 195);
    ctx.strokeRect(34, 62, 460, 195);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 26px monospace";
    ctx.fillText(hero.name.toUpperCase(), 54, 102);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "15px monospace";
    ctx.fillText(`Especial [B]: ${hero.specialName}`, 54, 128);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "14px monospace";
    const lore = HERO_LORE[hero.id] || "";
    const words = lore.split(" ");
    let line = "", y = 158;
    for (const w of words) {
      if ((line + w).length > 46) {
        ctx.fillText(line, 54, y);
        line = w + " ";
        y += 20;
      } else line += w + " ";
    }
    ctx.fillText(line, 54, y);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px monospace";
    ctx.fillText("[X/Y] Fase  •  [B] Trocar Herói  •  [A] Entrar (Zoom)", 54, 240);
  }
}

function drawCombat() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.assets.stageBg) {
    ctx.drawImage(state.assets.stageBg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, Z_LANE_MIN - 20, canvas.width, Z_LANE_MAX - Z_LANE_MIN + 60);
  }

  // Player
  const p = state.player;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.action === "special" ? "#fbbf24" : p.action === "signature" ? "#f472b6" : "#38bdf8";
  ctx.fillRect(p.x - 24, p.y + p.z - 86, 48, 86);

  // Enemies
  for (const e of state.enemies) {
    ctx.fillStyle = e.hurtTimer > 0 ? "#fff" : "#ef4444";
    ctx.fillRect(e.x - 22, e.y - 78, 44, 78);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(e.x - 24, e.y - 92, 48, 7);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(e.x - 24, e.y - 92, 48 * Math.max(0, e.hp / e.maxHp), 7);
  }

  // Projéteis
  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 14, 0, Math.PI * 2);
    ctx.fill();
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const pressed = getJustPressed();

  if (state.phase === "menu") {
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
    ctx.textAlign = "left";
  }

  updateHudHeader();
  requestAnimationFrame(loop);
}

updateHudHeader();
requestAnimationFrame(loop);
