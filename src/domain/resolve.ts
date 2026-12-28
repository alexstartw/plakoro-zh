import { ENERGY_ZH } from './labels';
import type { Effect, Energy, Face, Move, MoveType } from './types';

export const WEAKNESS_BONUS = 20;
/** 「不會受到招式傷害」以極大的減傷表示 */
export const IMMUNE_SHIELD = 999;
const FULL_HEAL = 999;

export type ParamNeed =
  | { readonly key: 'rolledEnergy'; readonly energy: Energy }
  | { readonly key: 'psychoCount' };

export interface ResolveParams {
  /** 擲出的指定能量數（例：烈焰風暴） */
  readonly rolledEnergy?: number;
  /** 對手擲 3 顆能量骰後最多的能量數（例：精神強念） */
  readonly psychoCount?: number;
}

export interface ResolveInput {
  readonly move: Move;
  /** 角色骰擲出的朝向（多次擲骰時有多個）；空陣列表示不看朝向 */
  readonly faces: readonly Face[];
  readonly attackerHp: number;
  readonly defenderType: MoveType;
  readonly defenderWeakness: MoveType;
  readonly defenderShield: number;
  readonly opponentLastMoveDamage: number;
  readonly params: ResolveParams;
}

export interface Resolution {
  /** 角色骰朝向讓招式失敗 */
  readonly failed: boolean;
  readonly damage: number;
  readonly selfDamage: number;
  readonly heal: number;
  readonly shield: number;
  readonly oppDiceDelta: number;
  readonly selfDiceDelta: number;
  readonly lockOppMove: boolean;
  readonly repeat: boolean;
  readonly evolve: boolean;
  readonly extraTurn: boolean;
  /** 觸發的角色骰效果（move.koro 的索引） */
  readonly triggered: readonly number[];
  readonly weaknessApplied: boolean;
  readonly blocked: number;
  readonly needs: readonly ParamNeed[];
  /** 需要手動套用的效果 */
  readonly manual: boolean;
  readonly breakdown: readonly string[];
}

/** 這個招式要擲幾次角色骰 */
export function koroRollCount(move: Move): number {
  const e = move.effects.find((x) => x.kind === 'koroRolls');
  return e && e.kind === 'koroRolls' ? e.count : 1;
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
    if (e.kind === 'perRolledEnergy' && params.rolledEnergy === undefined) needs.push({ key: 'rolledEnergy', energy: e.energy });
    if (e.kind === 'psychokinesis' && params.psychoCount === undefined) needs.push({ key: 'psychoCount' });
  }
  return needs;
}

interface Triggered {
  readonly rows: number[];
  /** 每個觸發列對應的符合次數 */
  readonly hits: Map<number, number>;
}

function triggeredRows(move: Move, faces: readonly Face[]): Triggered {
  const hits = new Map<number, number>();
  move.koro.forEach((k, i) => {
    const count = faces.filter((f) => k.faces.includes(f)).length;
    if (count > 0) hits.set(i, count);
  });
  return { rows: [...hits.keys()], hits };
}

const FAILED: Omit<Resolution, 'triggered' | 'breakdown'> = {
  failed: true, damage: 0, selfDamage: 0, heal: 0, shield: 0, oppDiceDelta: 0, selfDiceDelta: 0,
  lockOppMove: false, repeat: false, evolve: false, extraTurn: false, weaknessApplied: false,
  blocked: 0, needs: [], manual: false,
};

export function resolveMove(input: ResolveInput): Resolution {
  const { move, params } = input;
  const { rows, hits } = triggeredRows(move, input.faces);
  const rowEffects = rows.flatMap((i) => move.koro[i].effects.map((e) => ({ e, hits: hits.get(i) ?? 1 })));

  if (rowEffects.some(({ e }) => e.kind === 'fail')) {
    return { ...FAILED, triggered: rows, breakdown: ['角色骰朝向：招式失敗'] };
  }

  const effects: Effect[] = [...move.effects, ...rowEffects.map(({ e }) => e)];
  const lines: string[] = [];
  const reflect = effects.some((e) => e.kind === 'reflect');
  const base = reflect ? input.opponentLastMoveDamage : move.damage ?? 0;
  if (base > 0) lines.push(reflect ? `反射對手招式傷害 ${base}` : `招式傷害 ${base}`);

  let add = 0;
  const push = (v: number, label: string) => { add += v; lines.push(label); };
  for (const e of move.effects) addFor(e, 1);
  for (const { e, hits: h } of rowEffects) addFor(e, h);

  function addFor(e: Effect, h: number) {
    switch (e.kind) {
      case 'addDamage': push(e.amount, `追加 +${e.amount}`); break;
      case 'addPerHit': push(e.amount * h, `角色骰符合 ${h} 次 ×${e.amount} = +${e.amount * h}`); break;
      case 'addDamageIfLowHp':
        if (input.attackerHp <= e.threshold) push(e.amount, `HP ${e.threshold} 以下 +${e.amount}`);
        break;
      case 'addIfOppType':
        if (input.defenderType === e.type) push(e.amount, `對手是${ENERGY_ZH[e.type]}屬性 +${e.amount}`);
        break;
      case 'perRolledEnergy':
        if (params.rolledEnergy !== undefined) push(params.rolledEnergy * e.per, `${ENERGY_ZH[e.energy]}能量 ${params.rolledEnergy} 個 ×${e.per} = +${params.rolledEnergy * e.per}`);
        break;
      case 'psychokinesis':
        if (params.psychoCount !== undefined) push(params.psychoCount * e.per, `最多能量 ${params.psychoCount} 個 ×${e.per} = +${params.psychoCount * e.per}`);
        break;
      default: break;
    }
  }

  const factor = effects.reduce((f, e) => (e.kind === 'multiplyDamage' ? f * e.factor : f), 1);
  const raw = (base + add) * factor;
  if (factor !== 1 && raw > 0) lines.push(`傷害 ×${factor}`);

  const ignoreWeakness = effects.some((e) => e.kind === 'ignoreWeakness');
  const weaknessApplied = !ignoreWeakness && raw > 0 && move.type !== null && move.type === input.defenderWeakness;
  if (weaknessApplied) lines.push(`弱點 +${WEAKNESS_BONUS}`);

  const beforeShield = raw + (weaknessApplied ? WEAKNESS_BONUS : 0);
  const blocked = Math.min(beforeShield, Math.max(0, input.defenderShield));
  if (blocked > 0) lines.push(input.defenderShield >= IMMUNE_SHIELD ? '對手不受招式傷害' : `對手減傷 -${blocked}`);

  const immune = effects.some((e) => e.kind === 'immune');
  return {
    failed: false,
    damage: beforeShield - blocked,
    selfDamage: sumOf(effects, 'selfDamage'),
    heal: effects.some((e) => e.kind === 'healFull') ? FULL_HEAL : sumOf(effects, 'heal'),
    shield: immune ? IMMUNE_SHIELD : sumOf(effects, 'shield'),
    oppDiceDelta: sumOf(effects, 'oppDice'),
    selfDiceDelta: sumOf(effects, 'selfDice'),
    lockOppMove: effects.some((e) => e.kind === 'lockOppMove'),
    repeat: effects.some((e) => e.kind === 'repeat'),
    evolve: effects.some((e) => e.kind === 'evolve'),
    extraTurn: effects.some((e) => e.kind === 'extraTurn'),
    triggered: rows,
    weaknessApplied,
    blocked,
    needs: collectNeeds(effects, params),
    manual: effects.some((e) => e.kind === 'manual'),
    breakdown: lines,
  };
}
