import { describe, expect, it } from 'vitest';
import { MOVES } from '../data/moves';
import { resolveMove, type ResolveInput } from './resolve';

function input(moveId: string, overrides: Partial<ResolveInput> = {}): ResolveInput {
  const move = MOVES[moveId];
  if (!move) throw new Error(`missing move ${moveId}`);
  return {
    move,
    face: null,
    attackerHp: 120,
    defenderWeakness: '草',
    defenderShield: 0,
    opponentLastMoveDamage: 0,
    params: {},
    ...overrides,
  };
}

describe('resolveMove — damage', () => {
  it('deals printed damage when orientation does not match', () => {
    const r = resolveMove(input('STW04-005', { face: 'down' })); // かみなり 20, 上:+60
    expect(r.damage).toBe(20);
    expect(r.triggered).toEqual([]);
  });

  it('adds orientation damage when it matches', () => {
    const r = resolveMove(input('STW04-005', { face: 'up' }));
    expect(r.damage).toBe(80);
    expect(r.triggered).toEqual([0]);
  });

  it('adds weakness +20 when move type matches', () => {
    const r = resolveMove(input('STW03-007', { defenderWeakness: '闘' })); // マッドショット 闘 30
    expect(r.damage).toBe(50);
    expect(r.weaknessApplied).toBe(true);
  });

  it('skips weakness for moves that ignore it', () => {
    const r = resolveMove(input('STW04-003', { defenderWeakness: '雷' })); // エレキラッシュ
    expect(r.damage).toBe(20);
    expect(r.weaknessApplied).toBe(false);
  });

  it('subtracts the defender shield but never below 0', () => {
    expect(resolveMove(input('STW04-001', { defenderShield: 5 })).damage).toBe(5);
    const r = resolveMove(input('STW04-001', { defenderShield: 50 }));
    expect(r.damage).toBe(0);
    expect(r.blocked).toBe(10);
  });

  it('gives no damage and no weakness for zero-damage moves', () => {
    const r = resolveMove(input('STW03-002', { defenderWeakness: '水' })); // からにこもる
    expect(r.damage).toBe(0);
    expect(r.weaknessApplied).toBe(false);
    expect(r.shield).toBe(20);
  });
});

describe('resolveMove — effects', () => {
  it('applies recoil from the move itself', () => {
    expect(resolveMove(input('STW04-006')).selfDamage).toBe(30); // ボルテッカー
  });

  it('applies orientation recoil (とっしん 下)', () => {
    const r = resolveMove(input('STW05-003', { face: 'down' }));
    expect(r.damage).toBe(30);
    expect(r.selfDamage).toBe(20);
  });

  it('heals on matching orientation', () => {
    expect(resolveMove(input('STW01-006', { face: 'left' })).heal).toBe(40);
  });

  it('stacks shield from move and orientation (バリアー 上)', () => {
    expect(resolveMove(input('STW06-003', { face: 'up' })).shield).toBe(50);
  });

  it('tracks dice modifiers for both sides (やどりぎのタネ)', () => {
    const r = resolveMove(input('STW01-003', { face: 'front' }));
    expect(r.oppDiceDelta).toBe(-1);
    expect(r.selfDiceDelta).toBe(1);
  });

  it('applies both triggered clauses when one face is in both (10まんボルト 左)', () => {
    const r = resolveMove(input('STW04-004', { face: 'left' }));
    expect(r.damage).toBe(60);
    expect(r.selfDiceDelta).toBe(-2);
    expect(r.triggered).toEqual([0, 1]);
  });

  it('flags lock and repeat effects', () => {
    expect(resolveMove(input('STW01-004', { face: 'up' })).lockOppMove).toBe(true);
    expect(resolveMove(input('STW04-003', { face: 'front' })).repeat).toBe(true);
  });

  it('adds conditional damage only at low HP (ハイドロアンガー)', () => {
    expect(resolveMove(input('STW03-006', { face: 'up', attackerHp: 41 })).damage).toBe(40);
    expect(resolveMove(input('STW03-006', { face: 'up', attackerHp: 40 })).damage).toBe(100);
  });

  it('needs and uses rolled fire count (フレアストーム)', () => {
    const missing = resolveMove(input('STW02-005', { face: 'up' }));
    expect(missing.needs).toEqual([{ key: 'rolledEnergy', energy: '炎' }]);
    expect(resolveMove(input('STW02-005', { face: 'up', params: { rolledEnergy: 3 } })).damage).toBe(50);
  });

  it('needs and uses psychokinesis count', () => {
    const r = resolveMove(input('STW06-006', { face: 'front', params: { psychoCount: 4 } }));
    expect(r.damage).toBe(60);
    expect(resolveMove(input('STW06-006', { face: 'front' })).needs).toEqual([{ key: 'psychoCount' }]);
  });

  it('reflects opponent last move damage, doubled on matching face (リフレクション)', () => {
    expect(resolveMove(input('STW06-007', { opponentLastMoveDamage: 40 })).damage).toBe(40);
    expect(resolveMove(input('STW06-007', { face: 'up', opponentLastMoveDamage: 40 })).damage).toBe(80);
  });

  it('treats orientation-only damage on "-" moves (はねまわる)', () => {
    expect(resolveMove(input('STW05-004', { face: 'up' })).damage).toBe(70);
    expect(resolveMove(input('STW05-004', { face: 'back' })).damage).toBe(40);
    expect(resolveMove(input('STW05-004', { face: 'right' })).damage).toBe(20);
  });

  it('respects face overrides passed with the move', () => {
    const move = MOVES['STW04-005'];
    const overridden = { ...move, koro: [{ ...move.koro[0], faces: ['down' as const] }] };
    expect(resolveMove(input('STW04-005', { move: overridden, face: 'down' })).damage).toBe(80);
  });

  it('produces a readable breakdown', () => {
    const r = resolveMove(input('STW03-007', { face: 'up', defenderWeakness: '闘', defenderShield: 10 }));
    expect(r.breakdown.join('\n')).toMatch(/弱點/);
    expect(r.damage).toBe(70); // 30 + 30 + 20 - 10
  });
});
