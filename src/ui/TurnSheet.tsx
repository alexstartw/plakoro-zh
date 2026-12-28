import { useMemo, useState } from 'react';
import { manualTexts, MOVES } from '../data/moves';
import { POKEMON } from '../data/pokemon';
import {
  countEnergies, MAX_ENUMERATED_DICE, meetsCost, mostFrequentCount, rollDice, rollKoro, successProbability,
} from '../domain/dice';
import { BASE_DICE, canEvolveFurther, currentDiceCount, opponentLastMoveDamage, type GameState, type TurnAction } from '../domain/game';
import { ENERGY_ZH, FACE_ZH, FACES } from '../domain/labels';
import { applyOverrides, type FaceOverrides } from '../domain/overrides';
import { koroRollCount, resolveMove, type ParamNeed, type ResolveParams, type Resolution } from '../domain/resolve';
import type { DieFace, Face, Move } from '../domain/types';
import { MoveCard } from './MoveCard';
import { DieFaceView, FaceGlyph } from './Pips';

/** 進化骰擲出〔進化〕的機率：6 面中 4 面 */
export const EVOLVE_CHANCE = 2 / 3;

interface Props {
  state: GameState;
  moveId: string;
  overrides: FaceOverrides;
  onConfirm: (action: TurnAction) => void;
  onClose: () => void;
}

interface SimRoll {
  readonly dice: readonly DieFace[];
  readonly faces: readonly Face[];
  readonly oppDice: readonly DieFace[];
  readonly evolved: boolean;
}

interface Adjust { readonly selfHp: number; readonly oppHp: number }
const NO_ADJUST: Adjust = { selfHp: 0, oppHp: 0 };

const isEvolveMove = (m: Move) => m.effects.some((e) => e.kind === 'evolve');

