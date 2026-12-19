// src/engine/spriteLoader.js
// Loader de sprites, retratos e cenários compatível com assets/manifest.assets.json (v2.0.0)
// Inclui: recorte por grade/estado, recorte regional (top/bottom para sheets duplas),
// remoção de chroma-key (#FF00FF com tolerância + anti-halo básico), cache em memória
// e fallback visual elegante no Canvas caso algum asset falhe ou ainda não exista.

const DEFAULT_CHROMA = {
  enabled: true,
  hex: "#FF00FF",
  tolerance: 28,
};

function hexToRgb(hex) {
  const clean = String(hex || "#FF00FF").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 0, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function resolveAssetUrl(basePath, relPath) {
  if (!relPath || typeof relPath !== "string") return null;
  if (/^(https?:\/\/|data:|blob:|\/|\./i.test(relPath)) return relPath;
  const base = (basePath || "./assets/").endsWith("/")
    ? basePath || "./assets/"
    : `${basePath}/`;
  return `${base}${relPath.replace(/^\/+/, "")}`;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${url}`));
    img.src = url;
  });
}

function applyChromaKeyToImage(img, chromaConfig) {
  const cfg = { ...DEFAULT_CHROMA, ...(chromaConfig || {}) };
  if (!cfg.enabled) return img;

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const target = hexToRgb(cfg.hex);
  const tol = Math.max(0, Number(cfg.tolerance) || 28);
  const softTol = tol * 1.45;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const dist = Math.sqrt(
      (r - target.r) ** 2 + (g - target.g) ** 2 + (b - target.b) ** 2
    );

    if (dist <= tol) {
      data[i + 3] = 0;
    } else if (dist < softTol) {
      const alphaFactor = (dist - tol) / (softTol - tol);
      data[i + 3] = Math.round(data[i + 3] * alphaFactor);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function sliceSheetRegion(source, sheetSlice) {
  if (!sheetSlice || !sheetSlice.region) return source;
  const w = source.width;
  const h = source.height;
  const halfH = Math.floor(h / 2);

  const sy = sheetSlice.region === "bottom" ? halfH : 0;
  const sh = sheetSlice.region === "bottom" ? h - halfH : halfH;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, sy, w, sh, 0, 0, w, sh);
  return canvas;
}

export class SpriteLoader {
  constructor(manifest = null) {
    this.manifest = manifest;
    this.basePath = manifest?.basePath || "./assets/";
    this.chromaKey = { ...DEFAULT_CHROMA, ...(manifest?.chromaKey || {}) };

    this.rawCache = new Map();
    this.keyedCache = new Map();
    this.heroSlices = new Map();
    this.stageAssets = new Map();
    this.portraits = new Map();
    this.failedUrls = new Set();
  }

  static async fromManifestUrl(manifestUrl = "./assets/manifest.assets.json") {
    const res = await fetch(manifestUrl, { cache: "no-cache" });
    if (!res.ok) {
      throw new Error(`Não foi possível ler o manifesto: ${manifestUrl}`);
    }
    const manifest = await res.json();
    const loader = new SpriteLoader(manifest);
    await loader.preloadCore();
    return loader;
  }

  async _loadKeyed(relOrUrl, useChroma = true, cacheTag = "") {
    const url = resolveAssetUrl(this.basePath, relOrUrl);
    if (!url) return null;

    const key = `${useChroma ? "key" : "raw"}:${url}:${cacheTag}`;
    if (this.keyedCache.has(key)) return this.keyedCache.get(key);
    if (this.failedUrls.has(url)) return null;

    try {
      let img = this.rawCache.get(url);
      if (!img) {
        img = await loadImage(url);
        this.rawCache.set(url, img);
      }
      const processed = useChroma
        ? applyChromaKeyToImage(img, this.chromaKey)
        : img;
      this.keyedCache.set(key, processed);
      return processed;
    } catch (_) {
      this.failedUrls.add(url);
      return null;
    }
  }

  async preloadCore() {
    const m = this.manifest;
    if (!m) return;

    const tasks = [];

    if (m.portraits?.rosterSelect) {
      tasks.push(
        this._loadKeyed(m.portraits.rosterSelect, false, "portrait").then((src) => {
          if (src) this.portraits.set("rosterSelect", src);
        })
      );
    }

    const extraKeys = ["enemies", "bosses", "arsenalAndItems"];
    for (const k of extraKeys) {
      if (m.sprites?.[k]) {
        tasks.push(this._loadKeyed(m.sprites[k], true, k));
      }
    }

    const heroes = m.sprites?.heroes || {};
    for (const [heroId, cfg] of Object.entries(heroes)) {
      tasks.push(
        (async () => {
          const keyed = await this._loadKeyed(cfg.sheet, true, `hero:${heroId}`);
          if (!keyed) return;
          const source = cfg.sheetSlice ? sliceSheetRegion(keyed, cfg.sheetSlice) : keyed;
          this.heroSlices.set(heroId, { source, config: cfg });
        })()
      );
    }

    const stages = m.stages || {};
    for (const [stageId, st] of Object.entries(stages)) {
      tasks.push(
        (async () => {
          const [bg, intro, transitionNext] = await Promise.all([
            this._loadKeyed(st.bg, false, `stage:${stageId}:bg`),
            this._loadKeyed(st.intro, false, `stage:${stageId}:intro`),
            st.transitionNext
              ? this._loadKeyed(st.transitionNext, false, `stage:${stageId}:tr`)
              : Promise.resolve(null),
          ]);
          this.stageAssets.set(stageId, { bg, intro, transitionNext });
        })()
      );
    }

    await Promise.allSettled(tasks);
  }

  getHeroSpec(heroId) {
    return this.manifest?.sprites?.heroes?.[heroId] || null;
  }

  getFrameRect(heroId, stateName, frameIndex = 0) {
    const cfg = this.getHeroSpec(heroId);
    if (!cfg) return null;

    const fw = cfg.frameWidth || 128;
    const fh = cfg.frameHeight || 128;
    const states = cfg.states || {};
    const state = states[stateName] || states.idle || { row: 0, frames: 1, startCol: 0 };

    const total = Math.max(1, state.frames || 1);
    const colOffset = state.startCol || 0;
    const col = colOffset + (Math.max(0, frameIndex) % total);
    const row = state.row || 0;

    return {
      sx: col * fw,
      sy: row * fh,
      sw: fw,
      sh: fh,
      pivotX: cfg.pivot?.x ?? Math.floor(fw / 2),
      pivotY: cfg.pivot?.y ?? fh - 8,
      fps: state.fps || 8,
      loop: state.loop !== false,
      totalFrames: total,
    };
  }

  drawHeroFrame(ctx, heroId, stateName, frameIndex, x, y, options = {}) {
    const {
      facing = 1,
      scale = 1,
      alpha = 1,
      flashWhite = false,
    } = options;

    const entry = this.heroSlices.get(heroId);
    const rect = this.getFrameRect(heroId, stateName, frameIndex);

    if (!entry || !entry.source || !rect) {
      this.drawFallbackCharacter(ctx, heroId, stateName, x, y, { facing, scale, alpha });
      return false;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing * scale, scale);

    ctx.drawImage(
      entry.source,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      -rect.pivotX,
      -rect.pivotY,
      rect.sw,
      rect.sh
    );

    if (flashWhite) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.fillRect(-rect.pivotX, -rect.pivotY, rect.sw, rect.sh);
    }

    ctx.restore();
    return true;
  }

  drawStageBackground(ctx, stageId, cameraX, viewWidth, viewHeight, fallbackPalette = null) {
    const stage = this.stageAssets.get(stageId);
    const img = stage?.bg;

    if (!img) {
      this.drawFallbackStage(ctx, stageId, viewWidth, viewHeight, fallbackPalette);
      return false;
    }

    const srcW = img.width || img.naturalWidth;
    const srcH = img.height || img.naturalHeight;
    const drawScale = viewHeight / srcH;
    const scaledW = srcW * drawScale;
    const offsetX = -((cameraX * 0.85) % scaledW);

    ctx.save();
    for (let x = offsetX; x < viewWidth; x += scaledW) {
      ctx.drawImage(img, 0, 0, srcW, srcH, Math.floor(x), 0, Math.ceil(scaledW), viewHeight);
    }
    ctx.restore();
    return true;
  }

  drawFallbackCharacter(ctx, heroId, stateName, x, y, { facing = 1, scale = 1, alpha = 1 } = {}) {
    const palette = {
      andersao: "#f8fafc",
      pripedra: "#10b981",
      andressarians: "#ec4899",
      driellyx: "#f472b6",
    };
    const color = palette[heroId] || "#fbbf24";

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing * scale, scale);

    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 3;
    ctx.fillRect(-18, -96, 36, 86);
    ctx.strokeRect(-18, -96, 36, 86);

    ctx.fillStyle = "#090d16";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(heroId || "HERO").slice(0, 4).toUpperCase(), 0, -56);
    ctx.fillStyle = "#fde047";
    ctx.fillText(String(stateName || "idle").toUpperCase(), 0, -40);

    ctx.restore();
  }

  drawFallbackStage(ctx, stageId, width, height, palette = null) {
    const top = palette?.skyTop || "#1e293b";
    const horizon = palette?.skyHorizon || "#f59e0b";

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, top);
    grad.addColorStop(0.62, horizon);
    grad.addColorStop(0.63, "#1f2937");
    grad.addColorStop(1, "#0f172a");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`[ASSET FALLBACK] ${stageId}`, 16, 64);
  }
}