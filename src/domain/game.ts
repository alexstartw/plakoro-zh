import { MOVES } from '../data/moves';
import { POKEMON } from '../data/pokemon';
import { diceForTurn } from './dice';
import { FACE_ZH } from './labels';
import type { Resolution } from './resolve';
import type { Die, Face } from './types';

export type Mode = 'simple' | 'sim';
export type PlayerIndex = 0 | 1;

export const BASE_DICE = 3;
/** 進化時 HP 回復量（上限也隨進化型態提高） */
export const EVOLVE_HEAL = 30;
const MOVES_PER_STAGE = 4;

export interface PlayerSetup {
  readonly pokemonId: string;
  readonly moveIds: readonly string[];
  readonly dice: readonly Die[];
  /** 進化後各型態使用的招式卡（key = 寶可夢 ID） */
  readonly evoMoveIds?: Readonly<Record<string, readonly string[]>>;
}

export interface PlayerState extends PlayerSetup {
  readonly hp: number;
  readonly maxHp: number;
  /** 一般回合擲幾顆能量骰（進化後增加） */
  readonly baseDice: number;
  readonly lastMoveId: string | null;
  /** 對手回合中自己受到的減傷，在自己回合開始時清除 */
  readonly shield: number;
  /** 下一個自己回合的能量骰增減 */
  readonly pendingDiceDelta: number;
  /** 這個回合的能量骰增減 */
  readonly turnDiceDelta: number;
  readonly pendingLockId: string | null;
  readonly turnLockId: string | null;
}

export interface LogEntry {
  readonly turn: number;
  readonly player: PlayerIndex;
  readonly text: string;
}

export interface GameState {
  readonly mode: Mode;
  readonly players: readonly [PlayerState, PlayerState];
  readonly current: PlayerIndex;
  readonly turn: number;
  readonly repeatMoveId: string | null;
  readonly winner: PlayerIndex | null;
  readonly log: readonly LogEntry[];
}

export interface TurnAction {
  readonly moveId: string;
  /** 能量是否湊齊 */
  readonly success: boolean;
  readonly faces: readonly Face[];
  readonly resolution?: Resolution;
  readonly lockTargetId?: string;
  /** 進化骰是否擲出〔進化〕 */
  readonly evolved?: boolean;
  /** 手動調整（無法自動處理的效果）：正數 = 增加 HP */
  readonly adjust?: { readonly selfHp: number; readonly oppHp: number };
}

export interface MoveAvailability {
  readonly id: string;
  readonly disabledReason: string | null;
}

const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);
const clampHp = (hp: number, max: number) => Math.min(max, Math.max(0, hp));

function initPlayer(setup: PlayerSetup): PlayerState {
  const pokemon = POKEMON[setup.pokemonId];
  const hp = pokemon?.hp ?? 120;
  return {
    ...setup,
    hp,
    maxHp: hp,
    baseDice: pokemon?.dice ?? BASE_DICE,
    lastMoveId: null,
    shield: 0,
    pendingDiceDelta: 0,
    turnDiceDelta: 0,
    pendingLockId: null,
    turnLockId: null,
  };
}

function startTurn(p: PlayerState, keepShield = false): PlayerState {
  return {
    ...p,
    shield: keepShield ? p.shield : 0,
    turnDiceDelta: p.pendingDiceDelta,
    pendingDiceDelta: 0,
    turnLockId: p.pendingLockId,
    pendingLockId: null,
  };
}

function finishTurn(p: PlayerState): PlayerState {
  return { ...p, turnDiceDelta: 0, turnLockId: null };
}

function withPlayers(state: GameState, a: PlayerIndex, pa: PlayerState, pb: PlayerState): GameState {
  const players: [PlayerState, PlayerState] = a === 0 ? [pa, pb] : [pb, pa];
  return { ...state, players };
}

export function createGame(mode: Mode, setups: readonly [PlayerSetup, PlayerSetup], first: PlayerIndex): GameState {
  const players: [PlayerState, PlayerState] = [initPlayer(setups[0]), initPlayer(setups[1])];
  players[first] = startTurn(players[first]);
  return { mode, players, current: first, turn: 1, repeatMoveId: null, winner: null, log: [] };
}

export function endTurn(state: GameState): GameState {
  const cur = state.current;
  const next = other(cur);
  const moved = withPlayers(state, cur, finishTurn(state.players[cur]), startTurn(state.players[next]));
  return { ...moved, current: next, turn: state.turn + 1, repeatMoveId: null };
}

/** 同一位玩家再進行一個回合（對手還沒行動，減傷保留） */
function extraTurn(state: GameState): GameState {
  const cur = state.current;
  const p = startTurn(finishTurn(state.players[cur]), true);
  return { ...withPlayers(state, cur, p, state.players[other(cur)]), turn: state.turn + 1, repeatMoveId: null };
}

export function currentDiceCount(state: GameState): number {
  const p = state.players[state.current];
  return diceForTurn({ base: p.baseDice, delta: p.turnDiceDelta, isFirstTurn: state.turn === 1 });
}