export function TurnSheet({ state, moveId, overrides, onConfirm, onClose }: Props) {
  const attacker = state.players[state.current];
  const defender = state.players[1 - state.current];
  const defenderPokemon = POKEMON[defender.pokemonId];
  const move = applyOverrides(MOVES[moveId], overrides);
  const diceCount = currentDiceCount(state);
  const rollCount = koroRollCount(move);
  const noCost = move.cost.length === 0;
  const evolvesTo = POKEMON[attacker.pokemonId]?.evolvesTo ?? null;
  const canEvolve = isEvolveMove(move) && canEvolveFurther(attacker);
  const evolveBlocked = isEvolveMove(move) && !canEvolve;
  const isSim = state.mode === 'sim';

  const [success, setSuccess] = useState<boolean | null>(noCost && !isSim ? true : null);
  const [faces, setFaces] = useState<Face[]>([]);
  /** 簡易模式：進化骰有沒有擲出〔進化〕 */
  const [evolved, setEvolved] = useState<boolean | null>(null);
  /** 擲出〔進化〕時，玩家要不要進化 */
  const [wantEvolve, setWantEvolve] = useState(true);
  const [roll, setRoll] = useState<SimRoll | null>(null);
  const [manualParams, setManualParams] = useState<ResolveParams>({});
  const [lockTarget, setLockTarget] = useState<string | null>(null);
  const [adjust, setAdjust] = useState<Adjust>(NO_ADJUST);

  const probability = useMemo(
    () => successProbability(attacker.dice, diceCount, move.cost),
    [attacker.dice, diceCount, move.cost],
  );

  const params: ResolveParams = roll
    ? { rolledEnergy: countFor(move, roll.dice), psychoCount: mostFrequentCount(roll.oppDice) }
    : manualParams;

  const resolution: Resolution | null = success && faces.length === rollCount
    ? resolveMove({
      move,
      faces,
      attackerHp: attacker.hp,
      defenderType: defenderPokemon.type,
      defenderWeakness: defenderPokemon.weakness,
      defenderShield: defender.shield,
      opponentLastMoveDamage: opponentLastMoveDamage(state),
      params,
    })
    : null;

  const doRoll = () => {
    const dice = rollDice(attacker.dice, diceCount);
    const rolledFaces = Array.from({ length: rollCount }, () => rollKoro());
    setRoll({ dice, faces: rolledFaces, oppDice: rollDice(defender.dice, BASE_DICE), evolved: Math.random() < EVOLVE_CHANCE });
    setSuccess(meetsCost(dice, move.cost));
    setFaces(rolledFaces);
  };

  const evolveRolled = roll ? roll.evolved : evolved;
  const evolvedValue = evolveRolled === null ? null : evolveRolled && wantEvolve;
  const active = resolution !== null && !resolution.failed;
  const needsLock = active && resolution.lockOppMove;
  const canConfirm = success === false || (
    resolution !== null && resolution.needs.length === 0
    && (!needsLock || lockTarget !== null)
    && (!canEvolve || resolution.failed || evolvedValue !== null)
  );

  const manualList = active ? manualTexts(move, resolution.triggered) : [];

  const confirm = () => {
    if (success === null) return;
    onConfirm({
      moveId,
      success,
      faces: success ? faces : [],
      resolution: resolution ?? undefined,
      lockTargetId: lockTarget ?? undefined,
      evolved: canEvolve ? Boolean(evolvedValue) : undefined,
      // 只有顯示「手動處理」時才送出手動調整，避免殘留的數值被套用
      adjust: success && manualList.length > 0 ? adjust : undefined,
    });
  };

  const evolveName = canEvolve && evolvedValue && evolvesTo ? POKEMON[evolvesTo]?.nameZh : undefined;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`使用 ${move.nameZh}`}>
        <div className="sheet-top">
          <span className="dice-count">
            {noCost ? '不需要能量' : <>本回合擲 <b>{diceCount}</b> 顆能量骰</>}
            {!noCost && diceCount > BASE_DICE && <small className="reroll">（先擲 {BASE_DICE} 顆，再擲 {diceCount - BASE_DICE} 顆）</small>}
          </span>
          {isSim && !noCost && diceCount <= MAX_ENUMERATED_DICE && <span className="prob">成功率 {(probability * 100).toFixed(1)}%</span>}
          <button className="btn ghost small" onClick={onClose}>取消</button>
        </div>

        <MoveCard move={move} triggered={resolution?.triggered ?? []} activeFace={faces.length === 1 ? faces[0] : null} />

        {evolveBlocked && <p className="evo-hint">這場設定不再進化，只會套用角色骰的效果。</p>}

        {isSim ? (
          <SimStep
            roll={roll}
            success={success}
            onRoll={doRoll}
            canEvolve={canEvolve}
            wantEvolve={wantEvolve}
            onWantEvolve={setWantEvolve}
            showOpp={active && paramsUsed(move, resolution.triggered).some((p) => p.key === 'psychoCount')}
          />
        ) : (
          <ManualStep
            move={move}
            noCost={noCost}
            rollCount={rollCount}
            success={success}
            faces={faces}
            canEvolve={canEvolve}
            evolved={evolved}
            wantEvolve={wantEvolve}
            onWantEvolve={setWantEvolve}
            onSuccess={(v) => { setSuccess(v); setFaces([]); setLockTarget(null); setAdjust(NO_ADJUST); }}
            onFace={(i, f) => { setFaces((prev) => [...prev.slice(0, i), f]); setLockTarget(null); setAdjust(NO_ADJUST); }}
            onEvolved={setEvolved}
          />
        )}

        {!isSim && active && (
          <ParamInputs needs={paramsUsed(move, resolution.triggered)} params={manualParams} onChange={setManualParams} />
        )}

        {needsLock && (
          <div className="lock-pick">
            <p className="step-title">選對手 1 個招式，下一回合封住：</p>
            <div className="chip-row">
              {defender.moveIds.map((id) => (
                <button key={id} className={`chip ${lockTarget === id ? 'on' : ''}`} onClick={() => setLockTarget(id)}>
                  {MOVES[id].nameZh}
                </button>
              ))}
            </div>
          </div>
        )}

        {manualList.length > 0 && <ManualNotes texts={manualList} adjust={adjust} onAdjust={setAdjust} />}

        {resolution && <Breakdown resolution={resolution} evolveTo={evolveName} />}

        {success !== null && (
          <button className="btn primary big" disabled={!canConfirm} onClick={confirm}>
            {success ? '確認，套用結果' : '確認失敗，換對手'}
          </button>
        )}
      </div>
    </div>
  );
}

