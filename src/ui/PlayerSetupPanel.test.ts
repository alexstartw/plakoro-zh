import { describe, expect, it } from 'vitest';
import { isPlayerReady, newPlayerSetup, evolveStageCount, withEvolveStages } from './PlayerSetupPanel';

const EVO = 'es01-01-04';
const base = ['st01-01-01', 'st01-01-02', 'st01-01-03'];
const ivysaur = ['es01-02-01', 'es01-02-02', 'es01-02-03', 'es01-02-04'];
const venusaur = ['es01-03-01', 'es01-03-02', 'es01-03-03', 'es01-03-04'];

describe('evolution plan', () => {
  it('defaults to stage 1 with its 4 cards auto-picked', () => {
    const p = newPlayerSetup('bulbasaur');
    expect(evolveStageCount(p)).toBe(1);
    expect(p.evoMoveIds).toEqual({ ivysaur });
  });

  it('has no stages for pokemon that do not evolve', () => {
    expect(evolveStageCount(newPlayerSetup('pikachu'))).toBe(0);
  });

  it('can play up to stage 1 only — no stage 2 cards needed', () => {
    const p = { ...newPlayerSetup('bulbasaur'), moveIds: [EVO, ...base] };
    expect(isPlayerReady(p)).toBe(true);
  });

  it('requires stage 2 cards when going to stage 2', () => {
    const p = withEvolveStages({ ...newPlayerSetup('bulbasaur'), moveIds: [EVO, ...base] }, 2);
    expect(evolveStageCount(p)).toBe(2);
    expect(isPlayerReady(p)).toBe(false);
    expect(isPlayerReady({ ...p, evoMoveIds: { ivysaur, venusaur } })).toBe(true);
  });

  it('can turn evolution off or drop stage 2', () => {
    const two = withEvolveStages({ ...newPlayerSetup('bulbasaur'), evoMoveIds: { ivysaur, venusaur } }, 2);
    expect(withEvolveStages(two, 0).evoMoveIds).toEqual({});
    expect(withEvolveStages(two, 1).evoMoveIds).toEqual({ ivysaur });
  });
});
