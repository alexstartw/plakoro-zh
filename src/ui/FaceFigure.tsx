import type { Face } from '../domain/types';

/*
 * 原創的角色骰朝向示意圖（不使用官方圖片）。
 * 站立／倒立／左右側躺：正面視角；仰躺／趴下：側面視角。
 */

const INK = '#2b2a33';
const BODY = '#ffcf3f';

/** 正面：耳朵、雙眼、嘴、雙腳 */
function FrontBody() {
  return (
    <g>
      <path d="M12 11 L14 4 L18 10 Z M28 11 L26 4 L22 10 Z" fill={BODY} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="9" y="9" width="22" height="20" rx="6" fill={BODY} stroke={INK} strokeWidth="2.4" />
      <circle cx="16" cy="17" r="2" fill={INK} />
      <circle cx="24" cy="17" r="2" fill={INK} />
      <path d="M17 22 Q20 25 23 22" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="12" y="28" width="6" height="4" rx="1.5" fill={INK} />
      <rect x="22" y="28" width="6" height="4" rx="1.5" fill={INK} />
    </g>
  );
}

/** 側面（朝右）：耳朵、單眼、尾巴、腳；肚子在右側 */
function SideBody() {
  return (
    <g>
      <path d="M22 10 L25 3 L28 10 Z" fill={BODY} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 18 Q3 16 4 10" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="9" y="9" width="22" height="20" rx="6" fill={BODY} stroke={INK} strokeWidth="2.4" />
      <rect x="27" y="14" width="4" height="10" rx="2" fill="#fff3c2" />
      <circle cx="26" cy="16" r="2" fill={INK} />
      <rect x="18" y="28" width="7" height="4" rx="1.5" fill={INK} />
    </g>
  );
}

/** dy：讓轉向後的身體貼齊地面線 */
const POSE: Readonly<Record<Face, { side: boolean; rotate: number; dy: number }>> = {
  up: { side: false, rotate: 0, dy: 4 },
  down: { side: false, rotate: 180, dy: 1 },
  left: { side: false, rotate: -90, dy: 5 },
  right: { side: false, rotate: 90, dy: 5 },
  front: { side: true, rotate: -90, dy: 5 },
  back: { side: true, rotate: 90, dy: 5 },
};

export function FaceFigure({ face, size = 20 }: { face: Face; size?: number }) {
  const pose = POSE[face];
  return (
    <svg className="face-figure" width={size} height={size} viewBox="0 0 40 42" aria-hidden>
      <g transform={`translate(0 ${pose.dy}) rotate(${pose.rotate} 20 20)`}>
        {pose.side ? <SideBody /> : <FrontBody />}
      </g>
      <line x1="4" y1="40" x2="36" y2="40" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".45" />
    </svg>
  );
}
