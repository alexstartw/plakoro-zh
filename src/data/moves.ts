import type { CostSymbol, Effect, KoroEffect, Move, MoveType } from '../domain/types';
import { parseEffectText } from './effects';
import raw from './plakoro.json';

/*
 * 招式卡資料：由 scripts/import-plakoro.mjs 從 PLAKORO 非官方資料站匯入。
 * 非官方資料，可能與實體卡不同；可在 App 中覆寫角色骰朝向。
 */

interface RawMove {
  id: string;
  nameZh: string;
  nameJa: string;
  original: boolean;
  pokemon: string[];
  type: string | null;
  cost: string[];
  damage: number | null;
  effectHk: string;
  effectZh: string;
  effectJa: string;
  koro: { faces: string[]; textHk: string; textZh: string; textJa: string }[];
  groups: string[];
}

const nameToId: Readonly<Record<string, string>> = Object.fromEntries(
  raw.pokemon.map((p) => [p.nameZh, p.id]),
);

function toMove(m: RawMove): Move {
  const pokemonId = nameToId[m.pokemon[0]];
  if (!pokemonId) throw new Error(`招式 ${m.id} 的寶可夢不存在：${m.pokemon[0]}`);
  const effects: Effect[] = parseEffectText(m.effectHk);
  const koro: KoroEffect[] = m.koro.map((k) => ({
    faces: k.faces as KoroEffect['faces'],
    effects: parseEffectText(k.textHk),
    textZh: k.textZh,
    textJa: k.textJa,
  }));
  return {
    id: m.id,
    nameZh: m.nameZh,
    nameJa: m.nameJa,
    pokemonId,
    type: m.type as MoveType | null,
    cost: m.cost as CostSymbol[],
    damage: m.damage,
    effects,
    effectZh: m.effectZh || undefined,
    effectJa: m.effectJa || undefined,
    koro,
    groups: m.groups,
    original: m.original,
  };
}

export const MOVE_LIST: readonly Move[] = (raw.moves as RawMove[]).map(toMove);
export const MOVES: Readonly<Record<string, Move>> = Object.fromEntries(MOVE_LIST.map((m) => [m.id, m]));

/** 需要玩家手動處理的效果文字 */
export function manualTexts(move: Move, rows: readonly number[]): string[] {
  const texts: string[] = [];
  if (move.effects.some((e) => e.kind === 'manual') && move.effectZh) texts.push(move.effectZh);
  for (const i of rows) {
    const k = move.koro[i];
    if (k?.effects.some((e) => e.kind === 'manual')) texts.push(k.textZh);
  }
  return texts;
}

export const DATA_SOURCE = raw.source;
export const DATA_IMPORTED_AT = raw.importedAt;
