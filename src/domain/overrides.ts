import type { Face, Move } from './types';

/** moveId → 每一列角色骰效果的觸發朝向 */
export type FaceOverrides = Readonly<Record<string, readonly (readonly Face[])[]>>;

export function applyOverrides(move: Move, overrides: FaceOverrides): Move {
  const faces = overrides[move.id];
  if (!faces) return move;
  return {
    ...move,
    koro: move.koro.map((k, i) => (faces[i] ? { ...k, faces: faces[i] } : k)),
  };
}

export function toggleFace(
  overrides: FaceOverrides,
  move: Move,
  row: number,
  face: Face,
): FaceOverrides {
  const current = applyOverrides(move, overrides).koro.map((k) => k.faces);
  const rowFaces = current[row] ?? [];
  const nextRow = rowFaces.includes(face) ? rowFaces.filter((f) => f !== face) : [...rowFaces, face];
  const next = current.map((f, i) => (i === row ? nextRow : f));
  return { ...overrides, [move.id]: next };
}

export function resetOverride(overrides: FaceOverrides, moveId: string): FaceOverrides {
  return Object.fromEntries(Object.entries(overrides).filter(([id]) => id !== moveId));
}

export function isOverridden(overrides: FaceOverrides, moveId: string): boolean {
  return moveId in overrides;
}
