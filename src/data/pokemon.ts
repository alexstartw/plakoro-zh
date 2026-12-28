import type { Die, Energy, Pokemon } from '../domain/types';
import { defaultDie } from '../domain/dice';
import { MOVE_LIST } from './moves';

const movesOf = (id: string) => MOVE_LIST.filter((m) => m.pokemonId === id).map((m) => m.id);

const LIST: Pokemon[] = [
  { id: 'ST01', nameJa: 'フシギダネ', nameZh: '妙蛙種子', type: '草', hp: 120, weakness: '炎', set: '入門組 01', moveIds: movesOf('ST01') },
  { id: 'ST02', nameJa: 'ヒトカゲ', nameZh: '小火龍', type: '炎', hp: 120, weakness: '水', set: '入門組 02', moveIds: movesOf('ST02') },
  { id: 'ST03', nameJa: 'ゼニガメ', nameZh: '傑尼龜', type: '水', hp: 120, weakness: '雷', set: '入門組 03', moveIds: movesOf('ST03') },
  { id: 'ST04', nameJa: 'ピカチュウ', nameZh: '皮卡丘', type: '雷', hp: 120, weakness: '闘', set: '入門組 04', moveIds: movesOf('ST04') },
  { id: 'ST05', nameJa: 'イーブイ', nameZh: '伊布', type: '無', hp: 120, weakness: '闘', set: '入門組 05', moveIds: movesOf('ST05') },
  { id: 'ST06', nameJa: 'ミュウ', nameZh: '夢幻', type: '超', hp: 120, weakness: '悪', set: '入門組 06', moveIds: movesOf('ST06') },
];

export const POKEMON: Readonly<Record<string, Pokemon>> = Object.fromEntries(LIST.map((p) => [p.id, p]));
export const POKEMON_LIST: readonly Pokemon[] = LIST;

/** 預設骰面用的 [主要能量, 次要能量] */
const DICE_HINT: Readonly<Record<string, readonly [Energy, Energy]>> = {
  ST01: ['草', '悪'],
  ST02: ['炎', '鋼'],
  ST03: ['水', '闘'],
  ST04: ['雷', '鋼'],
  ST05: ['空', '鋼'],
  ST06: ['超', '雷'],
};

export function defaultDiceFor(pokemonId: string): Die[] {
  const [main, secondary] = DICE_HINT[pokemonId] ?? ['空', '鋼'];
  const die = defaultDie(main, secondary);
  return [die, die, die];
}
