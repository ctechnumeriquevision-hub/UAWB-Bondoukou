function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier image.'));
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier image.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Impossible de décoder l'image."));
    img.src = src;
  });
}

export async function generateFaviconFromImageUrl(src: string): Promise<string> {
  const img = await loadHtmlImage(src);
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  const scale = Math.min(size / img.width, size / img.height);
  const drawW = Math.max(1, Math.round(img.width * scale));
  const drawH = Math.max(1, Math.round(img.height * scale));
  const dx = Math.round((size - drawW) / 2);
  const dy = Math.round((size - drawH) / 2);

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  return canvas.toDataURL('image/png');
}

export async function processImageFileForBranding(file: File): Promise<{
  logoUrl: string;
  faviconUrl: string;
}> {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawUrl);

  const maxLogoDim = 320;
  const scale = Math.min(1, maxLogoDim / Math.max(img.width, img.height));
  const logoW = Math.max(1, Math.round(img.width * scale));
  const logoH = Math.max(1, Math.round(img.height * scale));

  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = logoW;
  logoCanvas.height = logoH;
  const logoCtx = logoCanvas.getContext('2d');
  let logoUrl = rawUrl;
  if (logoCtx) {
    logoCtx.clearRect(0, 0, logoW, logoH);
    logoCtx.drawImage(img, 0, 0, logoW, logoH);
    const pngAttempt = logoCanvas.toDataURL('image/png');
    logoUrl =
      pngAttempt.length <= 420000 ? pngAttempt : logoCanvas.toDataURL('image/jpeg', 0.85);
  }

  const faviconUrl = await generateFaviconFromImageUrl(logoUrl);
  return { logoUrl, faviconUrl };
}

export async function compressUploadedImage(file: File, maxDim = 640): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  if (rawUrl.length <= 360000) return rawUrl;

  const img = await loadHtmlImage(rawUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, w, h);
  const jpeg = canvas.toDataURL('image/jpeg', 0.82);
  return jpeg.length <= 460000 ? jpeg : canvas.toDataURL('image/jpeg', 0.65);
}
