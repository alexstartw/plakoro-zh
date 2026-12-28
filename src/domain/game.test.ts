import { describe, expect, it } from 'vitest';
import { defaultDiceFor } from '../data/pokemon';
import {
  applyTurn, availableMoves, createGame, currentDiceCount, endTurn, opponentLastMoveDamage,
  type GameState, type PlayerSetup, type TurnAction,
} from './game';
import { resolveMove } from './resolve';
import { MOVES } from '../data/moves';

const pika: PlayerSetup = { pokemonId: 'ST04', moveIds: ['STW04-001', 'STW04-003', 'STW04-004', 'STW04-006'], dice: defaultDiceFor('ST04') };
const bulba: PlayerSetup = { pokemonId: 'ST01', moveIds: ['STW01-001', 'STW01-003', 'STW01-004', 'STW01-005'], dice: defaultDiceFor('ST01') };

function play(state: GameState, moveId: string, face: TurnAction['face'], extra: Partial<TurnAction> = {}): GameState {
  const attacker = state.players[state.current];
  const defender = state.players[1 - state.current];
  const resolution = face === null ? undefined : resolveMove({
    move: MOVES[moveId],
    face,
    attackerHp: attacker.hp,
    defenderWeakness: '草',
    defenderShield: defender.shield,
    opponentLastMoveDamage: opponentLastMoveDamage(state),
    params: {},
  });
  return applyTurn(state, { moveId, success: face !== null, face, resolution, ...extra });
}

describe('createGame', () => {
  it('starts both players at 120 HP with first player to act', () => {
    const g = createGame('simple', [pika, bulba], 1);
    expect(g.players.map((p) => p.hp)).toEqual([120, 120]);
    expect(g.current).toBe(1);
    expect(g.turn).toBe(1);
  });
  it('gives the first player only 2 dice on turn 1', () => {
    const g = createGame('simple', [pika, bulba], 0);
    expect(currentDiceCount(g)).toBe(2);
    expect(currentDiceCount(endTurn(g))).toBe(3);
  });
});

describe('applyTurn', () => {
  it('deals damage and passes the turn on success', () => {
    const g = play(createGame('simple', [pika, bulba], 0), 'STW04-001', 'down');
    expect(g.players[1].hp).toBe(110);
    expect(g.current).toBe(1);
    expect(g.log.at(-1)?.text).toMatch(/啃咬/);
  });

  it('passes the turn without damage on failure', () => {
    const g = play(createGame('simple', [pika, bulba], 0), 'STW04-001', null);
    expect(g.players[1].hp).toBe(120);
    expect(g.current).toBe(1);
    expect(g.log.at(-1)?.text).toMatch(/失敗/);
  });

  it('forbids repeating last turn\'s move', () => {
    let g = play(createGame('simple', [pika, bulba], 0), 'STW04-001', null);
    g = play(g, 'STW01-001', null);
    const moves = availableMoves(g);
    expect(moves.find((m) => m.id === 'STW04-001')?.disabledReason).toBe('上回合用過');
    expect(moves.filter((m) => m.disabledReason === null)).toHaveLength(3);
  });

  it('applies self damage and can make the attacker lose', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, g.players[1]] };
    g = play(g, 'STW04-006', 'down'); // ボルテッカー: 40 to opponent, 30 to self
    expect(g.players[0].hp).toBe(0);
    expect(g.winner).toBe(1);
  });

  it('declares the attacker winner when defender hits 0 first', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, { ...g.players[1], hp: 30 }] };
    g = play(g, 'STW04-006', 'down');
    expect(g.winner).toBe(0);
  });

  it('shield protects only during the opponent\'s next turn', () => {
    const shieldUser: PlayerSetup = { pokemonId: 'ST03', moveIds: ['STW03-002', 'STW03-001', 'STW03-003', 'STW03-004'], dice: defaultDiceFor('ST03') };
    let g = createGame('simple', [shieldUser, pika], 0);
    g = play(g, 'STW03-002', 'up'); // からにこもる shield 20
    expect(g.players[0].shield).toBe(20);
    g = play(g, 'STW04-004', 'down'); // 30 - 20 = 10
    expect(g.players[0].hp).toBe(110);
    expect(g.players[0].shield).toBe(0); // cleared at start of own turn
  });

  it('applies dice modifiers on the right player\'s next turn', () => {
    let g = createGame('simple', [bulba, pika], 1);
    g = play(g, 'STW04-001', null); // pika turn 1 (2 dice)
    g = play(g, 'STW01-003', 'up'); // やどりぎ: pika -1 next, bulba +1 next
    expect(currentDiceCount(g)).toBe(2); // pika
    g = play(g, 'STW04-003', null);
    expect(currentDiceCount(g)).toBe(4); // bulba
    g = play(g, 'STW01-001', null);
    expect(currentDiceCount(g)).toBe(3); // pika back to normal
  });

  it('locks the chosen opponent move for one turn', () => {
    let g = createGame('simple', [bulba, pika], 0);
    g = play(g, 'STW01-004', 'up', { lockTargetId: 'STW04-004' });
    expect(availableMoves(g).find((m) => m.id === 'STW04-004')?.disabledReason).toBe('被對手封住');
    g = play(g, 'STW04-001', null);
    g = play(g, 'STW01-001', null);
    expect(availableMoves(g).find((m) => m.id === 'STW04-004')?.disabledReason).toBeNull();
  });

  it('keeps the turn for a repeat move and only allows that move', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = play(g, 'STW04-003', 'up'); // エレキラッシュ 上 → repeat
    expect(g.current).toBe(0);
    expect(g.repeatMoveId).toBe('STW04-003');
    expect(availableMoves(g).filter((m) => m.disabledReason === null).map((m) => m.id)).toEqual(['STW04-003']);
    g = endTurn(g);
    expect(g.current).toBe(1);
    expect(g.repeatMoveId).toBeNull();
  });

  it('gives the attacker the win when both reach 0 (recoil KO)', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, { ...g.players[1], hp: 40 }] };
    g = play(g, 'STW04-006', 'down');
    expect(g.players.map((p) => p.hp)).toEqual([0, 0]);
    expect(g.winner).toBe(0);
  });

  it('heals without exceeding max HP', () => {
    const giga: PlayerSetup = { ...bulba, moveIds: ['STW01-006', 'STW01-001', 'STW01-002', 'STW01-003'] };
    let g = createGame('simple', [giga, pika], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 100 }, g.players[1]] };
    g = play(g, 'STW01-006', 'up');
    expect(g.players[0].hp).toBe(120);
  });

  it('ignores actions after the game is over', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, winner: 0 };
    expect(play(g, 'STW04-001', 'up')).toBe(g);
  });

  it('reports opponent last move damage for reflect', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = play(g, 'STW04-006', null);
    expect(opponentLastMoveDamage(g)).toBe(40);
  });
});
