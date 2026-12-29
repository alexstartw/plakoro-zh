import { describe, expect, it } from 'vitest';
import { defaultDiceFor } from '../data/pokemon';
import {
  applyTurn, availableMoves, createGame, currentDiceCount, endTurn, canEvolveFurther, evolvePlayer, opponentLastMoveDamage,
  type GameState, type PlayerSetup, type TurnAction,
} from './game';
import { resolveMove } from './resolve';
import { MOVES } from '../data/moves';
import type { Face } from './types';

const pika: PlayerSetup = { pokemonId: 'pikachu', moveIds: ['st04-01-01', 'st04-01-03', 'st04-01-04', 'st04-01-06'], dice: defaultDiceFor('pikachu') };
const bulba: PlayerSetup = { pokemonId: 'bulbasaur', moveIds: ['st01-01-01', 'st01-01-03', 'st01-01-04', 'st01-01-05'], dice: defaultDiceFor('bulbasaur') };

function play(state: GameState, moveId: string, face: Face | null, extra: Partial<TurnAction> = {}): GameState {
  const attacker = state.players[state.current];
  const defender = state.players[1 - state.current];
  const resolution = face === null ? undefined : resolveMove({
    move: MOVES[moveId],
    faces: face ? [face] : [],
    attackerHp: attacker.hp,
    defenderType: '草',
    defenderWeakness: '草',
    defenderShield: defender.shield,
    opponentLastMoveDamage: opponentLastMoveDamage(state),
    params: {},
  });
  return applyTurn(state, { moveId, success: face !== null, faces: face ? [face] : [], resolution, ...extra });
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
    const g = play(createGame('simple', [pika, bulba], 0), 'st04-01-01', 'down');
    expect(g.players[1].hp).toBe(110);
    expect(g.current).toBe(1);
    expect(g.log.at(-1)?.text).toMatch(/「咬」/);
  });

  it('passes the turn without damage on failure', () => {
    const g = play(createGame('simple', [pika, bulba], 0), 'st04-01-01', null);
    expect(g.players[1].hp).toBe(120);
    expect(g.current).toBe(1);
    expect(g.log.at(-1)?.text).toMatch(/失敗/);
  });

  it('forbids repeating last turn\'s move', () => {
    let g = play(createGame('simple', [pika, bulba], 0), 'st04-01-01', null);
    g = play(g, 'st01-01-01', null);
    const moves = availableMoves(g);
    expect(moves.find((m) => m.id === 'st04-01-01')?.disabledReason).toBe('上回合用過');
    expect(moves.filter((m) => m.disabledReason === null)).toHaveLength(3);
  });

  it('applies self damage and can make the attacker lose', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, g.players[1]] };
    g = play(g, 'st04-01-06', 'down'); // ボルテッカー: 40 to opponent, 30 to self
    expect(g.players[0].hp).toBe(0);
    expect(g.winner).toBe(1);
  });

  it('declares the attacker winner when defender hits 0 first', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, { ...g.players[1], hp: 30 }] };
    g = play(g, 'st04-01-06', 'down');
    expect(g.winner).toBe(0);
  });

  it('shield protects only during the opponent\'s next turn', () => {
    const shieldUser: PlayerSetup = { pokemonId: 'squirtle', moveIds: ['st03-01-02', 'st03-01-01', 'st03-01-03', 'st03-01-04'], dice: defaultDiceFor('squirtle') };
    let g = createGame('simple', [shieldUser, pika], 0);
    g = play(g, 'st03-01-02', 'up'); // からにこもる shield 20
    expect(g.players[0].shield).toBe(20);
    g = play(g, 'st04-01-04', 'down'); // 30 - 20 = 10
    expect(g.players[0].hp).toBe(110);
    expect(g.players[0].shield).toBe(0); // cleared at start of own turn
  });

  it('applies dice modifiers on the right player\'s next turn', () => {
    let g = createGame('simple', [bulba, pika], 1);
    g = play(g, 'st04-01-01', null); // pika turn 1 (2 dice)
    g = play(g, 'st01-01-03', 'up'); // やどりぎ: pika -1 next, bulba +1 next
    expect(currentDiceCount(g)).toBe(2); // pika
    g = play(g, 'st04-01-03', null);
    expect(currentDiceCount(g)).toBe(4); // bulba
    g = play(g, 'st01-01-01', null);
    expect(currentDiceCount(g)).toBe(3); // pika back to normal
  });

  it('locks the chosen opponent move for one turn', () => {
    let g = createGame('simple', [bulba, pika], 0);
    g = play(g, 'st01-01-04', 'up', { lockTargetId: 'st04-01-04' });
    expect(availableMoves(g).find((m) => m.id === 'st04-01-04')?.disabledReason).toBe('被對手封住');
    g = play(g, 'st04-01-01', null);
    g = play(g, 'st01-01-01', null);
    expect(availableMoves(g).find((m) => m.id === 'st04-01-04')?.disabledReason).toBeNull();
  });

  it('keeps the turn for a repeat move and only allows that move', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = play(g, 'st04-01-03', 'up'); // エレキラッシュ 上 → repeat
    expect(g.current).toBe(0);
    expect(g.repeatMoveId).toBe('st04-01-03');
    expect(availableMoves(g).filter((m) => m.disabledReason === null).map((m) => m.id)).toEqual(['st04-01-03']);
    g = endTurn(g);
    expect(g.current).toBe(1);
    expect(g.repeatMoveId).toBeNull();
  });

  it('gives the attacker the win when both reach 0 (recoil KO)', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 20 }, { ...g.players[1], hp: 40 }] };
    g = play(g, 'st04-01-06', 'down');
    expect(g.players.map((p) => p.hp)).toEqual([0, 0]);
    expect(g.winner).toBe(0);
  });

  it('heals without exceeding max HP', () => {
    const giga: PlayerSetup = { ...bulba, moveIds: ['st01-01-06', 'st01-01-01', 'st01-01-02', 'st01-01-03'] };
    let g = createGame('simple', [giga, pika], 0);
    g = { ...g, players: [{ ...g.players[0], hp: 100 }, g.players[1]] };
    g = play(g, 'st01-01-06', 'up');
    expect(g.players[0].hp).toBe(120);
  });

  it('ignores actions after the game is over', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = { ...g, winner: 0 };
    expect(play(g, 'st04-01-01', 'up')).toBe(g);
  });

  it('reports opponent last move damage for reflect', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = play(g, 'st04-01-06', null);
    expect(opponentLastMoveDamage(g)).toBe(40);
  });

  it('evolves on success: new form, HP +30, its own moves, more dice', () => {
    const evo: PlayerSetup = {
      pokemonId: 'bulbasaur',
      moveIds: ['es01-01-04', 'st01-01-01', 'st01-01-02', 'st01-01-03'],
      dice: defaultDiceFor('bulbasaur'),
      evoMoveIds: { ivysaur: ['es01-02-01', 'es01-02-02', 'es01-02-03', 'es01-02-04'] },
    };
    let g = createGame('simple', [evo, pika], 1);
    g = play(g, 'st04-01-01', 'down'); // pika 10 dmg → 110
    g = applyTurn(g, { moveId: 'es01-01-04', success: true, faces: ['down'], evolved: true, resolution: resolveMove({
      move: MOVES['es01-01-04'], faces: ['down'], attackerHp: 110, defenderType: '雷', defenderWeakness: '闘',
      defenderShield: 0, opponentLastMoveDamage: 0, params: {},
    }) });
    const p = g.players[0];
    expect(p.pokemonId).toBe('ivysaur');
    expect([p.hp, p.maxHp, p.baseDice]).toEqual([140, 150, 4]);
    expect(p.moveIds).toEqual(evo.evoMoveIds!.ivysaur);
    expect(p.lastMoveId).toBeNull();
    expect(g.current).toBe(1); // 倒立：沒有額外回合
    expect(g.log.at(-1)?.text).toMatch(/進化成妙蛙草/);
  });

  it('gives an extra turn on 站立 even if evolution fails', () => {
    const evo: PlayerSetup = { pokemonId: 'bulbasaur', moveIds: ['es01-01-04', 'st01-01-01', 'st01-01-02', 'st01-01-03'], dice: defaultDiceFor('bulbasaur') };
    let g = createGame('simple', [evo, pika], 0);
    g = { ...g, players: [{ ...g.players[0], shield: 20 }, g.players[1]] };
    g = applyTurn(g, { moveId: 'es01-01-04', success: true, faces: ['up'], evolved: false, resolution: resolveMove({
      move: MOVES['es01-01-04'], faces: ['up'], attackerHp: 120, defenderType: '雷', defenderWeakness: '闘',
      defenderShield: 0, opponentLastMoveDamage: 0, params: {},
    }) });
    expect(g.current).toBe(0);
    expect(g.turn).toBe(2);
    expect(g.players[0].pokemonId).toBe('bulbasaur');
    expect(availableMoves(g).find((m) => m.id === 'es01-01-04')?.disabledReason).toBe('上回合用過');
    expect(currentDiceCount(g)).toBe(3);
  });

  it('applies manual HP adjustments', () => {
    let g = createGame('simple', [pika, bulba], 0);
    g = applyTurn(g, { moveId: 'st04-01-01', success: false, faces: [], adjust: { selfHp: -10, oppHp: -20 } });
    expect(g.players.map((p) => p.hp)).toEqual([110, 100]);
  });

  it('treats an orientation failure as no effect', () => {
    let g = createGame('simple', [pika, bulba], 0);
    const failed = { ...resolveMove({ move: MOVES['st04-01-06'], faces: [], attackerHp: 120, defenderType: '草', defenderWeakness: '草', defenderShield: 0, opponentLastMoveDamage: 0, params: {} }), failed: true };
    g = applyTurn(g, { moveId: 'st04-01-06', success: true, faces: ['down'], resolution: failed });
    expect(g.players.map((p) => p.hp)).toEqual([120, 120]);
  });

  it('falls back to default stage moves when stored picks are incomplete', () => {
    const p = evolvePlayer({ ...createGame('simple', [{ pokemonId: 'bulbasaur', moveIds: ['es01-01-04', 'st01-01-01', 'st01-01-02', 'st01-01-03'], dice: defaultDiceFor('bulbasaur'), evoMoveIds: { ivysaur: [] } }, pika], 0).players[0] });
    expect(p.moveIds).toHaveLength(4);
  });

  it('does not evolve past the planned stage', () => {
    const p = createGame('simple', [{ pokemonId: 'bulbasaur', moveIds: ['es01-01-04', 'st01-01-01', 'st01-01-02', 'st01-01-03'], dice: defaultDiceFor('bulbasaur'), evoMoveIds: {} }, pika], 0).players[0];
    expect(canEvolveFurther(p)).toBe(false);
    expect(evolvePlayer(p).pokemonId).toBe('bulbasaur');
  });
});
