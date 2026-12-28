import { describe, expect, it } from 'vitest';
import { MOVES } from '../data/moves';
import { IMMUNE_SHIELD, koroRollCount, resolveMove, type ResolveInput } from './resolve';
import type { Face } from './types';

function input(moveId: string, faces: Face[] = [], overrides: Partial<ResolveInput> = {}): ResolveInput {
  const move = MOVES[moveId];
  if (!move) throw new Error(`missing move ${moveId}`);
  return {
    move,
    faces,
    attackerHp: 120,
    defenderType: '草',
    defenderWeakness: '草',
    defenderShield: 0,
    opponentLastMoveDamage: 0,
    params: {},
    ...overrides,
  };
}

// 皮卡丘
const BITE = 'st04-01-01'; // 咬 10，站立／仰躺 +30
const THUNDER = 'st04-01-05'; // 打雷 20，站立 +60
const ELECTRO = 'st04-01-03'; // 電擊連打：不計弱點、站立／仰躺再使用
const BOLT = 'st04-01-04'; // 十萬伏特：站立／左右 +30、倒立／仰躺／趴臥 下回合 -2
const VOLT = 'st04-01-06'; // 伏特攻擊：自己受 30
const MUD = 'st03-01-07'; // 潑泥 鬥 30

describe('resolveMove — damage', () => {
  it('deals printed damage when orientation does not match', () => {
    const r = resolveMove(input(THUNDER, ['down']));
    expect(r.damage).toBe(20);
    expect(r.triggered).toEqual([]);
  });

  it('adds orientation damage when it matches', () => {
    const r = resolveMove(input(THUNDER, ['up']));
    expect(r.damage).toBe(80);
    expect(r.triggered).toEqual([0]);
  });

  it('adds weakness +20 when move type matches', () => {
    const r = resolveMove(input(MUD, [], { defenderWeakness: '闘' }));
    expect(r.damage).toBe(50);
    expect(r.weaknessApplied).toBe(true);
  });

  it('skips weakness for moves that ignore it', () => {
    const r = resolveMove(input(ELECTRO, [], { defenderWeakness: '雷' }));
    expect(r.damage).toBe(20);
    expect(r.weaknessApplied).toBe(false);
  });

  it('subtracts the defender shield but never below 0', () => {
    expect(resolveMove(input(BITE, [], { defenderShield: 5 })).damage).toBe(5);
    const r = resolveMove(input(BITE, [], { defenderShield: 50 }));
    expect(r.damage).toBe(0);
    expect(r.blocked).toBe(10);
  });

  it('gives no damage and no weakness for zero-damage moves', () => {
    const r = resolveMove(input('st03-01-02', [], { defenderWeakness: '水' })); // 縮入殼中
    expect(r.damage).toBe(0);
    expect(r.weaknessApplied).toBe(false);
    expect(r.shield).toBe(20);
  });

  it('adds damage only against the named type', () => {
    const move = { ...MOVES[BITE], effects: [{ kind: 'addIfOppType' as const, type: '竜' as const, amount: 30 }] };
    expect(resolveMove(input(BITE, [], { move, defenderType: '竜' })).damage).toBe(40);
    expect(resolveMove(input(BITE, [], { move, defenderType: '水' })).damage).toBe(10);
  });
});

