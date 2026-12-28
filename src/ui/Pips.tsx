import { FaceFigure } from './FaceFigure';
import { ENERGY_COLOR, ENERGY_ZH, FACE_ZH } from '../domain/labels';
import type { CostSymbol, DieFace, Face } from '../domain/types';

const DARK_TEXT = new Set<CostSymbol>(['雷', '無', '空', '鋼']);

export function EnergyPip({ energy, size = 'md' }: { energy: CostSymbol; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={`pip pip-${size}`}
      style={{ background: ENERGY_COLOR[energy], color: DARK_TEXT.has(energy) ? '#2b2a33' : '#fff' }}
      title={ENERGY_ZH[energy]}
      aria-label={ENERGY_ZH[energy]}
    >
      {ENERGY_ZH[energy].slice(0, 1)}
    </span>
  );
}

export function CostRow({ cost, size }: { cost: readonly CostSymbol[]; size?: 'sm' | 'md' | 'lg' }) {
  if (cost.length === 0) return <span className="muted">不需能量</span>;
  return (
    <span className="cost-row">
      {cost.map((c, i) => <EnergyPip key={i} energy={c} size={size} />)}
    </span>
  );
}

export function DieFaceView({ face, highlight = false }: { face: DieFace; highlight?: boolean }) {
  return (
    <span className={`die-face ${face.length === 2 ? 'double' : ''} ${highlight ? 'hl' : ''}`}>
      {face.map((e, i) => <EnergyPip key={i} energy={e} size="sm" />)}
    </span>
  );
}

export function FaceChips({ faces, active }: { faces: readonly Face[]; active?: Face | null }) {
  return (
    <span className="face-chips">
      {faces.map((f) => (
        <span key={f} className={`face-chip ${active === f ? 'on' : ''}`} title={FACE_ZH[f]}>
          <FaceGlyph face={f} />
          {FACE_ZH[f]}
        </span>
      ))}
    </span>
  );
}

/** 角色骰朝向示意圖 */
export function FaceGlyph({ face, size = 20 }: { face: Face; size?: number }) {
  return <FaceFigure face={face} size={size} />;
}

