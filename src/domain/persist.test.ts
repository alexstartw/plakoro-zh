import { describe, expect, it } from 'vitest';
import { defaultDiceFor } from '../data/pokemon';
import { createGame, type PlayerSetup } from './game';
import { isValidGameState, isValidHistory, isValidOverrides, isValidPrefs, isValidSetup } from './persist';

const pika: PlayerSetup = { pokemonId: 'pikachu', moveIds: ['st04-01-01', 'st04-01-02', 'st04-01-03', 'st04-01-04'], dice: defaultDiceFor('pikachu') };
const eevee: PlayerSetup = { pokemonId: 'eevee', moveIds: ['st05-01-01', 'st05-01-02', 'st05-01-03', 'st05-01-04'], dice: defaultDiceFor('eevee') };
const roundTrip = <T,>(v: T): unknown => JSON.parse(JSON.stringify(v));

describe('persist validation', () => {
  it('accepts a fresh game and setup', () => {
    const g = createGame('simple', [pika, eevee], 0);
    expect(isValidGameState(roundTrip(g))).toBe(true);
    expect(isValidHistory(roundTrip([g, g]))).toBe(true);
    expect(isValidSetup(roundTrip({ mode: 'sim', players: [pika, eevee], first: 'random' }))).toBe(true);
  });

  it('rejects games with broken fields', () => {
    const g = roundTrip(createGame('simple', [pika, eevee], 0)) as Record<string, unknown>;
    expect(isValidGameState({ ...g, current: 2 })).toBe(false);
    expect(isValidGameState({ ...g, turn: 0 })).toBe(false);
    const players = g.players as Record<string, unknown>[];
    expect(isValidGameState({ ...g, players: [{ ...players[0], lastMoveId: 'NOPE' }, players[1]] })).toBe(false);
    expect(isValidGameState({ ...g, players: [{ ...players[0], hp: 999 }, players[1]] })).toBe(false);
    expect(isValidGameState({ ...g, players: [{ ...players[0], moveIds: ['st04-01-01'] }, players[1]] })).toBe(false);
  });

  it('rejects setups with bad first player or duplicate moves', () => {
    expect(isValidSetup({ mode: 'simple', players: [pika, eevee], first: 3 })).toBe(false);
    const dup = { ...pika, moveIds: ['st04-01-01', 'st04-01-01'] };
    expect(isValidSetup({ mode: 'simple', players: [dup, eevee], first: 0 })).toBe(false);
  });

  it('rejects bad dice energy', () => {
    const die = [['雷'], ['空'], ['XX'], ['雷'], ['雷', '雷'], ['雷', '雷']];
    expect(isValidSetup({ mode: 'sim', players: [{ ...pika, dice: [die] }, eevee], first: 0 })).toBe(false);
  });

  it('validates overrides and prefs', () => {
    expect(isValidOverrides({ 'st04-01-07': [['up', 'left']] })).toBe(true);
    expect(isValidOverrides({ 'st04-01-07': [[5]] })).toBe(false);
    expect(isValidOverrides({ NOPE: [] })).toBe(false);
    expect(isValidPrefs({ facing: true })).toBe(true);
    expect(isValidPrefs({ facing: 'yes' })).toBe(false);
  });
});
