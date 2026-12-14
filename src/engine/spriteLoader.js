// Remove fundo chroma-key (#FF00FF) e recorta frames de sprite sheets em grade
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
          if (dr <= tolerance && dg >= 0 && dg <= tolerance && db <= tolerance) {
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
  if (!sheet) return false;
  const fw = sheet.width / cols;
  const fh = sheet.height / rows;
  const col = frameIndex % cols;
  const row = Math.floor(frameIndex / cols) % rows;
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
