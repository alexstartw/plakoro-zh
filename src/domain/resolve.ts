import { ENERGY_ZH } from './labels';
import type { Effect, Energy, Face, Move } from './types';

export const WEAKNESS_BONUS = 20;

export type ParamNeed =
  | { readonly key: 'rolledEnergy'; readonly energy: Energy }
  | { readonly key: 'psychoCount' };

export interface ResolveParams {
  /** 擲出的指定能量數（フレアストーム） */
  readonly rolledEnergy?: number;
  /** 對手擲 3 顆能量骰後最多的能量數（サイコキネシス） */
  readonly psychoCount?: number;
}

export interface ResolveInput {
  readonly move: Move;
  /** 角色骰朝向；null 表示不看朝向 */
  readonly face: Face | null;
  readonly attackerHp: number;
  readonly defenderWeakness: Energy;
  readonly defenderShield: number;
  readonly opponentLastMoveDamage: number;
  readonly params: ResolveParams;
}

export interface Resolution {
  readonly damage: number;
  readonly selfDamage: number;
  readonly heal: number;
  readonly shield: number;
  readonly oppDiceDelta: number;
  readonly selfDiceDelta: number;
  readonly lockOppMove: boolean;
  readonly repeat: boolean;
  /** 觸發的角色骰效果（move.koro 的索引） */
  readonly triggered: readonly number[];
  readonly weaknessApplied: boolean;
  readonly blocked: number;
  readonly needs: readonly ParamNeed[];
  readonly breakdown: readonly string[];
}

function sumOf(effects: readonly Effect[], kind: Effect['kind']): number {
  return effects.reduce((sum, e) => {
    if (e.kind !== kind) return sum;
    if ('amount' in e) return sum + e.amount;
    if ('delta' in e) return sum + e.delta;
    return sum;
  }, 0);
}

function collectNeeds(effects: readonly Effect[], params: ResolveParams): ParamNeed[] {
  const needs: ParamNeed[] = [];
  for (const e of effects) {
    if (e.kind === 'perRolledEnergy' && params.rolledEnergy === undefined) {
      needs.push({ key: 'rolledEnergy', energy: e.energy });
    }
    if (e.kind === 'psychokinesis' && params.psychoCount === undefined) {
      needs.push({ key: 'psychoCount' });
    }
  }
  return needs;
}

interface DamageParts {
  readonly raw: number;
  readonly lines: string[];
}

function computeRawDamage(input: ResolveInput, effects: readonly Effect[]): DamageParts {
  const { move, params } = input;
  const lines: string[] = [];
  const reflect = effects.some((e) => e.kind === 'reflect');
  const base = reflect ? input.opponentLastMoveDamage : move.damage ?? 0;
  if (base > 0) lines.push(reflect ? `反射對手招式傷害 ${base}` : `招式傷害 ${base}`);

  let add = 0;
  for (const e of effects) {
    if (e.kind === 'addDamage') {
      add += e.amount;
      lines.push(`追加 +${e.amount}`);
    } else if (e.kind === 'addDamageIfLowHp' && input.attackerHp <= e.threshold) {
      add += e.amount;
      lines.push(`HP ${e.threshold} 以下 +${e.amount}`);
    } else if (e.kind === 'perRolledEnergy' && params.rolledEnergy !== undefined) {
      const v = params.rolledEnergy * e.per;
      add += v;
      lines.push(`${ENERGY_ZH[e.energy]}能量 ${params.rolledEnergy} 個 ×${e.per} = +${v}`);
    } else if (e.kind === 'psychokinesis' && params.psychoCount !== undefined) {
      const v = params.psychoCount * e.per;
      add += v;
      lines.push(`最多能量 ${params.psychoCount} 個 ×${e.per} = +${v}`);
    }
  }

  const factor = effects.reduce((f, e) => (e.kind === 'multiplyDamage' ? f * e.factor : f), 1);
  const raw = (base + add) * factor;
  if (factor !== 1 && raw > 0) lines.push(`傷害 ×${factor}`);
  return { raw, lines };
}

export function resolveMove(input: ResolveInput): Resolution {
  const { move, face } = input;
  const triggered = face === null
    ? []
    : move.koro.flatMap((k, i) => (k.faces.includes(face) ? [i] : []));
  const effects: Effect[] = [...move.effects, ...triggered.flatMap((i) => move.koro[i].effects)];

  const { raw, lines } = computeRawDamage(input, effects);
  const ignoreWeakness = effects.some((e) => e.kind === 'ignoreWeakness');
  const weaknessApplied = !ignoreWeakness && raw > 0 && move.type === input.defenderWeakness;
  if (weaknessApplied) lines.push(`弱點 +${WEAKNESS_BONUS}`);

  const beforeShield = raw + (weaknessApplied ? WEAKNESS_BONUS : 0);
  const blocked = Math.min(beforeShield, Math.max(0, input.defenderShield));
  if (blocked > 0) lines.push(`對手減傷 -${blocked}`);

  return {
    damage: beforeShield - blocked,
    selfDamage: sumOf(effects, 'selfDamage'),
    heal: sumOf(effects, 'heal'),
    shield: sumOf(effects, 'shield'),
    oppDiceDelta: sumOf(effects, 'oppDice'),
    selfDiceDelta: sumOf(effects, 'selfDice'),
    lockOppMove: effects.some((e) => e.kind === 'lockOppMove'),
    repeat: effects.some((e) => e.kind === 'repeat'),
    triggered,
    weaknessApplied,
    blocked,
    needs: collectNeeds(effects, input.params),
    breakdown: lines,
  };
}
