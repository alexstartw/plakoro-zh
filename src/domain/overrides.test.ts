import { describe, expect, it } from 'vitest';
import { MOVES } from '../data/moves';
import { applyOverrides, isOverridden, resetOverride, toggleFace } from './overrides';

const ironTail = MOVES['st04-01-07'];

describe('face overrides', () => {
  it('returns the original move without overrides', () => {
    expect(applyOverrides(ironTail, {})).toBe(ironTail);
  });

  it('toggles a face off and on without mutating the source', () => {
    const removed = toggleFace({}, ironTail, 0, 'front');
    expect(applyOverrides(ironTail, removed).koro[0].faces).toEqual(['up', 'back']);
    const added = toggleFace(removed, ironTail, 0, 'left');
    expect(applyOverrides(ironTail, added).koro[0].faces).toEqual(['up', 'back', 'left']);
    expect(ironTail.koro[0].faces).toEqual(['up', 'front', 'back']);
  });

  it('resets an override', () => {
    const o = toggleFace({}, ironTail, 0, 'front');
    expect(isOverridden(o, ironTail.id)).toBe(true);
    expect(isOverridden(resetOverride(o, ironTail.id), ironTail.id)).toBe(false);
  });
});
