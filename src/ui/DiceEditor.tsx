import { validateDie } from '../domain/dice';
import { CHIP_ENERGIES, ENERGY_ZH, FACE1_ENERGIES, FACE2_ENERGIES } from '../domain/labels';
import type { Die, DieFace, Energy } from '../domain/types';
import { EnergyPip } from './Pips';

interface Props {
  dice: readonly Die[];
  onChange: (dice: Die[]) => void;
}

const SLOT_LABEL = ['第 1 面（固定）', '第 2 面（固定）', '晶片 3', '晶片 4', '雙晶片 5', '雙晶片 6'];

function optionsFor(faceIndex: number): readonly Energy[] {
  if (faceIndex === 0) return FACE1_ENERGIES;
  if (faceIndex === 1) return FACE2_ENERGIES;
  return CHIP_ENERGIES;
}

function EnergySelect({ value, options, onChange }: { value: Energy; options: readonly Energy[]; onChange: (e: Energy) => void }) {
  return (
    <label className="energy-select">
      <EnergyPip energy={value} size="sm" />
      <select value={value} onChange={(ev) => onChange(ev.target.value as Energy)}>
        {options.map((o) => <option key={o} value={o}>{ENERGY_ZH[o]}</option>)}
      </select>
    </label>
  );
}

export function DiceEditor({ dice, onChange }: Props) {
  const updateFace = (dieIdx: number, faceIdx: number, face: DieFace) => {
    onChange(dice.map((d, i) => (i === dieIdx ? d.map((f, j) => (j === faceIdx ? face : f)) : d)));
  };
  const copyFirst = () => onChange(dice.map(() => dice[0]));

  return (
    <div className="dice-editor">
      {dice.map((die, di) => {
        const errors = validateDie(die);
        return (
          <fieldset key={di} className="die-box">
            <legend>能量骰 {di + 1}</legend>
            {die.map((face, fi) => (
              <div key={fi} className="die-slot">
                <span className="slot-label">{SLOT_LABEL[fi]}</span>
                <span className="slot-inputs">
                  {face.map((e, ei) => (
                    <EnergySelect
                      key={ei}
                      value={e}
                      options={optionsFor(fi)}
                      onChange={(ne) => updateFace(di, fi, face.map((x, k) => (k === ei ? ne : x)))}
                    />
                  ))}
                </span>
              </div>
            ))}
            {errors.length > 0 && <p className="error">{errors.join('；')}</p>}
          </fieldset>
        );
      })}
      <button className="btn ghost small" onClick={copyFirst}>把第 1 顆的設定套用到全部</button>
    </div>
  );
}
