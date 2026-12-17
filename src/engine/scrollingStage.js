// scrollingStage.js — Motor de rolagem horizontal das fases (Side-Scrolling + Parallax)
export class ScrollingStage {
  constructor(canvasWidth = 1280, canvasHeight = 720) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.worldWidth = 3840;
    this.cameraX = 0;
    this.cameraLocked = false;
    this.lockMinX = 0;
    this.bgImage = null;
  }

  setStageConfig(config, loadedImage = null) {
    this.worldWidth = config?.bounds?.worldWidth || 3840;
    this.bgImage = loadedImage || null;
    this.cameraX = 0;
    this.cameraLocked = false;
  }

  lockCameraAt(minX) {
    this.cameraLocked = true;
    this.lockMinX = Math.max(0, Math.min(this.worldWidth - this.canvasWidth, minX));
  }

  unlockCamera() {
    this.cameraLocked = false;
  }

  update(playerX, dt = 0.016) {
    const targetX = this.cameraLocked
      ? this.lockMinX
      : Math.max(0, Math.min(this.worldWidth - this.canvasWidth, playerX - this.canvasWidth * 0.35));

    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 7);
    this.cameraX = Math.max(0, Math.min(this.worldWidth - this.canvasWidth, this.cameraX));
    return this.cameraX;
  }

  drawBackground(ctx, parallax = 0.85) {
    if (!this.bgImage) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.canvasHeight);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(0.65, "#334155");
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);
      return;
    }

    const tileW = this.canvasWidth;
    const scrollOffset = this.cameraX * parallax;
    const firstTileIndex = Math.floor(scrollOffset / tileW);
    const offsetInTile = -(scrollOffset % tileW);

    for (let i = 0; i <= 1; i++) {
      const tileIndex = firstTileIndex + i;
      const drawX = Math.round(offsetInTile + i * tileW);
      const mirror = Math.abs(tileIndex) % 2 === 1;

      ctx.save();
      if (mirror) {
        ctx.translate(drawX + tileW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(this.bgImage, 0, 0, tileW, this.canvasHeight);
      } else {
        ctx.drawImage(this.bgImage, drawX, 0, tileW, this.canvasHeight);
      }
      ctx.restore();
    }
  }
}
