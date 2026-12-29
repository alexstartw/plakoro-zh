import { describe, expect, it } from 'vitest';
import {
  countEnergies, defaultDie, diceForTurn, meetsCost, mostFrequentCount,
  rollDice, rollKoro, successProbability, validateDie,
} from './dice';
import type { Die } from './types';

const thunderDie: Die = [['雷'], ['超'], ['雷'], ['鋼'], ['雷', '雷'], ['雷', '鋼']];

describe('countEnergies', () => {
  it('counts double chips as two energies', () => {
    expect(countEnergies([['雷', '雷'], ['鋼']])).toEqual({ 雷: 2, 鋼: 1 });
  });
});

describe('meetsCost', () => {
  it('succeeds when specific energies are present', () => {
    expect(meetsCost([['雷'], ['雷'], ['超']], ['雷', '雷'])).toBe(true);
  });
  it('fails when a specific energy is missing', () => {
    expect(meetsCost([['雷'], ['超'], ['超']], ['雷', '雷'])).toBe(false);
  });
  it('lets any energy pay colorless', () => {
    expect(meetsCost([['悪'], ['草'], ['水']], ['悪', '無', '無'])).toBe(true);
  });
  it('fails when total energy is below the cost', () => {
    expect(meetsCost([['悪'], ['草']], ['悪', '無', '無'])).toBe(false);
  });
  it('does not let energy used for a specific cost also pay colorless', () => {
    expect(meetsCost([['悪', '悪']], ['悪', '悪', '無'])).toBe(false);
  });
  it('treats empty cost as always successful', () => {
    expect(meetsCost([], [])).toBe(true);
  });
});

describe('successProbability', () => {
  it('is 1 for a cost every face satisfies', () => {
    const allThunder: Die = [['雷'], ['雷'], ['雷'], ['雷'], ['雷'], ['雷']];
    expect(successProbability([allThunder], 1, ['雷'])).toBe(1);
  });
  it('matches a hand-computed value for one die', () => {
    // 雷 appears on faces 1,3,5,6 → 4/6
    expect(successProbability([thunderDie], 1, ['雷'])).toBeCloseTo(4 / 6);
  });
  it('uses only the first n dice', () => {
    const blank: Die = [['草'], ['草'], ['草'], ['草'], ['草'], ['草']];
    expect(successProbability([thunderDie, blank], 1, ['雷'])).toBeCloseTo(4 / 6);
  });
  it('cycles dice when more are rolled than configured', () => {
    expect(successProbability([thunderDie], 2, ['雷', '雷'])).toBeGreaterThan(successProbability([thunderDie], 1, ['雷', '雷']));
  });
  it('returns 0 when no dice are rolled and cost is not empty', () => {
    expect(successProbability([thunderDie], 0, ['雷'])).toBe(0);
  });
});

describe('rollDice / rollKoro', () => {
  it('returns one face per die using the rng', () => {
    const rolled = rollDice([thunderDie, thunderDie], 2, () => 0.99);
    expect(rolled).toEqual([['雷', '鋼'], ['雷', '鋼']]);
  });
  it('picks koro face by rng', () => {
    expect(rollKoro(() => 0)).toBe('up');
    expect(rollKoro(() => 0.999)).toBe('right');
  });
});

describe('mostFrequentCount', () => {
  it('returns the largest energy count', () => {
    expect(mostFrequentCount([['超', '超'], ['超'], ['雷']])).toBe(3);
    expect(mostFrequentCount([])).toBe(0);
  });
});

describe('diceForTurn', () => {
  it('rolls 3 normally and 2 on the very first turn', () => {
    expect(diceForTurn({ base: 3, delta: 0, isFirstTurn: false })).toBe(3);
    expect(diceForTurn({ base: 3, delta: 0, isFirstTurn: true })).toBe(2);
  });
  it('applies modifiers but never goes below 0', () => {
    expect(diceForTurn({ base: 3, delta: 2, isFirstTurn: false })).toBe(5);
    expect(diceForTurn({ base: 3, delta: -4, isFirstTurn: false })).toBe(0);
  });
});

describe('defaultDie / validateDie', () => {
  it('builds a valid die for a pokemon type', () => {
    const die = defaultDie('雷', '鋼');
    expect(die[0]).toEqual(['雷']);
    expect(validateDie(die)).toEqual([]);
  });
  it('rejects six identical-energy faces and wrong fixed faces', () => {
    const bad: Die = [['超'], ['雷'], ['雷'], ['雷'], ['雷', '雷'], ['雷', '雷']];
    expect(validateDie(bad).length).toBeGreaterThan(0);
  });
});
