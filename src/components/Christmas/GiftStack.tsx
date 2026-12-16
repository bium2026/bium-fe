/*
 * 트리 옆에 쌓아 둔 선물 상자 셋이다. 상자마다 리본을 십자로 두르고 위에 나비 리본을 단다.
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
};

// 상자 하나. 뚜껑은 몸통보다 조금 넓게, 오른쪽에 그늘을 넣어 입체감을 낸다.
function Gift({ x, y, width, height, box, boxShade, ribbon }: GiftProps) {
  const lidHeight = Math.max(5, height * 0.22);
  const cx = x + width / 2;
  return (
    <g>
      <rect x={x} y={y + lidHeight - 1} width={width} height={height - lidHeight + 1} rx="2.5" fill={box} />
      <rect x={x + width * 0.72} y={y + lidHeight - 1} width={width * 0.28} height={height - lidHeight + 1} rx="2.5" fill={boxShade} />
      <rect x={x - 2} y={y} width={width + 4} height={lidHeight} rx="2.5" fill={box} />
      <rect x={cx - 2.6} y={y} width="5.2" height={height} fill={ribbon} />
      {/* 나비 리본 */}
      <path
        d={`M${cx} ${y} C${cx - 4} ${y - 8} ${cx - 12} ${y - 7} ${cx - 9} ${y - 1.5} C${cx - 7} ${y + 1} ${cx - 3} ${y + 0.5} ${cx} ${y} Z`}
        fill={ribbon}
      />
      <path
        d={`M${cx} ${y} C${cx + 4} ${y - 8} ${cx + 12} ${y - 7} ${cx + 9} ${y - 1.5} C${cx + 7} ${y + 1} ${cx + 3} ${y + 0.5} ${cx} ${y} Z`}
        fill={ribbon}
      />
      <circle cx={cx} cy={y - 0.5} r="2.6" fill={ribbon} />
    </g>
  );
}

function GiftStack({ className }: GiftStackProps) {
  return (
    <svg className={className} viewBox="0 0 96 60" aria-hidden="true" focusable="false">
      <Gift x={6} y={24} width={36} height={34} box="var(--xmas-red)" boxShade="var(--xmas-red-deep)" ribbon="var(--xmas-gold)" />
      <Gift x={52} y={34} width={26} height={24} box="var(--xmas-green)" boxShade="var(--xmas-green-deep)" ribbon="var(--xmas-gold)" />
      <Gift x={36} y={44} width={20} height={14} box="var(--xmas-gold)" boxShade="var(--xmas-gold-deep)" ribbon="var(--xmas-red)" />
    </svg>
  );
}

export default GiftStack;
