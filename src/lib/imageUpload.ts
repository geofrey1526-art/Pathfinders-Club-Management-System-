import { FIELD_LIMITS } from './types';

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  approxBytes: number;
}

const MAX_DIMENSION = 900;

export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, WebP, or GIF).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large. Please select a photo smaller than 15 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is unavailable on this browser.');
    }

    // Try progressively lower quality/size so the base64 JPEG always fits safely inside Firestore limits
    let dataUrl = '';
    let quality = 0.78;
    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= FIELD_LIMITS.imageDataMax) {
        break;
      }
      quality = Math.max(0.4, quality - 0.1);
      width = Math.max(320, Math.round(width * 0.8));
      height = Math.max(320, Math.round(height * 0.8));
    }

    if (dataUrl.length > FIELD_LIMITS.imageDataMax) {
      throw new Error('Could not compress this image enough to post. Please try a smaller photo.');
    }

    return {
      dataUrl,
      width,
      height,
      approxBytes: Math.round((dataUrl.length * 3) / 4),
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
