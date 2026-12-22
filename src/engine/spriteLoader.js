@'
// src/engine/spriteLoader.js
// Loader de sprites, retratos e cenarios compativel com assets/manifest.assets.json (v2.3.0)

const DEFAULT_CHROMA = {
  enabled: true,
  hex: "#FF00FF",
  tolerance: 36,
};

function hexToRgb(hex) {
  const clean = String(hex || "#FF00FF").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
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
  const trimmed = relPath.trim();
  if (/^(?:https?:\/\/|data:|blob:|\/|\.\.?\/)/i.test(trimmed)) return trimmed;
  const base = (basePath || "../assets/").endsWith("/")
    ? basePath || "../assets/"
    : `${basePath}/`;
  return `${base}${trimmed.replace(/^\/+/, "")}`;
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

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return img;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return img;

  ctx.drawImage(img, 0, 0);

  try {
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const target = hexToRgb(cfg.hex);
    const tol = Math.max(0, Number(cfg.tolerance) || 36);
    const softTol = tol * 1.45;

    for (let i = 0; i < data.length; i += 4) {
      const dist = Math.hypot(
        data[i] - target.r,
        data[i + 1] - target.g,
        data[i + 2] - target.b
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
  } catch (_) {
    return img;
  }
}

function sliceSheetRegion(source, sheetSlice) {
  if (!sheetSlice || !sheetSlice.region) return source;
  const w = source.width;
  const h = source.height;
  if (!w || !h) return source;

  const halfH = Math.floor(h / 2);
  const sy = sheetSlice.region === "bottom" ? halfH : 0;
  const sh = sheetSlice.region === "bottom" ? h - halfH : halfH;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;

  ctx.drawImage(source, 0, sy, w, sh, 0, 0, w, sh);
  return canvas;
}

export function loadKeyedImage(src, keyColor = { r: 255, g: 0, b: 255 }, tolerance = 48) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const off = document.createElement("canvas");
        off.width = img.width;
        off.height = img.height;
        const octx = off.getContext("2d");
        octx.drawImage(img, 0, 0);
        const data = octx.getImageData(0, 0, off.width, off.height);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          const dr = Math.abs(px[i] - keyColor.r);
          const dg = Math.abs(px[i + 1] - keyColor.g);
          const db = Math.abs(px[i + 2] - keyColor.b);
          if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
            px[i + 3] = 0;
          }
        }
        octx.putImageData(data, 0, 0);
        resolve(off);
      } catch {
        resolve(img);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function drawGridFrame(ctx, sheet, cols, rows, frameIndex, dx, dy, dw, dh, flipX = false) {
  if (!sheet || cols <= 0 || rows <= 0) return false;
  const fw = sheet.width / cols;
  const fh = sheet.height / rows;
  const safeIndex = Math.max(0, Number(frameIndex) || 0);
  const col = safeIndex % cols;
  const row = Math.floor(safeIndex / cols) % rows;

  ctx.save();
  if (flipX) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(sheet, col * fw, row * fh, fw, fh, 0, 0, dw, dh);
  } else {
    ctx.drawImage(sheet, col * fw, row * fh, fw, fh, dx, dy, dw, dh);
  }
  ctx.restore();
  return true;
}

export class SpriteLoader {
  constructor(manifest = null) {
    this.manifest = manifest;
    this.basePath = manifest?.basePath || "../assets/";
    this.chromaKey = { ...DEFAULT_CHROMA, ...(manifest?.chromaKey || {}) };

    this.rawCache = new Map();
    this.keyedCache = new Map();
    this.sheets = new Map();
    this.heroSlices = new Map();
    this.stageAssets = new Map();
    this.portraits = new Map();
    this.failedUrls = new Set();
  }

  static async fromManifestUrl(manifestUrl = "../assets/manifest.assets.json") {
    const res = await fetch(manifestUrl, { cache: "no-cache" });
    if (!res.ok) {
      throw new Error(`Nao foi possivel ler o manifesto: ${manifestUrl}`);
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

    const extraKeys = ["enemies", "enemiesAuthorities", "bosses", "arsenalAndItems"];
    for (const k of extraKeys) {
      if (m.sprites?.[k]) {
        tasks.push(
          this._loadKeyed(m.sprites[k], true, k).then((sheet) => {
            if (sheet) this.sheets.set(k, sheet);
          })
        );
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
            st.bg ? this._loadKeyed(st.bg, false, `stage:${stageId}:bg`) : Promise.resolve(null),
            st.intro ? this._loadKeyed(st.intro, false, `stage:${stageId}:intro`) : Promise.resolve(null),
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

  getHeroSprite(heroId) {
    return this.heroSlices.get(heroId) || null;
  }

  getSheet(key) {
    return this.sheets.get(key) || null;
  }

  getPortrait(key = "rosterSelect") {
    return this.portraits.get(key) || null;
  }

  getStageAssets(stageId) {
    return this.stageAssets.get(stageId) || { bg: null, intro: null, transitionNext: null };
  }

  getStats() {
    return {
      version: this.manifest?.version || "unknown",
      heroesLoaded: this.heroSlices.size,
      sheetsLoaded: this.sheets.size,
      stagesLoaded: this.stageAssets.size,
      failedCount: this.failedUrls.size,
      failedUrls: Array.from(this.failedUrls),
    };
  }
}
'@ | Set-Content -Path .\src\engine\spriteLoader.js -Encoding UTF8

# Bump simples no sw.js para forcar atualizacao do cache no navegador
(Get-Content .\sw.js -Raw) -replace 'todo-baixada-v2\.3\.2', 'todo-baixada-v2.3.3' | Set-Content -Path .\sw.js -Encoding UTF8

git add .\src\engine\spriteLoader.js .\sw.js
git status --short
git commit -m "fix(spriteLoader): padroniza chroma/getters, trata falha de canvas e bump sw v2.3.3"
git push origin main