describe('resolveMove — effects', () => {
  it('applies recoil from the move itself', () => {
    expect(resolveMove(input(VOLT)).selfDamage).toBe(30);
  });

  it('applies orientation recoil (猛撞 倒立)', () => {
    const r = resolveMove(input('st05-01-03', ['down']));
    expect(r.damage).toBe(30);
    expect(r.selfDamage).toBe(20);
  });

  it('heals on matching orientation', () => {
    expect(resolveMove(input('st01-01-06', ['left'])).heal).toBe(40);
  });

  it('stacks shield from move and orientation (屏障 站立)', () => {
    expect(resolveMove(input('st06-01-03', ['up'])).shield).toBe(50);
  });

  it('tracks dice modifiers for both sides (寄生種子)', () => {
    const r = resolveMove(input('st01-01-03', ['front']));
    expect(r.oppDiceDelta).toBe(-1);
    expect(r.selfDiceDelta).toBe(1);
  });

  it('applies only the matching clause (十萬伏特)', () => {
    expect(resolveMove(input(BOLT, ['left'])).damage).toBe(60);
    const r = resolveMove(input(BOLT, ['front']));
    expect(r.damage).toBe(30);
    expect(r.selfDiceDelta).toBe(-2);
  });

  it('flags lock and repeat effects', () => {
    expect(resolveMove(input('st01-01-04', ['up'])).lockOppMove).toBe(true);
    expect(resolveMove(input(ELECTRO, ['front'])).repeat).toBe(true);
  });

  it('adds conditional damage only at low HP (水流怒濤)', () => {
    expect(resolveMove(input('st03-01-06', ['up'], { attackerHp: 41 })).damage).toBe(40);
    expect(resolveMove(input('st03-01-06', ['up'], { attackerHp: 40 })).damage).toBe(100);
  });

  it('needs and uses rolled fire count (烈焰風暴)', () => {
    expect(resolveMove(input('st02-01-05', ['up'])).needs).toEqual([{ key: 'rolledEnergy', energy: '炎' }]);
    expect(resolveMove(input('st02-01-05', ['up'], { params: { rolledEnergy: 3 } })).damage).toBe(50);
  });

  it('needs and uses psychokinesis count', () => {
    expect(resolveMove(input('st06-01-06', ['front'], { params: { psychoCount: 4 } })).damage).toBe(60);
    expect(resolveMove(input('st06-01-06', ['front'])).needs).toEqual([{ key: 'psychoCount' }]);
  });

  it('reflects opponent last move damage, doubled on matching face', () => {
    expect(resolveMove(input('st06-01-07', [], { opponentLastMoveDamage: 40 })).damage).toBe(40);
    expect(resolveMove(input('st06-01-07', ['up'], { opponentLastMoveDamage: 40 })).damage).toBe(80);
  });

  it('deals orientation-only damage on "-" moves (亂蹦亂跳)', () => {
    expect(resolveMove(input('st05-01-04', ['up'])).damage).toBe(70);
    expect(resolveMove(input('st05-01-04', ['back'])).damage).toBe(40);
    expect(resolveMove(input('st05-01-04', ['right'])).damage).toBe(20);
  });
});

describe('resolveMove — new mechanics', () => {
  it('fails the move on a failing orientation (飛翔)', () => {
    const r = resolveMove(input('eb01-05-10', ['down']));
    expect(r.failed).toBe(true);
    expect(r.damage).toBe(0);
    expect(r.shield).toBe(0);
  });

  it('grants immunity on a good orientation (飛翔)', () => {
    const r = resolveMove(input('eb01-05-10', ['up']));
    expect(r.damage).toBe(30);
    expect(r.shield).toBe(IMMUNE_SHIELD);
  });

  it('counts each matching roll for multi-roll moves (伏特連擊)', () => {
    expect(koroRollCount(MOVES['eb01-05-03'])).toBe(3);
    expect(koroRollCount(MOVES[BITE])).toBe(1);
    expect(resolveMove(input('eb01-05-03', ['up', 'down', 'left'])).damage).toBe(70); // 10 + 2×30
    expect(resolveMove(input('eb01-05-03', ['down', 'down', 'back'])).damage).toBe(10);
  });

  it('flags evolution and extra turn (進化機會)', () => {
    const r = resolveMove(input('es01-01-04', ['up']));
    expect(r.evolve).toBe(true);
    expect(r.extraTurn).toBe(true);
    expect(resolveMove(input('es01-01-04', ['down'])).extraTurn).toBe(false);
  });

  it('marks unsupported text as manual (雷電鎖鏈 再擲一次)', () => {
    const r = resolveMove(input('eb01-05-09', ['up']));
    expect(r.manual).toBe(true);
    expect(r.damage).toBe(60);
  });

  it('respects face overrides passed with the move', () => {
    const move = MOVES[THUNDER];
    const overridden = { ...move, koro: [{ ...move.koro[0], faces: ['down' as const] }] };
    expect(resolveMove(input(THUNDER, ['down'], { move: overridden })).damage).toBe(80);
  });

  it('produces a readable breakdown', () => {
    const r = resolveMove(input(MUD, ['up'], { defenderWeakness: '闘', defenderShield: 10 }));
    expect(r.breakdown.join('\n')).toMatch(/弱點/);
    expect(r.damage).toBe(70); // 30 + 30 + 20 - 10
  });
});
