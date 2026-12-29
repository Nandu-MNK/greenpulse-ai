import type { UploadedImageMeta } from "@/lib/domain/schemas";

/**
 * Computes a simple normalized Laplacian-style edge variance score (0 = very blurry, 1 = crisp)
 * on a downsampled grayscale canvas to flag poor-quality leaf/soil photos before upload.
 */
function estimateBlurScore(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const sampleW = Math.min(w, 128);
  const sampleH = Math.min(h, 128);
  const img = ctx.getImageData(0, 0, sampleW, sampleH).data;
  const gray = new Float32Array(sampleW * sampleH);
  for (let i = 0; i < sampleW * sampleH; i++) {
    gray[i] = 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
  }
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap =
        4 * gray[idx] -
        gray[idx - 1] -
        gray[idx + 1] -
        gray[idx - sampleW] -
        gray[idx + sampleW];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 0.5;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  // Typical sharp photo variance >= 450; very blurry < 80
  return Number(Math.max(0.05, Math.min(0.99, variance / 650)).toFixed(2));
}

export async function compressCropImage(file: File): Promise<UploadedImageMeta> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Please select a JPG, PNG, or WebP crop photo.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Original image must be under 15 MB.");
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = bitmapUrl;
    });

    const maxEdge = 1024;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const targetW = Math.max(64, Math.round(img.width * scale));
    const targetH = Math.max(64, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas compression unavailable in this browser.");

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const blurScore = estimateBlurScore(ctx, targetW, targetH);

    // Export as compressed JPEG (low-bandwidth friendly)
    const quality = 0.72;
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const base64Part = dataUrl.split(",")[1] || "";
    const compressedBytes = Math.max(512, Math.round((base64Part.length * 3) / 4));

    // Request presign metadata from backend allowlist validator
    const presignRes = await fetch("/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name.replace(/\.[^.]+$/, "") + ".jpg",
        mimeType: "image/jpeg",
        sizeBytes: compressedBytes,
      }),
    });

    let uploadId = `local_${Date.now()}`;
    let assetUrl = `/uploads/${uploadId}.jpg`;
    if (presignRes.ok) {
      const presign = await presignRes.json();
      uploadId = presign.uploadId || uploadId;
      assetUrl = presign.assetUrl || assetUrl;
    }

    return {
      id: uploadId,
      url: assetUrl,
      filename: file.name,
      mimeType: "image/jpeg",
      originalBytes: file.size,
      compressedBytes,
      width: targetW,
      height: targetH,
      blurScore,
      dataUrlPreview: dataUrl.length < 550_000 ? dataUrl : undefined,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
