/**
 * Compresses an image File via Canvas before storing as data URL fallback or avatar,
 * preventing multi-hundred-KB / MB base64 strings from inflating PostgreSQL egress.
 */
export async function compressImageToDataUrl(
  file: File,
  options?: { maxDim?: number; quality?: number; maxChars?: number }
): Promise<string> {
  const maxDim = options?.maxDim ?? 160;
  const quality = options?.quality ?? 0.72;
  const maxChars = options?.maxChars ?? 30_000;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return '';
  }

  const rawDataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string) || '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl || !file.type.startsWith('image/')) {
    return rawDataUrl.length <= maxChars ? rawDataUrl : '';
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width || maxDim;
        let h = img.naturalHeight || img.height || maxDim;
        if (w > maxDim || h > maxDim) {
          const scale = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl.length <= maxChars ? rawDataUrl : '');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let out = canvas.toDataURL('image/webp', quality);
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > maxChars) {
          out = canvas.toDataURL('image/jpeg', Math.max(0.4, quality - 0.25));
        }
        resolve(out.length <= maxChars ? out : '');
      } catch (_) {
        resolve(rawDataUrl.length <= maxChars ? rawDataUrl : '');
      }
    };
    img.onerror = () => resolve(rawDataUrl.length <= maxChars ? rawDataUrl : '');
    img.src = rawDataUrl;
  });
}
