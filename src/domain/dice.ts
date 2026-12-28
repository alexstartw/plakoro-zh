import { CHIP_ENERGIES, FACE1_ENERGIES, FACE2_ENERGIES, FACES } from './labels';
import type { CostSymbol, Die, DieFace, Energy, Face } from './types';

export type Rng = () => number;
export type EnergyCount = Partial<Record<Energy, number>>;

const FACES_PER_DIE = 6;
export const MAX_ENUMERATED_DICE = 7;

export function countEnergies(rolled: readonly DieFace[]): EnergyCount {
  return rolled.flat().reduce<EnergyCount>(
    (acc, e) => ({ ...acc, [e]: (acc[e] ?? 0) + 1 }),
    {},
  );
}

export function mostFrequentCount(rolled: readonly DieFace[]): number {
  const counts = Object.values(countEnergies(rolled));
  return counts.length === 0 ? 0 : Math.max(...counts);
}

/** 指定能量需全部湊齊；剩下的能量（任何種類）要足夠支付無色 */
export function meetsCost(rolled: readonly DieFace[], cost: readonly CostSymbol[]): boolean {
  const have = countEnergies(rolled);
  const need = cost.filter((c): c is Energy => c !== '無').reduce<EnergyCount>(
    (acc, e) => ({ ...acc, [e]: (acc[e] ?? 0) + 1 }),
    {},
  );
  const specificOk = (Object.entries(need) as [Energy, number][]).every(
    ([e, n]) => (have[e] ?? 0) >= n,
  );
  const total = rolled.reduce((sum, f) => sum + f.length, 0);
  return specificOk && total >= cost.length;
}

/** 第 i 顆骰使用 dice[i]，數量超過設定時循環使用 */
function dieAt(dice: readonly Die[], i: number): Die {
  return dice[i % dice.length];
}

export function successProbability(
  dice: readonly Die[],
  count: number,
  cost: readonly CostSymbol[],
): number {
  if (cost.length === 0) return 1;
  if (count <= 0 || dice.length === 0) return 0;
  const n = Math.min(count, MAX_ENUMERATED_DICE);
  const total = FACES_PER_DIE ** n;
  let hits = 0;
  for (let combo = 0; combo < total; combo++) {
    const rolled: DieFace[] = [];
    let rest = combo;
    for (let i = 0; i < n; i++) {
      rolled.push(dieAt(dice, i)[rest % FACES_PER_DIE]);
      rest = Math.floor(rest / FACES_PER_DIE);
    }
    if (meetsCost(rolled, cost)) hits++;
  }
  return hits / total;
}

function pick(rng: Rng, size: number): number {
  return Math.min(size - 1, Math.floor(rng() * size));
}

export function rollDice(dice: readonly Die[], count: number, rng: Rng = Math.random): DieFace[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => dieAt(dice, i)[pick(rng, FACES_PER_DIE)]);
}

export function rollKoro(rng: Rng = Math.random): Face {
  return FACES[pick(rng, FACES.length)];
}

export function diceForTurn(opts: { base: number; delta: number; isFirstTurn: boolean }): number {
  const firstTurnPenalty = opts.isFirstTurn ? 1 : 0;
  return Math.max(0, opts.base + opts.delta - firstTurnPenalty);
}

/** 依寶可夢的主要能量產生預設骰面（實際晶片請在設定畫面調整） */
export function defaultDie(main: Energy, secondary: Energy): Die {
  const face1 = FACE1_ENERGIES.includes(main) ? main : FACE1_ENERGIES.includes(secondary) ? secondary : '鋼';
  const face2 = FACE2_ENERGIES.includes(main) ? main : FACE2_ENERGIES.includes(secondary) ? secondary : '空';
  const secondaryPlaced = face1 === secondary || face2 === secondary;
  const face4 = secondaryPlaced ? main : secondary;
  return [[face1], [face2], [main], [face4], [main, main], [main, main]];
}

export function validateDie(die: Die): string[] {
  const errors: string[] = [];
  if (die.length !== FACES_PER_DIE) return ['能量骰必須有 6 面'];
  if (die[0].length !== 1 || !FACE1_ENERGIES.includes(die[0][0])) errors.push('第 1 面必須是草、火、水、雷、鋼其中之一');
  if (die[1].length !== 1 || !FACE2_ENERGIES.includes(die[1][0])) errors.push('第 2 面必須是超、鬥、惡、空其中之一');
  if (die[2].length !== 1 || die[3].length !== 1) errors.push('第 3、4 面必須是單能量晶片');
  if (die[4].length !== 2 || die[5].length !== 2) errors.push('第 5、6 面必須是雙能量晶片');
  if (!die.slice(2).every((f) => f.every((e) => CHIP_ENERGIES.includes(e)))) errors.push('晶片能量不正確');
  return errors;
}
