import { describe, expect, it } from 'vitest';
import { parseEffectText } from './effects';

describe('parseEffectText', () => {
  it.each([
    ['追加 20 傷害。', [{ kind: 'addDamage', amount: 20 }]],
    ['造成 20 傷害。', [{ kind: 'addDamage', amount: 20 }]],
    ['自己都受 30 傷害。', [{ kind: 'selfDamage', amount: 30 }]],
    ['自己下一回合，能量骰子減少 2 個。', [{ kind: 'selfDice', delta: -2 }]],
    ['自己下一回合，能量骰子增加 1 個。', [{ kind: 'selfDice', delta: 1 }]],
    ['對手下一回合，對手能量骰子減少 1 個。', [{ kind: 'oppDice', delta: -1 }]],
    ['對手下一回合，自己受到嘅傷害 -20。', [{ kind: 'shield', amount: 20 }]],
    ['受到嘅傷害再 -30。', [{ kind: 'shield', amount: 30 }]],
    ['呢個招式會失敗。', [{ kind: 'fail' }]],
    ['呢個招式合共擲 3 次角色骰子。', [{ kind: 'koroRolls', count: 3 }]],
    ['每次角色骰子成功，追加 30 傷害。', [{ kind: 'addPerHit', amount: 30 }]],
    ['同時擲進化骰子同角色骰子，擲出〔進化〕就進化！再 HP +30！', [{ kind: 'evolve' }]],
    ['自己再行多一個回合。（進化骰子失敗都照行。）', [{ kind: 'extraTurn' }]],
    ['自己回復 40 HP。', [{ kind: 'heal', amount: 40 }]],
    ['再回復 40 HP。', [{ kind: 'heal', amount: 40 }]],
    ['自己回復全部 HP。', [{ kind: 'healFull' }]],
    ['選對手一個招式，對手下一回合唔可以用嗰個招式。', [{ kind: 'lockOppMove' }]],
    ['自己剩餘 HP 40 或以下時，追加 60 傷害。', [{ kind: 'addDamageIfLowHp', threshold: 40, amount: 60 }]],
    ['對手下一回合，自己唔會受到招式傷害。（傷害以外嘅效果照受。）', [{ kind: 'immune' }]],
    ['按擲出嘅火能量數量 ×10 追加傷害。', [{ kind: 'perRolledEnergy', energy: '炎', per: 10 }]],
    ['呢個招式唔計算弱點。', [{ kind: 'ignoreWeakness' }]],
    ['再使用一次「電擊連打」。 （可以重複到失敗為止。）', [{ kind: 'repeat' }]],
    ['對手擲 3 個能量骰子，按出得最多嗰種能量嘅數量 ×10 追加傷害。', [{ kind: 'psychokinesis', per: 10 }]],
    ['對對手造成佢最後選嘅招式所寫嘅傷害。（唔計嗰個招式嘅角色骰子效果。）', [{ kind: 'reflect' }]],
    ['呢個招式造成嘅傷害變成兩倍。', [{ kind: 'multiplyDamage', factor: 2 }]],
    ['對手係〔龍〕屬性嘅話，追加 30 傷害。', [{ kind: 'addIfOppType', type: '竜', amount: 30 }]],
  ])('%s', (text, expected) => {
    expect(parseEffectText(text)).toEqual(expected);
  });

  it('parses several sentences', () => {
    expect(parseEffectText('對手下一回合，對手能量骰子減少 1 個。自己下一回合，能量骰子增加 1 個。')).toEqual([
      { kind: 'oppDice', delta: -1 },
      { kind: 'selfDice', delta: 1 },
    ]);
  });

  it('keeps the known part and marks the rest manual', () => {
    expect(parseEffectText('對手下一回合，對手能量骰子減少 1 個。仲要唔可以擲角色骰子。')).toEqual([
      { kind: 'oppDice', delta: -1 },
      { kind: 'manual' },
    ]);
  });

  it('marks unknown text as manual', () => {
    expect(parseEffectText('對手下一回合，對手使用嘅招式由自己選擇。')).toEqual([{ kind: 'manual' }]);
  });

  it('returns nothing for empty text', () => {
    expect(parseEffectText('')).toEqual([]);
  });
});
