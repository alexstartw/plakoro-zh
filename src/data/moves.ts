import type { Move } from '../domain/types';
import {
  add, addKoro, double, heal, koro, lock, lowHp, moveFor, noWeakness, oppDice,
  perEnergy, psycho, recoil, reflect, repeat, selfDice, shield,
} from './builders';

/*
 * 資料來源：競技玩具研究所 プラコロまとめ（https://kyoganken.sakura.ne.jp/plakoro/）
 * 非官方資料，可能與實體卡不同；可在 App 中覆寫角色骰朝向。
 */

const LOCK_JA = '相手のワザを１つ選ぶ。次の相手の番、そのワザは使えない。';
const LOCK_ZH = '選對手 1 個招式，對手下一回合不能使用。';

const bulbasaur = moveFor('ST01');
const charmander = moveFor('ST02');
const squirtle = moveFor('ST03');
const pikachu = moveFor('ST04');
const eevee = moveFor('ST05');
const mew = moveFor('ST06');

const LIST: Move[] = [
  // ── フシギダネ 妙蛙種子 ──
  bulbasaur({ id: 'STW01-001', nameJa: 'つるのむち', nameZh: '藤鞭', type: '草', cost: '草', damage: 10, koro: [addKoro('上前後', 20)] }),
  bulbasaur({ id: 'STW01-002', nameJa: 'はっぱカッター', nameZh: '飛葉快刀', type: '草', cost: '草草', damage: 20, koro: [addKoro('上左右', 20)] }),
  bulbasaur({
    id: 'STW01-003', nameJa: 'やどりぎのタネ', nameZh: '寄生種子', type: '草', cost: '草草', damage: 10,
    koro: [koro('上前左右', [oppDice(-1), selfDice(1)],
      '次の相手の番、相手のエネコロを１個少なくする。次の自分の番、自分のエネコロを１個多くする。',
      '對手下一回合能量骰少 1 顆；自己下一回合能量骰多 1 顆。')],
  }),
  bulbasaur({ id: 'STW01-004', nameJa: 'くさむすび', nameZh: '打草結', type: '草', cost: '草草草', damage: 30, koro: [koro('上前後', [lock], LOCK_JA, LOCK_ZH)] }),
  bulbasaur({
    id: 'STW01-005', nameJa: 'とつげき', nameZh: '突擊', type: '草', cost: '草草草', damage: 30,
    koro: [addKoro('上前', 40), koro('下後', [recoil(30)], 'このポケモンにも30ダメージ。', '這隻寶可夢也受到 30 傷害。')],
  }),
  bulbasaur({ id: 'STW01-006', nameJa: 'ギガドレイン', nameZh: '終極吸取', type: '草', cost: '草草草草', damage: 40, koro: [koro('上左右', [heal(40)], 'このポケモンのHPを40回復する。', '這隻寶可夢回復 40 HP。')] }),
  bulbasaur({ id: 'STW01-007', nameJa: 'アシッドボム', nameZh: '酸液炸彈', type: '悪', cost: '悪無無', damage: 10, koro: [addKoro('上左右', 20)] }),

  // ── ヒトカゲ 小火龍 ──
  charmander({ id: 'STW02-001', nameJa: 'ひのこ', nameZh: '火花', type: '炎', cost: '炎炎', damage: 20, koro: [addKoro('上前', 30)] }),
  charmander({ id: 'STW02-002', nameJa: 'ヒートアップ', nameZh: '升溫', type: '炎', cost: '炎炎', damage: 10, koro: [koro('上前', [selfDice(2)], '次の自分の番、自分のエネコロを2個多くする。', '自己下一回合能量骰多 2 顆。')] }),
  charmander({
    id: 'STW02-003', nameJa: 'かえんほうしゃ', nameZh: '噴射火焰', type: '炎', cost: '炎炎炎', damage: 40,
    koro: [addKoro('上前', 20), koro('下後左右', [selfDice(-1)], '次の自分の番、自分のエネコロを1個少なくする。', '自己下一回合能量骰少 1 顆。')],
  }),
  charmander({ id: 'STW02-004', nameJa: 'ほのおのキバ', nameZh: '火焰牙', type: '炎', cost: '炎炎炎炎', damage: 30, koro: [addKoro('上前', 30)] }),
  charmander({
    id: 'STW02-005', nameJa: 'フレアストーム', nameZh: '烈焰風暴', type: '炎', cost: '無無無無無', damage: 20,
    koro: [koro('上左右', [perEnergy('炎', 10)], 'エネコロで出た炎エネルギーの数×10ダメージ追加。', '追加「能量骰擲出的火能量數 ×10」傷害。')],
  }),
  charmander({ id: 'STW02-006', nameJa: 'かみなりパンチ', nameZh: '雷電拳', type: '雷', cost: '雷無無', damage: 10, koro: [addKoro('上前左右', 20)] }),
  charmander({ id: 'STW02-007', nameJa: 'メタルクロー', nameZh: '金屬爪', type: '鋼', cost: '鋼無無', damage: 20, koro: [addKoro('上', 40)] }),

  // ── ゼニガメ 傑尼龜 ──
  squirtle({ id: 'STW03-001', nameJa: 'みずでっぽう', nameZh: '水槍', type: '水', cost: '水', damage: 10, koro: [addKoro('上後', 20)] }),
  squirtle({
    id: 'STW03-002', nameJa: 'からにこもる', nameZh: '縮入殼中', type: '水', cost: '水', damage: null,
    effects: [shield(20)],
    effectJa: '次の相手の番、このポケモンが受けるダメージを-20する。',
    effectZh: '對手下一回合，這隻寶可夢受到的傷害 -20。',
    koro: [koro('後', [heal(30)], 'このポケモンのHPを30回復する。', '這隻寶可夢回復 30 HP。')],
  }),
  squirtle({ id: 'STW03-003', nameJa: 'みずのはどう', nameZh: '水之波動', type: '水', cost: '水水', damage: 20, koro: [addKoro('上左右', 20)] }),
  squirtle({ id: 'STW03-004', nameJa: 'シェルアタック', nameZh: '貝殼攻擊', type: '水', cost: '水水水', damage: 30, koro: [koro('上前後', [shield(20)], '次の相手の番、このポケモンが受けるダメージを-20する。', '對手下一回合，這隻寶可夢受到的傷害 -20。')] }),
  squirtle({ id: 'STW03-005', nameJa: 'バブルこうせん', nameZh: '泡沫光線', type: '水', cost: '水水水', damage: 30, koro: [koro('上前後', [oppDice(-1)], '次の相手の番、相手のエネコロを1個少なくする。', '對手下一回合能量骰少 1 顆。')] }),
  squirtle({
    id: 'STW03-006', nameJa: 'ハイドロアンガー', nameZh: '水流之怒', type: '水', cost: '水水水水', damage: 40,
    koro: [koro('上前後', [lowHp(40, 60)], 'このポケモンの残りHPが40以下なら、60ダメージ追加。', '這隻寶可夢剩餘 HP 在 40 以下時，追加 60 傷害。')],
  }),
  squirtle({ id: 'STW03-007', nameJa: 'マッドショット', nameZh: '泥巴射擊', type: '闘', cost: '闘無無無', damage: 30, koro: [addKoro('上左右', 30)] }),

  // ── ピカチュウ 皮卡丘 ──
  pikachu({ id: 'STW04-001', nameJa: 'かじる', nameZh: '啃咬', type: '雷', cost: '雷', damage: 10, koro: [addKoro('上前', 30)] }),
  pikachu({ id: 'STW04-002', nameJa: 'でんきショック', nameZh: '電擊', type: '雷', cost: '雷雷', damage: 10, koro: [addKoro('上下左右', 20)] }),
  pikachu({
    id: 'STW04-003', nameJa: 'エレキラッシュ', nameZh: '電氣猛衝', type: '雷', cost: '雷雷', damage: 20,
    effects: [noWeakness], effectJa: 'この技は弱点を計算しない。', effectZh: '這個招式不計算弱點。',
    koro: [koro('上前', [repeat], 'もう１回「エレキラッシュ」を使う。（失敗するまでくり返せる。）', '再使用 1 次「電氣猛衝」（可以重複到失敗為止）。')],
  }),
  pikachu({
    id: 'STW04-004', nameJa: '１０まんボルト', nameZh: '十萬伏特', type: '雷', cost: '雷雷雷', damage: 30,
    koro: [addKoro('上左右', 30), koro('下左右', [selfDice(-2)], '次の自分の番、自分のエネコロを２個少なくする。', '自己下一回合能量骰少 2 顆。')],
  }),
  pikachu({ id: 'STW04-005', nameJa: 'かみなり', nameZh: '打雷', type: '雷', cost: '雷雷雷', damage: 20, koro: [addKoro('上', 60)] }),
  pikachu({
    id: 'STW04-006', nameJa: 'ボルテッカー', nameZh: '伏特攻擊', type: '雷', cost: '雷雷雷雷', damage: 40,
    effects: [recoil(30)], effectJa: 'このポケモンにも30ダメージ。', effectZh: '這隻寶可夢也受到 30 傷害。',
    koro: [addKoro('上前後', 40)],
  }),
  pikachu({
    id: 'STW04-007', nameJa: 'アイアンテール', nameZh: '鐵尾', type: '鋼', cost: '鋼', damage: 20,
    koro: [koro('上前後', [shield(10)], '次の相手の番、このポケモンが受けるダメージを-10する。', '對手下一回合，這隻寶可夢受到的傷害 -10。')],
    note: '另一來源寫觸發朝向為「站立・側躺」，請對照實體卡。',
  }),

  // ── イーブイ 伊布 ──
  eevee({ id: 'STW05-001', nameJa: 'しっぽではたく', nameZh: '甩尾拍打', type: '無', cost: '空', damage: 10, koro: [addKoro('上左右', 10)] }),
  eevee({ id: 'STW05-002', nameJa: 'たいあたり', nameZh: '撞擊', type: '無', cost: '空空', damage: 10, koro: [addKoro('上前左右', 20)] }),
  eevee({
    id: 'STW05-003', nameJa: 'とっしん', nameZh: '猛撞', type: '無', cost: '空空', damage: 30,
    koro: [addKoro('上前', 20), koro('下後', [recoil(20)], 'このポケモンにも20ダメージ。', '這隻寶可夢也受到 20 傷害。')],
  }),
  eevee({
    id: 'STW05-004', nameJa: 'はねまわる', nameZh: '蹦跳', type: '無', cost: '空空空', damage: null,
    koro: [addKoro('上', 70), addKoro('前後', 40), koro('下左右', [add(20)], '20ダメージを与える。', '造成 20 傷害。')],
  }),
  eevee({ id: 'STW05-005', nameJa: 'ぜんりょくダッシュ', nameZh: '全力衝刺', type: '無', cost: '無無無無無', damage: 40, koro: [addKoro('上前後', 40)] }),
  eevee({ id: 'STW05-006', nameJa: 'あまえる', nameZh: '撒嬌', type: '超', cost: '超', damage: 20, koro: [koro('上前左右', [oppDice(-2)], '次の相手の番、相手のエネコロを2個少なくする。', '對手下一回合能量骰少 2 顆。')] }),
  eevee({ id: 'STW05-007', nameJa: 'かみつく', nameZh: '咬住', type: '悪', cost: '悪無無', damage: 10, koro: [addKoro('上左右', 20)] }),

  // ── ミュウ 夢幻 ──
  mew({ id: 'STW06-001', nameJa: 'ねんりき', nameZh: '念力', type: '超', cost: '超', damage: 10, koro: [addKoro('上左右', 20)] }),
  mew({ id: 'STW06-002', nameJa: 'サイケこうせん', nameZh: '幻象光線', type: '超', cost: '超超', damage: 20, koro: [addKoro('上下', 30)] }),
  mew({
    id: 'STW06-003', nameJa: 'バリアー', nameZh: '屏障', type: '超', cost: '超超', damage: null,
    effects: [shield(20)],
    effectJa: '次の相手の番、このポケモンが受けるダメージを-20する。',
    effectZh: '對手下一回合，這隻寶可夢受到的傷害 -20。',
    koro: [koro('上前', [shield(30)], '受けるダメージをさらに-30する。', '受到的傷害再 -30。')],
  }),
  mew({ id: 'STW06-004', nameJa: 'メモリースキップ', nameZh: '記憶跳躍', type: '超', cost: '超超', damage: 20, koro: [koro('上左右', [lock], LOCK_JA, LOCK_ZH)] }),
  mew({ id: 'STW06-005', nameJa: 'サイコショット', nameZh: '精神衝擊', type: '超', cost: '超超超', damage: 30, koro: [addKoro('上下前後', 20)] }),
  mew({
    id: 'STW06-006', nameJa: 'サイコキネシス', nameZh: '精神強念', type: '超', cost: '超超超', damage: 20,
    koro: [koro('上前後', [psycho(10)], '相手はエネコロ３個振る。一番多く出たタイプのエネルギーの数×10ダメージ追加。', '對手擲 3 顆能量骰，追加「擲出最多的那種能量數 ×10」傷害。')],
  }),
  mew({
    id: 'STW06-007', nameJa: 'リフレクション', nameZh: '反射', type: '超', cost: '超超超超', damage: null,
    effects: [reflect],
    effectJa: '相手が最後に選んだワザに書かれているダメージを相手に与える。（選んだワザのキャラコロの効果は無視する。）',
    effectZh: '對對手造成「對手最後選擇的招式」卡面上標示的傷害（忽略該招式的角色骰效果）。',
    koro: [koro('上左右', [double], 'このワザで与えるダメージは２倍になる。', '這個招式造成的傷害變成 2 倍。')],
  }),
];

export const MOVES: Readonly<Record<string, Move>> = Object.fromEntries(LIST.map((m) => [m.id, m]));
export const MOVE_LIST: readonly Move[] = LIST;
