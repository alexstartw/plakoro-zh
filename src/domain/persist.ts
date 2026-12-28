import { MOVES } from '../data/moves';
import { evolutionFamily, POKEMON } from '../data/pokemon';
import { validateDie } from './dice';
import { FACES } from './labels';
import type { FaceOverrides } from './overrides';

/** 驗證從 localStorage 讀回的資料，避免損毀資料讓 App 當掉 */

export const MOVES_PER_BATTLE = 4;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isPlayerIndex = (v: unknown) => v === 0 || v === 1;
const isMoveIdOrNull = (v: unknown) => v === null || (typeof v === 'string' && v in MOVES);

export function isValidPlayerSetup(p: unknown, requireFullMoves = false): boolean {
  if (!isObj(p)) return false;
  const { pokemonId, moveIds, dice } = p;
  if (typeof pokemonId !== 'string' || !(pokemonId in POKEMON)) return false;
  if (!Array.isArray(moveIds) || new Set(moveIds).size !== moveIds.length) return false;
  if (moveIds.length > MOVES_PER_BATTLE || (requireFullMoves && moveIds.length !== MOVES_PER_BATTLE)) return false;
  if (!moveIds.every((id) => typeof id === 'string' && MOVES[id]?.pokemonId === pokemonId)) return false;
  const diceOk = Array.isArray(dice) && dice.length > 0
    && dice.every((d) => Array.isArray(d) && d.every(Array.isArray) && validateDie(d).length === 0);
  return diceOk && isValidEvoMoves(p.evoMoveIds, pokemonId);
}

/** 進化型態的招式卡：key 是寶可夢 ID，值是那隻寶可夢的招式 */
function isValidEvoMoves(v: unknown, pokemonId: string): boolean {
  if (v === undefined) return true;
  if (!isObj(v)) return false;
  const family = new Set(evolutionFamily(pokemonId));
  return Object.entries(v).every(([pid, ids]) =>
    family.has(pid) && Array.isArray(ids) && ids.length <= MOVES_PER_BATTLE && new Set(ids).size === ids.length
    && ids.every((id) => typeof id === 'string' && MOVES[id]?.pokemonId === pid));
}

export function isValidSetup(v: unknown): boolean {
  if (!isObj(v)) return false;
  return (v.mode === 'simple' || v.mode === 'sim')
    && (v.first === 'random' || isPlayerIndex(v.first))
    && Array.isArray(v.players) && v.players.length === 2
    && v.players.every((p) => isValidPlayerSetup(p));
}

function isValidPlayerState(p: unknown): boolean {
  if (!isValidPlayerSetup(p, true) || !isObj(p)) return false;
  return isInt(p.maxHp) && p.maxHp > 0
    && isInt(p.baseDice) && p.baseDice >= 0
    && isInt(p.hp) && p.hp >= 0 && p.hp <= p.maxHp
    && isInt(p.shield) && p.shield >= 0
    && isInt(p.pendingDiceDelta) && isInt(p.turnDiceDelta)
    && isMoveIdOrNull(p.lastMoveId) && isMoveIdOrNull(p.pendingLockId) && isMoveIdOrNull(p.turnLockId);
}

export function isValidGameState(v: unknown): boolean {
  if (!isObj(v)) return false;
  return (v.mode === 'simple' || v.mode === 'sim')
    && isPlayerIndex(v.current)
    && isInt(v.turn) && v.turn >= 1
    && (v.winner === null || isPlayerIndex(v.winner))
    && isMoveIdOrNull(v.repeatMoveId)
    && Array.isArray(v.log)
    && Array.isArray(v.players) && v.players.length === 2 && v.players.every(isValidPlayerState);
}

export function isValidHistory(v: unknown): boolean {
  return Array.isArray(v) && v.every(isValidGameState);
}

export function isValidOverrides(v: unknown): v is FaceOverrides {
  if (!isObj(v)) return false;
  return Object.entries(v).every(([id, rows]) =>
    id in MOVES && Array.isArray(rows)
    && rows.every((r) => Array.isArray(r) && r.every((f) => (FACES as readonly unknown[]).includes(f))));
}

export function isValidPrefs(v: unknown): boolean {
  return isObj(v) && typeof v.facing === 'boolean';
}
