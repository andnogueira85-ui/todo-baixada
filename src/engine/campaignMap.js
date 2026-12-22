// src/engine/campaignMap.js
// Mapa interativo inicial da Campanha (Baixada -> Centro -> Zona Sul -> Barra)

export class CampaignMap {
  constructor(canvas, stages = [], onSelectStage = null) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.stages = Array.isArray(stages) ? stages : [];
    this.onSelectStage = typeof onSelectStage === "function" ? onSelectStage : null;
    this.selectedIndex = 0;
    this.hoverIndex = -1;
    this._handleClick = this._onClick.bind(this);
    this._handleMove = this._onMove.bind(this);

    if (this.canvas) {
      this.canvas.addEventListener("click", this._handleClick);
      this.canvas.addEventListener("mousemove", this._handleMove);
    }
  }

  destroy() {
    if (!this.canvas) return;
    this.canvas.removeEventListener("click", this._handleClick);
    this.canvas.removeEventListener("mousemove", this._handleMove);
  }

  setStages(stages = []) {
    this.stages = Array.isArray(stages) ? stages : [];
    if (this.selectedIndex >= this.stages.length) this.selectedIndex = 0;
    this.render();
  }

  setSelectedIndex(index) {
    if (!this.stages.length) return;
    this.selectedIndex = Math.max(0, Math.min(this.stages.length - 1, Number(index) || 0));
    this.render();
  }

  _normalizeCoords(stage, idx, w, h) {
    const rawX = Number(stage?.mapX);
    const rawY = Number(stage?.mapY);
    const nx = Number.isFinite(rawX) ? Math.max(0.08, Math.min(0.92, rawX / 1080)) : (idx + 0.5) / Math.max(1, this.stages.length);
    const ny = Number.isFinite(rawY) ? Math.max(0.18, Math.min(0.84, rawY / 640)) : 0.5;
    return { x: nx * w, y: ny * h };
  }

  _hitTest(clientX, clientY) {
    if (!this.canvas) return -1;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const px = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const py = ((clientY - rect.top) / rect.height) * this.canvas.height;

    for (let i = 0; i < this.stages.length; i++) {
      const pt = this._normalizeCoords(this.stages[i], i, this.canvas.width, this.canvas.height);
      const dist = Math.hypot(px - pt.x, py - pt.y);
      if (dist <= 24) return i;
    }
    return -1;
  }

  _onMove(ev) {
    const idx = this._hitTest(ev.clientX, ev.clientY);
    if (idx !== this.hoverIndex) {
      this.hoverIndex = idx;
      this.canvas.style.cursor = idx >= 0 ? "pointer" : "default";
      this.render();
    }
  }

  _onClick(ev) {
    const idx = this._hitTest(ev.clientX, ev.clientY);
    if (idx >= 0) {
      this.setSelectedIndex(idx);
      if (this.onSelectStage) this.onSelectStage(idx, this.stages[idx]);
    }
  }

  render() {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Fundo estilo carta arcade 16-bit (Baixada / Guanabara / Litoral)
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#0b1526");
    grad.addColorStop(0.55, "#112238");
    grad.addColorStop(1, "#093042");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Grade tática sutil
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Faixa litorânea estilizada
    ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.quadraticCurveTo(w * 0.45, h * 0.68, w, h * 0.86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    const points = this.stages.map((st, i) => this._normalizeCoords(st, i, w, h));

    // Rota conectando as fases na ordem da campanha
    if (points.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      points.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Nós das fases
    points.forEach((pt, i) => {
      const st = this.stages[i];
      const isSelected = i === this.selectedIndex;
      const isHover = i === this.hoverIndex;

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSelected ? 15 : isHover ? 13 : 11, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? "#f59e0b" : isHover ? "#38bdf8" : "#1e293b";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isSelected ? "#fef08a" : "#e2e8f0";
      ctx.stroke();

      // Marcador relíquia Logan 2013 na fase selecionada
      if (isSelected) {
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(pt.x - 10, pt.y - 28, 20, 8);
        ctx.fillStyle = "#090d16";
        ctx.font = "bold 7px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("L13", pt.x, pt.y - 21.5);
      }

      // Número e nome curto
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${st.number || i + 1}`, pt.x, pt.y + 4);

      ctx.fillStyle = isSelected ? "#fde68a" : "#cbd5e1";
      ctx.font = isSelected ? "bold 11px system-ui, sans-serif" : "10px system-ui, sans-serif";
      const label = (st.title || st.id || "").slice(0, 18);
      ctx.fillText(label, pt.x, pt.y + 28);
    });
  }
}