// IA de inimigos e chefões com patrulha, aproximação em 2.5D, recuo e ataque
export function updateEnemies(state, dt, audio, onPlayerHit) {
  const p = state.player;
  const now = performance.now();

  state.enemies.forEach((e) => {
    if (e.hp <= 0) return;

    if (e.hurtTimer > 0) {
      e.hurtTimer -= dt;
      e.x += (e.knockDir || 1) * 140 * dt;
      e.frame = 2;
      return;
    }

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const distX = Math.abs(dx);
    const distY = Math.abs(dy);

    e.flip = dx < 0;
    const speed = e.isBoss ? 115 : 135;
    const attackRangeX = e.isBoss ? 115 : 88;
    const attackRangeY = 26;

    if (distX > attackRangeX || distY > attackRangeY) {
      const moveX = Math.abs(dx) > attackRangeX ? Math.sign(dx) * speed : 0;
      const moveY = distY > 14 ? Math.sign(dy) * (speed * 0.68) : 0;
      e.x = Math.max(120, Math.min(1180, e.x + moveX * dt));
      e.y = Math.max(465, Math.min(640, e.y + moveY * dt));
      e.frame = Math.floor(now / 180) % 2;
    } else {
      e.attackCooldown = (e.attackCooldown || 0) - dt;
      if (e.attackCooldown <= 0) {
        e.attackCooldown = e.isBoss ? 1.15 : 1.5;
        e.frame = 1;
        audio.hit();
        const dmg = e.isBoss ? 16 : 9;
        if (typeof onPlayerHit === "function") {
          onPlayerHit(dmg, Math.sign(dx) || 1);
        }
      }
    }
  });

  state.enemies = state.enemies.filter((e) => e.hp > 0);
}
