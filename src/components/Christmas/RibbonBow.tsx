/*
 * 호랑가시나무 잎 둘과 빨간 열매를 받친 벨벳 나비 리본이다. 냉장고 가랜드 양 끝과 문 손잡이에 단다.
 * 다른 SVG 안에 넣을 때는 x·y·width·height로 자리를 잡는다.
 */
type RibbonBowProps = {
  className?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

// 가운데가 (0, 0)인 가로 22짜리 호랑가시 잎. 가장자리가 오목하게 파여 뾰족한 끝이 셋씩 난다.
const HOLLY_LEAF =
  "M0 0 C3 -4 6 -2.5 8 -5.5 C9 -2.6 12 -2.6 14 -5.6 C15 -2.8 18.5 -2.4 22 0 C18.5 2.4 15 2.8 14 5.6 C12 2.6 9 2.6 8 5.5 C6 2.5 3 4 0 0 Z";

function RibbonBow({ className, x, y, width, height }: RibbonBowProps) {
  return (
    <svg className={className} x={x} y={y} width={width} height={height} viewBox="0 0 64 60" aria-hidden="true" focusable="false">
      {/* 리본 뒤로 비스듬히 뻗은 호랑가시 잎 둘 */}
      <g transform="translate(30 24) rotate(-148)">
        <path d={HOLLY_LEAF} fill="var(--xmas-green-deep)" />
        <path d="M1 0 H20" stroke="var(--xmas-green)" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g transform="translate(34 24) rotate(-32)">
        <path d={HOLLY_LEAF} fill="var(--xmas-green)" />
        <path d="M1 0 H20" stroke="var(--xmas-green-deep)" strokeWidth="1" strokeLinecap="round" />
      </g>
      {/* 늘어진 꼬리 둘. 끝을 V자로 자른다 */}
      <path d="M29 28 L19 52 L24.5 50 L27 55 L35 31 Z" fill="var(--xmas-red-deep)" />
      <path d="M35 28 L46 51 L40.5 49.5 L38.5 55 L29.5 31 Z" fill="var(--xmas-red)" />
      {/* 고리 둘과 안쪽 그늘, 가장자리의 얇은 금색 줄 */}
      <path d="M32 27 C25 14 8 11 8.5 23 C9 33 23 34 32 27 Z" fill="var(--xmas-red)" />
      <path d="M32 27 C39 14 56 11 55.5 23 C55 33 41 34 32 27 Z" fill="var(--xmas-red)" />
      <path d="M30 26 C24 19 14 18 14 23.5 C14.5 28 23 29 30 26 Z" fill="var(--xmas-red-deep)" />
      <path d="M34 26 C40 19 50 18 50 23.5 C49.5 28 41 29 34 26 Z" fill="var(--xmas-red-deep)" />
      <g fill="none" stroke="var(--xmas-gold)" strokeWidth="1" strokeLinecap="round" opacity="0.9">
        <path d="M30.5 24.5 C25 16 12.5 14 11 21.5" />
        <path d="M33.5 24.5 C39 16 51.5 14 53 21.5" />
      </g>
      {/* 매듭과 빛 */}
      <rect x="27.5" y="21.5" width="9" height="11" rx="3.5" fill="var(--xmas-red)" />
      <rect x="29" y="23" width="2.2" height="6" rx="1.1" fill="var(--xmas-fur)" opacity="0.35" />
      {/* 매듭 위 호랑가시 열매 셋 */}
      <circle cx="28.5" cy="18" r="3.2" fill="var(--xmas-red-deep)" />
      <circle cx="35" cy="17" r="3.4" fill="var(--xmas-red)" />
      <circle cx="31.8" cy="13" r="3" fill="var(--xmas-red)" />
      <g fill="var(--xmas-fur)" opacity="0.75">
        <circle cx="34" cy="15.9" r="0.9" />
        <circle cx="31" cy="12" r="0.8" />
      </g>
    </svg>
  );
}

export default RibbonBow;
