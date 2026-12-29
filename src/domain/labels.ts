import type { CostSymbol, Energy, Face, MoveType } from './types';

export const ENERGY_ZH: Readonly<Record<CostSymbol, string>> = {
  草: '草', 炎: '火', 水: '水', 雷: '雷', 超: '超', 闘: '鬥',
  悪: '惡', 鋼: '鋼', 竜: '龍', 空: '飛', 無: '無色',
};

export const ENERGY_COLOR: Readonly<Record<CostSymbol, string>> = {
  草: '#3f9e4d', 炎: '#e4572e', 水: '#2e86de', 雷: '#f2c12e', 超: '#a259c9',
  闘: '#c06a35', 悪: '#3a3d4a', 鋼: '#8797a6', 竜: '#c7a03a', 空: '#5fbfd4', 無: '#d8d0bd',
};

const NO_TYPE_COLOR = '#bdb6a6';
export const typeColor = (t: MoveType | null): string => (t ? ENERGY_COLOR[t] : NO_TYPE_COLOR);
export const typeName = (t: MoveType | null): string => (t ? ENERGY_ZH[t] : '無屬性');

/** 骰面第 1 面可用的能量 */
export const FACE1_ENERGIES: readonly Energy[] = ['草', '炎', '水', '雷', '鋼'];
/** 骰面第 2 面可用的能量 */
export const FACE2_ENERGIES: readonly Energy[] = ['超', '闘', '悪', '空'];
/** 晶片可用的能量（龍不在骰面上） */
export const CHIP_ENERGIES: readonly Energy[] = ['草', '炎', '水', '雷', '超', '闘', '悪', '鋼', '空'];

export const FACES: readonly Face[] = ['up', 'down', 'front', 'back', 'left', 'right'];

export const FACE_ZH: Readonly<Record<Face, string>> = {
  up: '站立', down: '倒立', front: '仰躺', back: '趴下', left: '左側躺', right: '右側躺',
};

export const FACE_JA: Readonly<Record<Face, string>> = {
  up: '立ち', down: '逆立ち', front: 'あおむけ', back: 'うつぶせ', left: '横向き＜左＞', right: '横向き＜右＞',
};

/** 卡面朝向簡寫（上下前後左右） */
export const FACE_SHORT: Readonly<Record<Face, string>> = {
  up: '上', down: '下', front: '前', back: '後', left: '左', right: '右',
};

const SHORT_TO_FACE: Readonly<Record<string, Face>> = {
  上: 'up', 下: 'down', 前: 'front', 後: 'back', 左: 'left', 右: 'right',
};

/** '上前左右' → ['up','front','left','right'] */
export function parseFaces(short: string): Face[] {
  return [...short].map((ch) => {
    const face = SHORT_TO_FACE[ch];
    if (!face) throw new Error(`未知的朝向簡寫：${ch}`);
    return face;
  });
}
