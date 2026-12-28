import { useState, type CSSProperties } from 'react';
import { FACE_ZH, FACES, typeColor, typeName } from '../domain/labels';
import type { Face, Move } from '../domain/types';
import { CostRow, FaceChips, FaceGlyph } from './Pips';

interface Props {
  move: Move;
  /** 觸發中的角色骰效果索引 */
  triggered?: readonly number[];
  activeFace?: Face | null;
  overridden?: boolean;
  onToggleFace?: (row: number, face: Face) => void;
  onResetFaces?: () => void;
}

export function TypeBadge({ type }: { type: Move['type'] }) {
  return (
    <span className="type-badge" style={{ background: typeColor(type) }}>
      {typeName(type)}
    </span>
  );
}

export function MoveCard({ move, triggered = [], activeFace, overridden, onToggleFace, onResetFaces }: Props) {
  const [showJa, setShowJa] = useState(false);
  const [editing, setEditing] = useState(false);

  return (
    <article className="move-card" style={{ '--type': typeColor(move.type) } as CSSProperties}>
      <header className="move-card-head">
        <div>
          <h3 className="move-name">{move.nameZh}</h3>
          <div className="move-name-ja">
            {move.nameJa}
            {move.original && <em className="tag" title="PLAKORO 原創招式，中文名為資料站翻譯">原創</em>}
          </div>
        </div>
        <div className="move-dmg">
          <span className="num">{move.damage ?? '—'}</span>
          <TypeBadge type={move.type} />
        </div>
      </header>

      <div className="move-cost">
        <span className="label">需要能量</span>
        <CostRow cost={move.cost} size="lg" />
      </div>

      {move.effectZh && (
        <p className="move-effect">
          {showJa ? move.effectJa : move.effectZh}
        </p>
      )}

      <div className="koro-list">
        <div className="koro-title">
          <span>角色骰朝向效果{overridden && <em className="tag">已自訂</em>}</span>
          {onToggleFace && (
            <button className="link" onClick={() => setEditing((v) => !v)}>
              {editing ? '完成' : '修正朝向'}
            </button>
          )}
        </div>
        {move.koro.map((k, i) => (
          <div key={i} className={`koro-row ${triggered.includes(i) ? 'triggered' : ''}`}>
            {editing && onToggleFace ? (
              <div className="face-editor">
                {FACES.map((f) => (
                  <button
                    key={f}
                    className={`face-toggle ${k.faces.includes(f) ? 'on' : ''}`}
                    onClick={() => onToggleFace(i, f)}
                  >
                    <FaceGlyph face={f} />
                    {FACE_ZH[f]}
                  </button>
                ))}
              </div>
            ) : (
              <FaceChips faces={k.faces} active={activeFace} />
            )}
            <p className="koro-text">{showJa ? k.textJa : k.textZh}</p>
          </div>
        ))}
        {editing && overridden && onResetFaces && (
          <button className="link" onClick={onResetFaces}>恢復原始資料</button>
        )}
      </div>

      {move.note && <p className="move-note">⚠ {move.note}</p>}

      <footer className="move-card-foot">
        <span className="muted">{move.groups[0] ?? move.id}{move.groups.length > 1 ? ` 等 ${move.groups.length} 處` : ''}</span>
        <button className="link" onClick={() => setShowJa((v) => !v)}>
          {showJa ? '顯示中文' : '對照日文'}
        </button>
      </footer>
    </article>
  );
}
