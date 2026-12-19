const CACHE_VERSION = "todo-baixada-v2.2.0";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSETS_CACHE = `${CACHE_VERSION}-assets`;
const MANIFEST_URL = "./assets/manifest.assets.json";

const CORE_SHELL_FILES = [
  "./",
  "./index.html",
  "./src/index.html",
  "./manifest.json",
  "./assets/manifest.assets.json",
  "./src/data/arsenal.manifest.json",
  "./src/data/stages.manifest.json",
  "./src/engine/main.js",
  "./src/engine/roster.js",
  "./src/engine/spriteLoader.js",
  "./src/engine/scrollingStage.js",
  "./src/engine/enemyAI.js",
  "./src/stages/stagesConfig.js",
  "./src/audio/soundEngine.js"
];

const FALLBACK_RIO_ASSETS = [
  "./assets/portraits/selecao_herois_familia.jpg",
  "./assets/sprites/sprite_anderson.jpg",
  "./assets/sprites/sprite_andressa.jpg",
  "./assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg",
  "./assets/sprites/sprite_inimigos_baixada.jpg",
  "./assets/sprites/sprite_inimigos_autoridades.jpg",
  "./assets/sprites/sprite_chefoes_estacoes.jpg",
  "./assets/sprites/sprite_arsenal_logan2013_itens_vfx.jpg",
  "./assets/stages/stage_01_gramacho_bg.jpg",
  "./assets/stages/stage_02_corte_oito_bg.jpg",
  "./assets/stages/stage_02_corte_oito_intro.jpg",
  "./assets/stages/stage_duque_caxias_bg.jpg",
  "./assets/stages/stage_lapa_bg.jpg",
  "./assets/stages/stage_barra_bg.jpg",
  "./assets/stages/stage_copacabana_bg.jpg",
  "./assets/stages/stage_parque_madureira_bg.jpg",
  "./assets/stages/stage_final_central_do_brasil_bg.jpg",
  "./assets/transitions/transition_gramacho_para_corte_oito.jpg"
];

function extractAssetUrlsFromManifest(manifest) {
  const urls = new Set(FALLBACK_RIO_ASSETS);
  if (!manifest || typeof manifest !== "object") return Array.from(urls);

  const basePath = manifest.basePath || "./assets/";
  const normalize = (relPath) => {
    if (!relPath || typeof relPath !== "string") return null;
    if (relPath.startsWith("./") || relPath.startsWith("/")) return relPath;
    const cleanBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
    return `${cleanBase}${relPath.replace(/^\/+/, "")}`;
  };

  const walk = (node) => {
    if (!node) return;
    if (typeof node === "string") {
      if (/\.(png|jpg|jpeg|webp|ogg|mp3|wav)$/i.test(node)) {
        const resolved = normalize(node);
        if (resolved) urls.add(resolved);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === "object") {
      Object.values(node).forEach(walk);
    }
  };

  walk(manifest.portraits);
  walk(manifest.sprites);
  walk(manifest.stages);
  walk(manifest.audio);

  return Array.from(urls);
}

async function cacheResilient(cache, urls) {
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const response = await fetch(url, { cache: "no-cache" });
        if (response.ok) {
          await cache.put(url, response);
        }
      } catch (_) {}
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      await cacheResilient(shellCache, CORE_SHELL_FILES);

      let assetUrls = FALLBACK_RIO_ASSETS;
      try {
        const res = await fetch(MANIFEST_URL, { cache: "no-cache" });
        if (res.ok) {
          const manifestJson = await res.json();
          assetUrls = extractAssetUrlsFromManifest(manifestJson);
        }
      } catch (_) {}

      const assetsCache = await caches.open(ASSETS_CACHE);
      await cacheResilient(assetsCache, assetUrls);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== ASSETS_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDocumentOrManifest =
    event.request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".json");

  if (isDocumentOrManifest) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          return cached || caches.match("./src/index.html") || caches.match("./index.html");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(async (cached) => {
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          const copy = response.clone();
          const targetCache = url.pathname.includes("/assets/") ? ASSETS_CACHE : SHELL_CACHE;
          caches.open(targetCache).then((cache) => cache.put(event.request, copy));
        }
        return response;
      } catch (_) {
        return new Response("", { status: 504, statusText: "Offline Asset Unavailable" });
      }
    })
  );
});
