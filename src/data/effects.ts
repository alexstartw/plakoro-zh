import type { Effect, Energy, MoveType } from '../domain/types';

/*
 * 把資料站的效果文字（港式中文原文）轉成規則引擎可以處理的效果。
 * 看不懂的句子轉成 { kind: 'manual' }，由玩家自行套用。
 */

const TYPE_WORD: Readonly<Record<string, MoveType>> = {
  草: '草', 火: '炎', 水: '水', 雷: '雷', 超: '超', 格: '闘', 惡: '悪', 鋼: '鋼', 龍: '竜', 飛: '空', 無: '無',
};

type Rule = readonly [RegExp, (m: RegExpMatchArray) => Effect[]];
const n = (s: string) => Number(s);

const RULES: readonly Rule[] = [
  [/^(?:追加|造成) (\d+) 傷害$/, (m) => [{ kind: 'addDamage', amount: n(m[1]) }]],
  [/^自己都受 (\d+) 傷害$/, (m) => [{ kind: 'selfDamage', amount: n(m[1]) }]],
  [/^自己下一回合，能量骰子(減少|增加) (\d+) 個$/, (m) => [{ kind: 'selfDice', delta: (m[1] === '減少' ? -1 : 1) * n(m[2]) }]],
  [/^對手下一回合，對手能量骰子減少 (\d+) 個$/, (m) => [{ kind: 'oppDice', delta: -n(m[1]) }]],
  [/^(?:對手下一回合，自己受到嘅傷害|受到嘅傷害再) -(\d+)$/, (m) => [{ kind: 'shield', amount: n(m[1]) }]],
  [/^呢個招式會失敗$/, () => [{ kind: 'fail' }]],
  [/^呢個招式合共擲 (\d+) 次角色骰子$/, (m) => [{ kind: 'koroRolls', count: n(m[1]) }]],
  [/^每次角色骰子成功，追加 (\d+) 傷害$/, (m) => [{ kind: 'addPerHit', amount: n(m[1]) }]],
  [/^同時擲進化骰子同角色骰子，擲出〔進化〕就進化！再 HP \+\d+！$/, () => [{ kind: 'evolve' }]],
  [/^自己再行多一個回合$/, () => [{ kind: 'extraTurn' }]],
  [/^(?:自己|再)回復 (\d+) HP$/, (m) => [{ kind: 'heal', amount: n(m[1]) }]],
  [/^自己回復全部 HP$/, () => [{ kind: 'healFull' }]],
  [/^選對手一個招式，對手下一回合唔可以用嗰個招式$/, () => [{ kind: 'lockOppMove' }]],
  [/^自己剩餘 HP (\d+) 或以下時，追加 (\d+) 傷害$/, (m) => [{ kind: 'addDamageIfLowHp', threshold: n(m[1]), amount: n(m[2]) }]],
  [/^對手下一回合，自己唔會受到招式傷害$/, () => [{ kind: 'immune' }]],
  [/^按擲出嘅(.)能量數量 ×(\d+) 追加傷害$/, (m) => {
    const energy = TYPE_WORD[m[1]];
    return energy && energy !== '無' ? [{ kind: 'perRolledEnergy', energy: energy as Energy, per: n(m[2]) }] : [{ kind: 'manual' }];
  }],
  [/^呢個招式唔計算弱點$/, () => [{ kind: 'ignoreWeakness' }]],
  [/^再使用一次「.+」$/, () => [{ kind: 'repeat' }]],
  [/^對手擲 \d+ 個能量骰子，按出得最多嗰種能量嘅數量 ×(\d+) 追加傷害$/, (m) => [{ kind: 'psychokinesis', per: n(m[1]) }]],
  [/^對對手造成佢最後選嘅招式所寫嘅傷害$/, () => [{ kind: 'reflect' }]],
  [/^呢個招式造成嘅傷害變成兩倍$/, () => [{ kind: 'multiplyDamage', factor: 2 }]],
  [/^對手係〔(.)〕屬性嘅話，追加 (\d+) 傷害$/, (m) => {
    const type = TYPE_WORD[m[1]];
    return type ? [{ kind: 'addIfOppType', type, amount: n(m[2]) }] : [{ kind: 'manual' }];
  }],
];

/** 去掉全形括號內的補充說明，再以「。」切成句子 */
function sentences(text: string): string[] {
  return text
    .replace(/（[^）]*）/g, '')
    .split('。')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseEffectText(text: string): Effect[] {
  const effects = sentences(text).flatMap((sentence) => {
    for (const [re, build] of RULES) {
      const m = sentence.match(re);
      if (m) return build(m);
    }
    return [{ kind: 'manual' } as Effect];
  });
  // 同一段文字只需要一個「手動」標記
  return effects.filter((e, i) => e.kind !== 'manual' || effects.findIndex((x) => x.kind === 'manual') === i);
}
