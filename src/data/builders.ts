import { parseFaces } from '../domain/labels';
import type { CostSymbol, Effect, Energy, KoroEffect, Move, MoveType } from '../domain/types';

export const add = (amount: number): Effect => ({ kind: 'addDamage', amount });
export const recoil = (amount: number): Effect => ({ kind: 'selfDamage', amount });
export const heal = (amount: number): Effect => ({ kind: 'heal', amount });
export const shield = (amount: number): Effect => ({ kind: 'shield', amount });
export const oppDice = (delta: number): Effect => ({ kind: 'oppDice', delta });
export const selfDice = (delta: number): Effect => ({ kind: 'selfDice', delta });
export const lock: Effect = { kind: 'lockOppMove' };
export const repeat: Effect = { kind: 'repeat' };
export const lowHp = (threshold: number, amount: number): Effect => ({ kind: 'addDamageIfLowHp', threshold, amount });
export const perEnergy = (energy: Energy, per: number): Effect => ({ kind: 'perRolledEnergy', energy, per });
export const psycho = (per: number): Effect => ({ kind: 'psychokinesis', per });
export const reflect: Effect = { kind: 'reflect' };
export const double: Effect = { kind: 'multiplyDamage', factor: 2 };
export const noWeakness: Effect = { kind: 'ignoreWeakness' };

/** koro('上前', [add(20)], '20ダメージ追加。', '追加 20 傷害。') */
export function koro(faces: string, effects: Effect[], textJa: string, textZh: string): KoroEffect {
  return { faces: parseFaces(faces), effects, textJa, textZh };
}

export const ADD_JA = (n: number) => `${n}ダメージ追加。`;
export const ADD_ZH = (n: number) => `追加 ${n} 傷害。`;
export const addKoro = (faces: string, n: number) => koro(faces, [add(n)], ADD_JA(n), ADD_ZH(n));

interface MoveSpec {
  id: string;
  nameJa: string;
  nameZh: string;
  type: MoveType;
  cost: string;
  damage: number | null;
  effects?: Effect[];
  effectJa?: string;
  effectZh?: string;
  koro: KoroEffect[];
  note?: string;
}

export function moveFor(pokemonId: string) {
  return (spec: MoveSpec): Move => ({
    ...spec,
    pokemonId,
    cost: [...spec.cost] as CostSymbol[],
    effects: spec.effects ?? [],
  });
}
