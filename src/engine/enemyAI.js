// IA dos inimigos: perseguir, cercar, avisar o golpe, atacar, recuar e investida do chefe.
const LANE_MIN = 450;
const LANE_MAX = 655;
const WORLD_WIDTH = 2560;
const MAX_ATTACKERS = 2; // quantos podem golpear ao mesmo tempo

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function moveTowards(e, tx, ty, speed, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const step = Math.min(dist, speed * dt);
  e.x += (dx / dist) * step;
  e.y += (dy / dist) * step;
}

export function updateEnemies(state, dt, audio, onDamage) {
  const p = state.player;
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  let attackers = state.enemies.filter((e) => e.ai === "windup" || e.ai === "charge").length;

  state.enemies.forEach((e, i) => {
    e.ai = e.ai || "chase";
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.chargeCooldown = Math.max(0, (e.chargeCooldown ?? 3) - dt);

    const enraged = e.isBoss && e.hp < e.maxHp * 0.5;
    const speed = (e.isBoss ? 115 : 135) * (enraged ? 1.35 : 1);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    if (e.ai !== "charge") e.flip = dx < 0;

    // Levou dano: fica atordoado e perde o golpe (o chefe não perde a investida)
    if (e.hurtTimer > 0) {
      e.hurtTimer -= dt;
      if (e.ai !== "charge") e.x += (e.knockDir || 1) * 140 * dt;
      if (e.ai !== "charge") {
        if (e.ai === "windup") e.attackCooldown = 0.5;
        e.ai = "chase";
        return;
      }
    }

    if (e.ai === "windup") {
      // Aviso antes do golpe: dá tempo de desviar ou pular
      e.windup -= dt;
      if (e.windup > 0) return;
      if (e.nextMove === "charge") {
        e.ai = "charge";
        e.chargeTime = 0.6;
        e.chargeDir = dx < 0 ? -1 : 1;
        e.chargeHit = false;
      } else {
        const inReach = Math.abs(dx) <= (e.isBoss ? 115 : 88) && Math.abs(dy) <= 26;
        if (inReach && p.z > -50) {
          onDamage(e.isBoss ? 16 : 9, Math.sign(dx) || 1);
          audio?.hit?.();
        }
        e.ai = "retreat";
        e.retreatTime = e.isBoss ? 0.25 : 0.55;
        e.attackCooldown = enraged ? 0.8 : e.isBoss ? 1.15 : 1.5;
      }
    } else if (e.ai === "charge") {
      e.chargeTime -= dt;
      e.x += e.chargeDir * 520 * dt;
      if (!e.chargeHit && Math.abs(p.x - e.x) < 70 && Math.abs(dy) <= 38 && p.z > -50) {
        e.chargeHit = true;
        onDamage(20, e.chargeDir);
      }
      if (e.chargeTime <= 0) {
        e.ai = "chase";
        e.chargeCooldown = 4;
        e.attackCooldown = 1;
      }
    } else if (e.ai === "retreat") {
      e.retreatTime -= dt;
      moveTowards(e, e.x - Math.sign(dx || 1) * 100, e.y, speed, dt);
      if (e.retreatTime <= 0) e.ai = "chase";
    } else {
      // Cada inimigo mira um lado do herói; quem espera a vez fica mais longe
      const side = i % 2 === 0 ? 1 : -1;
      const canAttack = e.attackCooldown <= 0 && attackers < MAX_ATTACKERS;
      const gap = canAttack ? (e.isBoss ? 90 : 65) : 170;
      const offsetY = canAttack ? 0 : side * 45;
      moveTowards(e, p.x + side * gap, p.y + offsetY, speed, dt);

      const aligned = Math.abs(p.y - e.y) <= 26;
      const near = Math.abs(p.x - e.x) <= (e.isBoss ? 115 : 88);
      if (enraged && aligned && !near && e.chargeCooldown <= 0 && attackers < MAX_ATTACKERS) {
        e.ai = "windup";
        e.nextMove = "charge";
        e.windup = 0.7;
        attackers += 1;
      } else if (canAttack && aligned && near) {
        e.ai = "windup";
        e.nextMove = "punch";
        e.windup = e.isBoss ? 0.5 : 0.4;
        attackers += 1;
      }
    }
  });

  // Evita que os inimigos fiquem empilhados
  for (let i = 0; i < state.enemies.length; i++) {
    for (let j = i + 1; j < state.enemies.length; j++) {
      const a = state.enemies[i];
      const b = state.enemies[j];
      if (Math.abs(a.x - b.x) < 55 && Math.abs(a.y - b.y) < 30) {
        const push = (a.x <= b.x ? -1 : 1) * 60 * dt;
        a.x += push;
        b.x -= push;
      }
    }
  }

  for (const e of state.enemies) {
    e.x = clamp(e.x, 80, WORLD_WIDTH - 80);
    e.y = clamp(e.y, LANE_MIN, LANE_MAX);
  }
}
