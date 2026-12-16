/*
 * 트리 옆에 쌓아 둔 선물 상자 셋이다. 상자마다 리본을 십자로 두르고 위에 꼬리가 늘어진 나비 리본을 단다.
 */
type GiftStackProps = {
  className?: string;
};

type GiftProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  box: string;
  boxShade: string;
  ribbon: string;
  ribbonShade: string;
  dots?: boolean;
};

// 상자 하나. 뚜껑은 몸통보다 조금 넓게, 오른쪽에 그늘을 넣어 입체감을 낸다.
// 리본은 세로·가로로 두르고, 위에 고리 둘과 늘어진 꼬리가 있는 나비 리본을 단다.
function Gift({ x, y, width, height, box, boxShade, ribbon, ribbonShade, dots = false }: GiftProps) {
  const lidHeight = Math.max(5, height * 0.22);
  const cx = x + width / 2;
  const bodyTop = y + lidHeight - 1;
  const bandY = bodyTop + (height - lidHeight) * 0.45;
  return (
    <g>
      <rect x={x} y={bodyTop} width={width} height={height - lidHeight + 1} rx="2.5" fill={box} />
      {dots && (
        <g fill="var(--xmas-fur)" opacity="0.5">
          <circle cx={x + width * 0.2} cy={bodyTop + 6} r="1.6" />
          <circle cx={x + width * 0.32} cy={bodyTop + (height - lidHeight) * 0.78} r="1.6" />
          <circle cx={x + width * 0.7} cy={bodyTop + 7} r="1.6" />
          <circle cx={x + width * 0.82} cy={bodyTop + (height - lidHeight) * 0.75} r="1.6" />
        </g>
      )}
      <rect x={x + width * 0.72} y={bodyTop} width={width * 0.28} height={height - lidHeight + 1} rx="2.5" fill={boxShade} />
      <rect x={x} y={bandY} width={width} height="4.4" fill={ribbon} />
      <rect x={x - 2} y={y} width={width + 4} height={lidHeight} rx="2.5" fill={box} />
      <rect x={x - 2} y={y + lidHeight - 2} width={width + 4} height="2" fill={boxShade} opacity="0.6" />
      <rect x={cx - 2.6} y={y} width="5.2" height={height} fill={ribbon} />
      <rect x={cx + 1} y={y} width="1.6" height={height} fill={ribbonShade} opacity="0.55" />
      {/* 리본 꼬리 */}
      <path d={`M${cx - 1} ${y + 1} L${cx - 7} ${y + 9} L${cx - 4} ${y + 9.5} L${cx - 3} ${y + 12} Z`} fill={ribbonShade} />
      <path d={`M${cx + 1} ${y + 1} L${cx + 6} ${y + 10} L${cx + 3} ${y + 10} L${cx + 2.5} ${y + 12.5} Z`} fill={ribbonShade} />
      {/* 나비 리본 고리와 안쪽 그늘 */}
      <path
        d={`M${cx} ${y} C${cx - 4} ${y - 8} ${cx - 12} ${y - 7} ${cx - 9} ${y - 1.5} C${cx - 7} ${y + 1} ${cx - 3} ${y + 0.5} ${cx} ${y} Z`}
        fill={ribbon}
      />
      <path
        d={`M${cx} ${y} C${cx + 4} ${y - 8} ${cx + 12} ${y - 7} ${cx + 9} ${y - 1.5} C${cx + 7} ${y + 1} ${cx + 3} ${y + 0.5} ${cx} ${y} Z`}
        fill={ribbon}
      />
      <path d={`M${cx - 1.5} ${y - 0.5} C${cx - 4} ${y - 4.5} ${cx - 8} ${y - 4.5} ${cx - 7.5} ${y - 2}`} fill="none" stroke={ribbonShade} strokeWidth="1.3" strokeLinecap="round" />
      <path d={`M${cx + 1.5} ${y - 0.5} C${cx + 4} ${y - 4.5} ${cx + 8} ${y - 4.5} ${cx + 7.5} ${y - 2}`} fill="none" stroke={ribbonShade} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx={cx} cy={y - 0.5} r="2.6" fill={ribbon} />
      <circle cx={cx - 0.8} cy={y - 1.3} r="0.8" fill="var(--xmas-fur)" opacity="0.7" />
    </g>
  );
}

function GiftStack({ className }: GiftStackProps) {
  return (
    <svg className={className} viewBox="0 0 96 60" aria-hidden="true" focusable="false">
      <Gift
        x={6}
        y={24}
        width={36}
        height={34}
        box="var(--xmas-red)"
        boxShade="var(--xmas-red-deep)"
        ribbon="var(--xmas-gold)"
        ribbonShade="var(--xmas-gold-deep)"
        dots
      />
      <Gift
        x={52}
        y={34}
        width={26}
        height={24}
        box="var(--xmas-green)"
        boxShade="var(--xmas-green-deep)"
        ribbon="var(--xmas-gold)"
        ribbonShade="var(--xmas-gold-deep)"
      />
      <Gift
        x={36}
        y={44}
        width={20}
        height={14}
        box="var(--xmas-gold)"
        boxShade="var(--xmas-gold-deep)"
        ribbon="var(--xmas-red)"
        ribbonShade="var(--xmas-red-deep)"
      />
    </svg>
  );
}

export default GiftStack;
