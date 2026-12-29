import type { Face } from '../domain/types';
import { faceImage } from './assets';

/*
 * 角色骰朝向圖示：依照實體卡上的圖示風格以 SVG 重繪
 * （深藍圓角外框 + 內框角標 + 地面線 + 黑色剪影）。
 */

const NAVY = '#1f2a4a';
const BLACK = '#111';
const CX = 24;
const CY = 23;

/** 正面剪影：圓頭＋肩膀，白色雙眼與笑臉 */
function Front() {
  return (
    <g>
      <path
        d="M14 34 V28 Q14 24 18.5 23.5 A7.5 7.5 0 1 1 29.5 23.5 Q34 24 34 28 V34 Z"
        fill={BLACK}
      />
      <circle cx="21" cy="17.5" r="1.7" fill="#fff" />
      <circle cx="27" cy="17.5" r="1.7" fill="#fff" />
      <path d="M20.5 21 Q24 24.5 27.5 21" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

/** 側面剪影：身體在左、頭在右上，白色單眼 */
function Side() {
  return (
    <g>
      <path
        d="M13 34 V19 Q13 15 17 15 H24 Q26 13 29.5 13 Q35.5 13 35.5 18.5 Q35.5 24 30 24 Q27.5 24 27 26 V34 Z"
        fill={BLACK}
      />
      <circle cx="31" cy="17.5" r="1.7" fill="#fff" />
    </g>
  );
}

const POSE: Readonly<Record<Face, { side: boolean; transform: string }>> = {
  up: { side: false, transform: '' },
  down: { side: false, transform: `rotate(180 ${CX} ${CY})` },
  left: { side: false, transform: `rotate(-90 ${CX} ${CY})` },
  right: { side: false, transform: `rotate(90 ${CX} ${CY})` },
  front: { side: true, transform: '' },
  back: { side: true, transform: `translate(0 ${CY * 2}) scale(1 -1)` },
};

export function FaceFigure({ face, size = 22 }: { face: Face; size?: number }) {
  const img = faceImage(face);
  if (img) return <img className="face-figure" src={img} width={size} height={size} alt="" aria-hidden />;
  const pose = POSE[face];
  return (
    <svg className="face-figure" width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <rect x="2.5" y="2.5" width="43" height="43" rx="11" fill="#fff" stroke={NAVY} strokeWidth="4" />
      <rect x="9.5" y="9.5" width="29" height="29" rx="1.5" fill="none" stroke={BLACK} strokeWidth="1.2" />
      <path
        d="M9 14 V9 H14 M34 9 H39 V14 M39 34 V39 H34 M14 39 H9 V34"
        fill="none" stroke={BLACK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
      />
      <clipPath id={`clip-${face}`}>
        <rect x="11" y="11" width="26" height="23.5" />
      </clipPath>
      <g clipPath={`url(#clip-${face})`}>
        <g transform={pose.transform}>{pose.side ? <Side /> : <Front />}</g>
      </g>
      <line x1="12" y1="35" x2="36" y2="35" stroke={BLACK} strokeWidth="1.8" />
      <line x1="12" y1="37" x2="36" y2="37" stroke="#9aa0ad" strokeWidth="1" />
    </svg>
  );
}
