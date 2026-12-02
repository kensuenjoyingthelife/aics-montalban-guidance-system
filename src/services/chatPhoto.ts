/** Chat photos are saved as one message: "[PHOTO]: data:image/...;base64,...". */
const PHOTO_RE = /^\[PHOTO\]: (data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;

/** The image (only an inline data:image — never an outside link), or null for a normal text message. */
export const chatPhotoSrc = (body: string): string | null => {
  const m = PHOTO_RE.exec(body || '');
  return m ? m[1] : null;
};

/** Short text for previews ("Photo" instead of the long code). */
export const chatPreview = (body: string, isTl: boolean): string =>
  /^\[PHOTO\]: /.test(body || '')
    ? isTl ? 'Litrato' : 'Photo'
    : /^\[VISIT\]: \d+$/.test(body || '')
    ? isTl ? 'Pinapapunta sa office' : 'Asked to visit the office'
    : body;

/** Shrinks a picked image to max 1000 px JPEG (about 100–250 KB) so the chat stays fast. */
export function photoToDataUrl(file: File, maxDim = 1000, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('not_image'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('not_image'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; } else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return reject(new Error('no_canvas'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