function countFor(move: Move, dice: readonly DieFace[]): number | undefined {
  const per = [...move.effects, ...move.koro.flatMap((k) => k.effects)].find((e) => e.kind === 'perRolledEnergy');
  return per && per.kind === 'perRolledEnergy' ? countEnergies(dice)[per.energy] ?? 0 : undefined;
}

/** 招式（或指定的觸發列）需要額外輸入的數值 */
function paramsUsed(move: Move, rows?: readonly number[]): ParamNeed[] {
  const koroRows = rows ? rows.map((i) => move.koro[i]) : move.koro;
  const effects = [...move.effects, ...koroRows.flatMap((k) => k.effects)];
  return effects.flatMap((e): ParamNeed[] => {
    if (e.kind === 'perRolledEnergy') return [{ key: 'rolledEnergy', energy: e.energy }];
    if (e.kind === 'psychokinesis') return [{ key: 'psychoCount' }];
    return [];
  });
}

interface ManualProps {
  move: Move;
  noCost: boolean;
  rollCount: number;
  success: boolean | null;
  faces: readonly Face[];
  canEvolve: boolean;
  evolved: boolean | null;
  wantEvolve: boolean;
  onWantEvolve: (v: boolean) => void;
  onSuccess: (v: boolean) => void;
  onFace: (index: number, f: Face) => void;
  onEvolved: (v: boolean) => void;
}