export function availableMoves(state: GameState): MoveAvailability[] {
  const p = state.players[state.current];
  return p.moveIds.map((id) => {
    if (state.repeatMoveId !== null) {
      return { id, disabledReason: id === state.repeatMoveId ? null : '連續使用中' };
    }
    if (id === p.turnLockId) return { id, disabledReason: '被對手封住' };
    if (id === p.lastMoveId) return { id, disabledReason: '上回合用過' };
    return { id, disabledReason: null };
  });
}

/** 對手最後選擇的招式卡面傷害（反射用） */
export function opponentLastMoveDamage(state: GameState): number {
  const last = state.players[other(state.current)].lastMoveId;
  return last ? MOVES[last]?.damage ?? 0 : 0;
}

/** 下一階有準備招式卡才能進化（設定時選了「最多進化到」哪一階） */
export function canEvolveFurther(p: PlayerSetup): boolean {
  const nextId = POKEMON[p.pokemonId]?.evolvesTo;
  return Boolean(nextId && POKEMON[nextId] && p.evoMoveIds?.[nextId] !== undefined);
}

/** 進化成下一個型態：HP 上限換成新型態、HP +30、換成該型態的招式卡 */
export function evolvePlayer(p: PlayerState): PlayerState {
  if (!canEvolveFurther(p)) return p;
  const next = POKEMON[POKEMON[p.pokemonId].evolvesTo as string];
  const picked = p.evoMoveIds?.[next.id];
  const moveIds = picked && picked.length === MOVES_PER_STAGE ? picked : next.moveIds.slice(0, MOVES_PER_STAGE);
  return {
    ...p,
    pokemonId: next.id,
    maxHp: next.hp,
    hp: clampHp(p.hp + EVOLVE_HEAL, next.hp),
    baseDice: next.dice,
    moveIds,
    lastMoveId: null,
  };
}

function nameOf(p: PlayerState): string {
  return POKEMON[p.pokemonId]?.nameZh ?? p.pokemonId;
}

function describe(action: TurnAction, attacker: PlayerState, extra: string[]): string {
  const moveName = MOVES[action.moveId]?.nameZh ?? action.moveId;
  const r = action.resolution;
  if (!action.success || !r) return `${nameOf(attacker)}「${moveName}」失敗`;
  const parts = [`${nameOf(attacker)}「${moveName}」${r.failed ? '因朝向失敗' : '成功'}`];
  if (action.faces.length > 0) parts.push(action.faces.map((f) => FACE_ZH[f]).join('、'));
  if (r.damage > 0) parts.push(`造成 ${r.damage} 傷害`);
  if (r.selfDamage > 0) parts.push(`自己受到 ${r.selfDamage}`);
  if (r.heal > 0) parts.push('回復 HP');
  if (r.shield > 0) parts.push('減傷');
  return [...parts, ...extra].join('・');
}

export function applyTurn(state: GameState, action: TurnAction): GameState {
  if (state.winner !== null) return state;
  const a = state.current;
  const d = other(a);
  const attacker = state.players[a];
  const defender = state.players[d];
  const r = action.success && action.resolution && !action.resolution.failed ? action.resolution : undefined;
  const lockId = r?.lockOppMove ? action.lockTargetId ?? null : null;
  const adjust = action.adjust ?? { selfHp: 0, oppHp: 0 };

  const extra: string[] = [];
  if (lockId) extra.push(`封住「${MOVES[lockId]?.nameZh ?? lockId}」`);
  if (adjust.oppHp !== 0) extra.push(`手動調整對手 ${adjust.oppHp > 0 ? '+' : ''}${adjust.oppHp}`);
  if (adjust.selfHp !== 0) extra.push(`手動調整自己 ${adjust.selfHp > 0 ? '+' : ''}${adjust.selfHp}`);

  let nextAttacker: PlayerState = {
    ...attacker,
    lastMoveId: action.moveId,
    hp: clampHp(attacker.hp - (r?.selfDamage ?? 0) + (r?.heal ?? 0) + adjust.selfHp, attacker.maxHp),
    shield: attacker.shield + (r?.shield ?? 0),
    pendingDiceDelta: attacker.pendingDiceDelta + (r?.selfDiceDelta ?? 0),
  };
  if (r?.evolve && action.evolved) {
    nextAttacker = evolvePlayer(nextAttacker);
    extra.push(`進化成${nameOf(nextAttacker)}！`);
  }
  const nextDefender: PlayerState = {
    ...defender,
    hp: clampHp(defender.hp - (r?.damage ?? 0) + adjust.oppHp, defender.maxHp),
    pendingDiceDelta: defender.pendingDiceDelta + (r?.oppDiceDelta ?? 0),
    pendingLockId: lockId ?? defender.pendingLockId,
  };

  const entry: LogEntry = { turn: state.turn, player: a, text: describe(action, attacker, extra) };
  const updated = { ...withPlayers(state, a, nextAttacker, nextDefender), log: [...state.log, entry] };
  const winner: PlayerIndex | null = nextDefender.hp <= 0 ? a : nextAttacker.hp <= 0 ? d : null;
  if (winner !== null) return { ...updated, winner };
  if (r?.repeat) return { ...updated, repeatMoveId: action.moveId };
  if (r?.extraTurn) return extraTurn(updated);
  return endTurn(updated);
}
