import { HEROES, WEAPONS, SPECIAL_RELICS } from "./roster.js";
import { STAGES } from "../stages/stagesConfig.js";
import { loadKeyedImage, drawGridFrame } from "./spriteLoader.js";
import { ArcadeAudio } from "../audio/soundEngine.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const audio = new ArcadeAudio();

const state = {
  phase: "intro", // "intro" | "combat" | "transition" | "victory"
  stageIdx: 0,
  heroIdx: 0,
  score: 0,
  weaponKey: "pistol",
  ammo: 24,
  relic: SPECIAL_RELICS[0],
  player: { x: 240, y: 540, z: 0, vz: 0, vx: 0, vy: 0, hp: 100, flip: false, animTimer: 0, frame: 0, action: "idle" },
  enemies: [],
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
  state.enemies = [
    { x: 860, y: 530, hp: 60, isBoss: false, frame: 0, flip: true },
    { x: 1020, y: 585, hp: 60, isBoss: false, frame: 1, flip: true },
    { x: 1120, y: 550, hp: 160, isBoss: true, name: stage.bossName, frame: 0, flip: true }
  ];
}

function selectWeapon(key) {
  state.weaponKey = key;
  state.ammo = WEAPONS[key].ammo;
}

function performAttack() {
  audio.unlock();
  const hero = HEROES[state.heroIdx];
  const w = WEAPONS[state.weaponKey];
  if (state.weaponKey !== "melee" && state.ammo > 0) {
    state.player.action = "shoot";
    const mult = hero.id === "anderson" ? 1.5 : 1.0;
    audio.shot(state.weaponKey);
    state.enemies.forEach((e) => {
      if (Math.abs(e.x - state.player.x) <= w.range && Math.abs(e.y - state.player.y) <= 65) {
        e.hp -= Math.round(w.damage * mult);
        state.score += 150;
      }
    });
    if (Number.isFinite(state.ammo)) {
      state.ammo -= 1;
      if (state.ammo <= 0) selectWeapon("melee");
    }
  } else {
    state.player.action = "attack";
    audio.hit();
    const strBonus = hero.id === "priscila" ? 1.6 : 1.0;
    state.enemies.forEach((e) => {
      if (Math.abs(e.x - state.player.x) <= 115 && Math.abs(e.y - state.player.y) <= 55) {
        e.hp -= Math.round(w.damage * strBonus);
        state.score += 100;
      }
    });
  }
  state.player.animTimer = 0.25;
}

function performSpecial() {
  audio.unlock();
  state.player.action = "special";
  state.player.animTimer = 0.45;
  if (state.relic?.id === "logan_2013") {
    audio.loganHorn();
  } else {
    audio.special();
  }
  state.enemies.forEach((e) => {
    if (Math.abs(e.x - state.player.x) <= 260) {
      e.hp -= 55;
      state.score += 250;
    }
  });
}

function jump() {
  if (state.player.z === 0) {
    state.player.vz = -520;
  }
}

function advanceFlow() {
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
  if (state.keys.has("ArrowLeft")) { vx = -240 * speedScale; state.player.flip = true; }
  if (state.keys.has("ArrowRight")) { vx = 240 * speedScale; state.player.flip = false; }
  if (state.keys.has("ArrowUp")) vy = -150 * speedScale;
  if (state.keys.has("ArrowDown")) vy = 150 * speedScale;

  if (state.phase === "combat") {
    state.player.x = Math.max(80, Math.min(1180, state.player.x + vx * dt));
    state.player.y = Math.max(460, Math.min(640, state.player.y + vy * dt));
  }

  if (state.player.z < 0 || state.player.vz < 0) {
    state.player.z += state.player.vz * dt;
    state.player.vz += 1400 * dt;
    if (state.player.z >= 0) { state.player.z = 0; state.player.vz = 0; }
  }

  if (state.player.animTimer > 0) {
    state.player.animTimer -= dt;
    if (state.player.animTimer <= 0) state.player.action = "idle";
  }

  state.player.frame = (Math.floor(performance.now() / 160)) % 6;
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  if (state.phase === "combat" && state.enemies.length === 0) {
    advanceFlow();
  }

  const stage = STAGES[state.stageIdx];
  document.getElementById("hudStage").textContent = `FASE ${stage.number}: ${stage.title}`;
  document.getElementById("hudHero").textContent = `${hero.name.toUpperCase()} • ${WEAPONS[state.weaponKey].label}`;
  document.getElementById("hudScore").textContent = `PONTOS: ${String(state.score).padStart(6, "0")}`;
}

function drawPlayer() {
  const hero = HEROES[state.heroIdx];
  const px = state.player.x - 64;
  const py = state.player.y - 140 + state.player.z;

  // Sombra elíptica de profundidade 2.5D
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(state.player.x, state.player.y + 8, 42, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  let drawn = false;
  if (hero.id === "anderson" && state.assets.andersonSheet) {
    const idx = state.player.action === "shoot" ? 2 : state.player.action === "special" ? 5 : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.andersonSheet, 3, 2, idx, px, py, 136, 150, state.player.flip);
  } else if (hero.id === "andressa" && state.assets.andressaSheet) {
    const idx = state.player.action === "attack" ? 2 : state.player.action === "special" ? 5 : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.andressaSheet, 3, 2, idx, px, py, 136, 150, state.player.flip);
  } else if ((hero.id === "priscila" || hero.id === "adrielly") && state.assets.familySheet) {
    const base = hero.rowOffset === 1 ? 4 : 0;
    const offset = state.player.action === "shoot" ? 2 : state.player.action === "special" ? 3 : state.player.frame % 2;
    drawn = drawGridFrame(ctx, state.assets.familySheet, 4, 2, base + offset, px, py, 136, 150, state.player.flip);
  }

  if (!drawn) {
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(px + 34, py + 24, 68, 110);
  }
}

function render() {
  const stage = STAGES[state.stageIdx];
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
    return;
  }

  if (state.assets.stageBg) {
    ctx.drawImage(state.assets.stageBg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Desenha inimigos e chefão
  state.enemies.forEach((e) => {
    const w = e.isBoss ? 168 : 128;
    const h = e.isBoss ? 185 : 145;
    const sheet = e.isBoss ? state.assets.bossSheet : state.assets.enemySheet;
    const cols = e.isBoss ? 3 : 4;
    const rows = 2;
    const ok = drawGridFrame(ctx, sheet, cols, rows, e.frame, e.x - w / 2, e.y - h + 8, w, h, true);
    if (!ok) {
      ctx.fillStyle = e.isBoss ? "#f59e0b" : "#ef4444";
      ctx.fillRect(e.x - 30, e.y - 90, 60, 90);
    }
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(e.x - 35, e.y - h - 8, 70, 8);
    ctx.fillStyle = e.isBoss ? "#f59e0b" : "#ef4444";
    ctx.fillRect(e.x - 35, e.y - h - 8, Math.max(0, (e.hp / (e.isBoss ? 160 : 60)) * 70), 8);
  });

  drawPlayer();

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
    ctx.fillText(`Pontuação final: ${state.score} • Relíquia: ${state.relic.name}`, 160, 330);
  }
}

// Controles touch e teclado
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
  if (e.code === "KeyZ" || e.code === "Space") performAttack();
  if (e.code === "KeyX") performSpecial();
  if (e.code === "KeyC") jump();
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
