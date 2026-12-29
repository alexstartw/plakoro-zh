/** 把使用者上傳的照片縮小成正方形 JPEG data URL，方便存在 localStorage */

export const PHOTO_SIZE = 320;
const JPEG_QUALITY = 0.82;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('無法讀取這張圖片')); };
    img.src = url;
  });
}

export async function photoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('請選擇圖片檔');
  if (file.size > MAX_INPUT_BYTES) throw new Error('圖片太大（上限 15MB）');
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('瀏覽器不支援圖片處理');
  // JPEG 沒有透明度：先鋪白底，避免透明 PNG 變成黑色
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    img,
    (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
    0, 0, PHOTO_SIZE, PHOTO_SIZE,
  );
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export type Photos = Readonly<Record<string, string>>;

export function isValidPhotos(v: unknown): v is Photos {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    && Object.values(v).every((s) => typeof s === 'string' && s.startsWith('data:image/'));
}
