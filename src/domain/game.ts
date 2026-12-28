import { MOVES } from '../data/moves';
import { POKEMON } from '../data/pokemon';
import { diceForTurn } from './dice';
import { FACE_ZH } from './labels';
import type { Resolution } from './resolve';
import type { Die, Face } from './types';

export type Mode = 'simple' | 'sim';
export type PlayerIndex = 0 | 1;

export const BASE_DICE = 3;

export interface PlayerSetup {
  readonly pokemonId: string;
  readonly moveIds: readonly string[];
  readonly dice: readonly Die[];
}

export interface PlayerState extends PlayerSetup {
  readonly hp: number;
  readonly maxHp: number;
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
  readonly success: boolean;
  readonly face: Face | null;
  readonly resolution?: Resolution;
  readonly lockTargetId?: string;
}

export interface MoveAvailability {
  readonly id: string;
  readonly disabledReason: string | null;
}

const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

function initPlayer(setup: PlayerSetup): PlayerState {
  const hp = POKEMON[setup.pokemonId]?.hp ?? 120;
  return {
    ...setup,
    hp,
    maxHp: hp,
    lastMoveId: null,
    shield: 0,
    pendingDiceDelta: 0,
    turnDiceDelta: 0,
    pendingLockId: null,
    turnLockId: null,
  };
}

function startTurn(p: PlayerState): PlayerState {
  return {
    ...p,
    shield: 0,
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

export function currentDiceCount(state: GameState): number {
  const p = state.players[state.current];
  return diceForTurn({ base: BASE_DICE, delta: p.turnDiceDelta, isFirstTurn: state.turn === 1 });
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

function nameOf(p: PlayerState): string {
  return POKEMON[p.pokemonId]?.nameZh ?? p.pokemonId;
}

function describe(action: TurnAction, attacker: PlayerState, lockName: string | null): string {
  const moveName = MOVES[action.moveId]?.nameZh ?? action.moveId;
  if (!action.success || !action.resolution) return `${nameOf(attacker)}「${moveName}」失敗`;
  const r = action.resolution;
  const parts = [`${nameOf(attacker)}「${moveName}」成功`];
  if (action.face) parts.push(FACE_ZH[action.face]);
  if (r.damage > 0) parts.push(`造成 ${r.damage} 傷害`);
  if (r.selfDamage > 0) parts.push(`自己受到 ${r.selfDamage}`);
  if (r.heal > 0) parts.push(`回復 ${r.heal}`);
  if (r.shield > 0) parts.push(`減傷 ${r.shield}`);
  if (lockName) parts.push(`封住「${lockName}」`);
  return parts.join('・');
}

export function applyTurn(state: GameState, action: TurnAction): GameState {
  if (state.winner !== null) return state;
  const a = state.current;
  const d = other(a);
  const attacker = state.players[a];
  const defender = state.players[d];
  const r = action.success ? action.resolution : undefined;
  const lockId = r?.lockOppMove ? action.lockTargetId ?? null : null;
  const lockName = lockId ? MOVES[lockId]?.nameZh ?? lockId : null;
  const entry: LogEntry = { turn: state.turn, player: a, text: describe(action, attacker, lockName) };

  const nextAttacker: PlayerState = {
    ...attacker,
    lastMoveId: action.moveId,
    hp: r ? Math.min(attacker.maxHp, Math.max(0, attacker.hp - r.selfDamage + r.heal)) : attacker.hp,
    shield: attacker.shield + (r?.shield ?? 0),
    pendingDiceDelta: attacker.pendingDiceDelta + (r?.selfDiceDelta ?? 0),
  };
  const nextDefender: PlayerState = {
    ...defender,
    hp: Math.max(0, defender.hp - (r?.damage ?? 0)),
    pendingDiceDelta: defender.pendingDiceDelta + (r?.oppDiceDelta ?? 0),
    pendingLockId: lockId ?? defender.pendingLockId,
  };

  const updated = { ...withPlayers(state, a, nextAttacker, nextDefender), log: [...state.log, entry] };
  const winner: PlayerIndex | null = nextDefender.hp <= 0 ? a : nextAttacker.hp <= 0 ? d : null;
  if (winner !== null) return { ...updated, winner };
  if (r?.repeat) return { ...updated, repeatMoveId: action.moveId };
  return endTurn(updated);
}