function ManualStep({ move, noCost, rollCount, success, faces, canEvolve, evolved, wantEvolve, onWantEvolve, onSuccess, onFace, onEvolved }: ManualProps) {
  const pickers = success ? Math.min(rollCount, faces.length + 1) : 0;
  return (
    <div className="step">
      {!noCost && (
        <>
          <p className="step-title">擲完實體骰子後：能量有湊齊嗎？</p>
          <div className="btn-row">
            <button className={`btn ok ${success ? 'on' : ''}`} onClick={() => onSuccess(true)}>成功</button>
            <button className={`btn ng ${success === false ? 'on' : ''}`} onClick={() => onSuccess(false)}>失敗</button>
          </div>
        </>
      )}
      {Array.from({ length: pickers }, (_, i) => (
        <div key={i} className="step">
          <p className="step-title">{rollCount > 1 ? `第 ${i + 1} 次角色骰（共 ${rollCount} 次）` : '角色骰的朝向是？'}</p>
          <div className="face-grid">
            {FACES.map((f) => {
              const hits = move.koro.filter((k) => k.faces.includes(f)).length;
              return (
                <button key={f} className={`face-btn ${faces[i] === f ? 'on' : ''} ${hits ? 'has' : ''}`} onClick={() => onFace(i, f)}>
                  <FaceGlyph face={f} size={44} />
                  <span>{FACE_ZH[f]}</span>
                  {hits > 0 && <small>有效果</small>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {success && canEvolve && faces.length === rollCount && (
        <div className="step">
          <p className="step-title">進化骰擲出〔進化〕了嗎？</p>
          <div className="btn-row">
            <button className={`btn ok ${evolved ? 'on' : ''}`} onClick={() => onEvolved(true)}>擲出〔進化〕</button>
            <button className={`btn ng ${evolved === false ? 'on' : ''}`} onClick={() => onEvolved(false)}>沒有</button>
          </div>
          {evolved && <EvolveChoice want={wantEvolve} onChange={onWantEvolve} />}
        </div>
      )}
    </div>
  );
}

interface SimProps {
  roll: SimRoll | null;
  success: boolean | null;
  onRoll: () => void;
  showOpp: boolean;
  canEvolve: boolean;
  wantEvolve: boolean;
  onWantEvolve: (v: boolean) => void;
}

/** 擲出〔進化〕後，玩家可以選擇要不要進化 */
function EvolveChoice({ want, onChange }: { want: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="evolve-choice">
      <p className="step-title">要進化嗎？</p>
      <div className="btn-row">
        <button className={`btn ok ${want ? 'on' : ''}`} onClick={() => onChange(true)}>進化！</button>
        <button className={`btn ng ${want ? '' : 'on'}`} onClick={() => onChange(false)}>先不進化</button>
      </div>
    </div>
  );
}

function SimStep({ roll, success, onRoll, showOpp, canEvolve, wantEvolve, onWantEvolve }: SimProps) {
  if (!roll) return <button className="btn roll big" onClick={onRoll}>🎲 擲骰！</button>;
  return (
    <div className="step roll-result">
      {roll.dice.length > 0 && (
        <div className="rolled">
          <span className="label">能量骰</span>
          {roll.dice.map((f, i) => <DieFaceView key={i} face={f} />)}
        </div>
      )}
      <div className="rolled">
        <span className="label">角色骰</span>
        {roll.faces.map((f, i) => (
          <span key={i} className="face-chip on big"><FaceGlyph face={f} size={36} />{FACE_ZH[f]}</span>
        ))}
      </div>
      {canEvolve && (
        <div className="rolled">
          <span className="label">進化骰</span>
          <span className={`face-chip big ${roll.evolved ? 'on' : ''}`}>{roll.evolved ? '〔進化〕' : '沒有進化'}</span>
        </div>
      )}
      {canEvolve && roll.evolved && success && <EvolveChoice want={wantEvolve} onChange={onWantEvolve} />}
      {showOpp && (
        <div className="rolled">
          <span className="label">對手擲</span>
          {roll.oppDice.map((f, i) => <DieFaceView key={i} face={f} />)}
        </div>
      )}
      <p className={`verdict ${success ? 'ok' : 'ng'}`}>{success ? '成功！' : '失敗…能量不足'}</p>
    </div>
  );
}

function ParamInputs({ needs, params, onChange }: { needs: readonly ParamNeed[]; params: ResolveParams; onChange: (p: ResolveParams) => void }) {
  if (needs.length === 0) return null;
  return (
    <div className="params">
      {needs.map((n) => {
        const key = n.key;
        const label = n.key === 'rolledEnergy' ? `擲出幾個${ENERGY_ZH[n.energy]}能量？` : '對手擲 3 顆能量骰，最多的那種能量有幾個？';
        const value = params[key] ?? 0;
        return (
          <div key={key} className="stepper">
            <span>{label}</span>
            <button className="btn small" onClick={() => onChange({ ...params, [key]: Math.max(0, value - 1) })}>−</button>
            <b className="num">{params[key] ?? '?'}</b>
            <button className="btn small" onClick={() => onChange({ ...params, [key]: value + 1 })}>＋</button>
          </div>
        );
      })}
    </div>
  );
}

function ManualNotes({ texts, adjust, onAdjust }: { texts: readonly string[]; adjust: Adjust; onAdjust: (a: Adjust) => void }) {
  const step = (key: keyof Adjust, delta: number) => onAdjust({ ...adjust, [key]: adjust[key] + delta });
  const row = (key: keyof Adjust, label: string) => (
    <div className="stepper">
      <small>{label}</small>
      <button className="btn small" onClick={() => step(key, -10)}>−10</button>
      <b className="num">{adjust[key] > 0 ? `+${adjust[key]}` : adjust[key]}</b>
      <button className="btn small" onClick={() => step(key, 10)}>＋10</button>
    </div>
  );
  return (
    <div className="manual-notes">
      <p className="step-title">⚠ 以下效果請手動處理</p>
      <ul>{texts.map((t, i) => <li key={i}>{t}</li>)}</ul>
      <p className="muted">需要的話可以手動調整 HP（負數 = 扣血）：</p>
      {row('oppHp', '對手 HP')}
      {row('selfHp', '自己 HP')}
    </div>
  );
}

function Breakdown({ resolution: r, evolveTo }: { resolution: Resolution; evolveTo?: string }) {
  return (
    <div className="breakdown">
      <ul>{r.breakdown.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <div className="totals">
        {r.failed ? <span>招式失敗，沒有效果</span> : <span>對手 <b className="num dmg">-{r.damage}</b></span>}
        {r.selfDamage > 0 && <span>自己 <b className="num dmg">-{r.selfDamage}</b></span>}
        {r.heal > 0 && <span>回復 <b className="num heal">+{r.heal >= 999 ? '全部' : r.heal}</b></span>}
      </div>
      {evolveTo && <p className="evolve-note">✨ 進化成{evolveTo}！HP 上限提高、HP +30</p>}
      {!r.failed && r.extraTurn && <p className="evolve-note">🔁 自己再進行一個回合</p>}
    </div>
  );
}
