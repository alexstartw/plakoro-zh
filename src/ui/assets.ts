/*
 * 放在 src/assets/ 的圖片會自動被使用：
 *   src/assets/faces/{up,down,front,back,left,right}.png  角色骰朝向圖示
 *   src/assets/koro/<寶可夢ID>.png（例：ST04.png）        角色骰圖片
 * 沒有檔案時改用內建的 SVG／文字頭像。
 */
import type { Face } from '../domain/types';

const faceFiles = import.meta.glob('../assets/faces/*.{png,jpg,jpeg,webp,svg}', { eager: true, import: 'default' }) as Record<string, string>;
const koroFiles = import.meta.glob('../assets/koro/*.{png,jpg,jpeg,webp,svg}', { eager: true, import: 'default' }) as Record<string, string>;

function byBaseName(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.[^.]+$/, ''), url]),
  );
}

const FACE_IMAGES = byBaseName(faceFiles);
const KORO_IMAGES = byBaseName(koroFiles);

export const faceImage = (face: Face): string | undefined => FACE_IMAGES[face];
export const koroImage = (pokemonId: string): string | undefined => KORO_IMAGES[pokemonId];
