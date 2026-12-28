import { describe, expect, it } from 'vitest';
import { defaultDiceFor } from '../data/pokemon';
import { isPlayerReady, newPlayerSetup, requiredStages } from './PlayerSetupPanel';

const EVO = 'es01-01-04';
const base = ['st01-01-01', 'st01-01-02', 'st01-01-03'];
const ivysaur = ['es01-02-01', 'es01-02-02', 'es01-02-03', 'es01-02-04']; // 含進化機會
const venusaur = ['es01-03-01', 'es01-03-02', 'es01-03-03', 'es01-03-04'];

describe('evolution stage requirements', () => {
  it('needs no stages without the evolution card', () => {
    const p = { pokemonId: 'bulbasaur', moveIds: [...base, 'st01-01-04'], dice: defaultDiceFor('bulbasaur') };
    expect(requiredStages(p)).toEqual([]);
    expect(isPlayerReady(p)).toBe(true);
  });

  it('auto-fills the 4-card first stage', () => {
    expect(newPlayerSetup('bulbasaur').evoMoveIds).toEqual({ ivysaur });
  });

  it('chains to the second stage when the first stage keeps its evolution card', () => {
    const p = { ...newPlayerSetup('bulbasaur'), moveIds: [EVO, ...base] };
    expect(requiredStages(p)).toEqual(['ivysaur', 'venusaur']);
    expect(isPlayerReady(p)).toBe(false);
    expect(isPlayerReady({ ...p, evoMoveIds: { ivysaur, venusaur } })).toBe(true);
  });

  it('stops the chain when the first stage drops its evolution card', () => {
    const p = { ...newPlayerSetup('bulbasaur'), moveIds: [EVO, ...base], evoMoveIds: { ivysaur: ivysaur.slice(0, 3) } };
    expect(requiredStages(p)).toEqual(['ivysaur']);
    expect(isPlayerReady(p)).toBe(false);
  });
});
