// spriteLoader.js — Recorte seguro sem sobreposição + chroma-key (#FF00FF)
export function loadKeyedImage(src, keyColor = { r: 255, g: 0, b: 255 }, tolerance = 56) {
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
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const dr = Math.abs(r - keyColor.r);
          const dg = Math.abs(g - keyColor.g);
          const db = Math.abs(b - keyColor.b);
          if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
            px[i + 3] = 0;
          } else if (r > 190 && b > 190 && g < 90 && (r + b) > g * 4) {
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

export function drawGridFrame(
  ctx,
  sheet,
  cols,
  rows,
  frameIndex,
  dx,
  dy,
  dw,
  dh,
  flipX = false,
  insetPx = 2
) {
  if (!sheet) return false;
  const fw = sheet.width / cols;
  const fh = sheet.height / rows;
  const col = frameIndex % cols;
  const row = Math.floor(frameIndex / cols) % rows;

  const sx = Math.floor(col * fw) + insetPx;
  const sy = Math.floor(row * fh) + insetPx;
  const sw = Math.max(1, Math.floor(fw) - insetPx * 2);
  const sh = Math.max(1, Math.floor(fh) - insetPx * 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(Math.round(dx + dw), Math.round(dy));
    ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, Math.round(dw), Math.round(dh));
  } else {
    ctx.drawImage(sheet, sx, sy, sw, sh, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
  }
  ctx.restore();
  return true;
}

export function sortEntitiesByDepth(entities) {
  return [...entities].sort((a, b) => (a.y || 0) - (b.y || 0));
}
