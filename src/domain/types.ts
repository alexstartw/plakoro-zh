/** 能量（エネルギー）。無色不是骰面能量，只出現在招式需求。 */
export type Energy = '草' | '炎' | '水' | '雷' | '超' | '闘' | '悪' | '鋼' | '竜' | '空';
export type CostSymbol = Energy | '無';
export type MoveType = Energy | '無';

/** 角色骰（キャラコロ）朝向：上=立ち 下=逆立ち 前=あおむけ 後=うつぶせ 左右=横向き */
export type Face = 'up' | 'down' | 'front' | 'back' | 'left' | 'right';

export type Effect =
  | { readonly kind: 'addDamage'; readonly amount: number }
  | { readonly kind: 'selfDamage'; readonly amount: number }
  | { readonly kind: 'heal'; readonly amount: number }
  /** 對手下一回合，自己受到的傷害減少 */
  | { readonly kind: 'shield'; readonly amount: number }
  /** 對手下一回合能量骰數量增減 */
  | { readonly kind: 'oppDice'; readonly delta: number }
  /** 自己下一回合能量骰數量增減 */
  | { readonly kind: 'selfDice'; readonly delta: number }
  /** 指定對手 1 個招式，對手下一回合不能用 */
  | { readonly kind: 'lockOppMove' }
  /** 可以再使用一次同一招式 */
  | { readonly kind: 'repeat' }
  | { readonly kind: 'addDamageIfLowHp'; readonly threshold: number; readonly amount: number }
  /** 擲出的指定能量數 × per 追加傷害 */
  | { readonly kind: 'perRolledEnergy'; readonly energy: Energy; readonly per: number }
  /** 對手擲 3 顆能量骰，最多的那種能量數 × per 追加傷害 */
  | { readonly kind: 'psychokinesis'; readonly per: number }
  /** 傷害改為對手最後選擇的招式上標示的傷害 */
  | { readonly kind: 'reflect' }
  | { readonly kind: 'multiplyDamage'; readonly factor: number }
  | { readonly kind: 'ignoreWeakness' };

export interface KoroEffect {
  readonly faces: readonly Face[];
  readonly effects: readonly Effect[];
  readonly textJa: string;
  readonly textZh: string;
}

export interface Move {
  readonly id: string;
  readonly nameJa: string;
  readonly nameZh: string;
  readonly pokemonId: string;
  readonly type: MoveType;
  readonly cost: readonly CostSymbol[];
  /** null = 卡面無傷害（「-」） */
  readonly damage: number | null;
  readonly effects: readonly Effect[];
  readonly effectJa?: string;
  readonly effectZh?: string;
  readonly koro: readonly KoroEffect[];
  readonly note?: string;
}

export interface Pokemon {
  readonly id: string;
  readonly nameJa: string;
  readonly nameZh: string;
  readonly type: MoveType;
  readonly hp: number;
  readonly weakness: Energy;
  readonly set: string;
  readonly moveIds: readonly string[];
}

/** 能量骰的一面：1 個（單晶片）或 2 個（雙晶片）能量 */
export type DieFace = readonly Energy[];
/** 一顆能量骰的 6 面 */
export type Die = readonly DieFace[];
