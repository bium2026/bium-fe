/*
 * 화면 아래 눈 언덕 위에 서 있는 작은 크리스마스트리다.
 * 둥근 세 단 잎에 금빛 줄과 방울을 달고, 꼭대기 별은 은은하게 빛나며 방울에는 반짝임이 번갈아 맺힌다(움직임 줄이기면 멈춘다).
 * 움직이는 반짝임과 별빛은 트리 SVG 안에 두면 트리 전체를 매 프레임 다시 칠하므로, 같은 viewBox의 SVG를 겹겹이 얹어
 * 겹마다 transform·opacity만 GPU 합성으로 움직인다. 크기와 자리는 바깥에서 준 className이 정한다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

// 가운데가 원점인 작은 네 갈래 반짝임
const SPARKLE = "M0 -4.2 C0.5 -1 1 -0.5 4.2 0 C1 0.5 0.5 1 0 4.2 C-0.5 1 -1 0.5 -4.2 0 C-1 -0.5 -0.5 -1 0 -4.2 Z";

type ChristmasTreeProps = {
  className?: string;
};

// 방울에 번갈아 맺히는 반짝임의 자리(viewBox 기준)와 시작 시각
const SPARKLES = [
  { x: 31.5, y: 84.5, delay: 0 },
  { x: 57.5, y: 59.5, delay: 0.8 },
  { x: 48.5, y: 75.5, delay: 1.6 },
  { x: 37.5, y: 62.5, delay: 2.3 },
];
const VIEW_BOX = "0 0 90 120";

function ChristmasTree({ className }: ChristmasTreeProps) {
  return (
    <Root className={className} aria-hidden="true">
      <Layer viewBox={VIEW_BOX} focusable="false">
        <rect x="39" y="94" width="12" height="20" rx="3" fill="var(--xmas-trunk)" />
        {/* 잎 세 단. 같은 색 굵은 선을 둘러 모서리를 둥글린다 */}
        <g strokeLinejoin="round" strokeWidth="7">
          <path d="M12 96 L45 54 L78 96 Z" fill="var(--xmas-tree-deep)" stroke="var(--xmas-tree-deep)" />
          <path d="M45 54 L12 96 L40 96 Z" fill="var(--xmas-tree)" stroke="var(--xmas-tree)" />
          <path d="M19 73 L45 36 L71 73 Z" fill="var(--xmas-tree-deep)" stroke="var(--xmas-tree-deep)" />
          <path d="M45 36 L19 73 L41 73 Z" fill="var(--xmas-tree)" stroke="var(--xmas-tree)" />
          <path d="M27 50 L45 22 L63 50 Z" fill="var(--xmas-tree-deep)" stroke="var(--xmas-tree-deep)" />
          <path d="M45 22 L27 50 L42 50 Z" fill="var(--xmas-tree)" stroke="var(--xmas-tree)" />
        </g>
        {/* 잎 끝에 얹힌 눈 */}
        <g fill="var(--xmas-fur)">
          <path d="M8.5 97 C12 93 18 94 21 97 C17 100 12 100 8.5 97 Z" />
          <path d="M69 97 C72 93.5 78 93.5 81.5 97 C78 100 72 100 69 97 Z" />
          <path d="M16 74 C19 70.5 24 71 26.5 74 C23 77 19 77 16 74 Z" />
          <path d="M63.5 74 C66 71 71 70.5 74 74 C71 77 66.5 77 63.5 74 Z" />
          <path d="M24 51 C26.5 48 30.5 48.5 33 51 C30 53.5 26.5 53.5 24 51 Z" />
          <path d="M57 51 C59.5 48.5 63.5 48 66 51 C63.5 53.5 59.5 53.5 57 51 Z" />
        </g>
        {/* 금빛 줄 */}
        <g fill="none" stroke="var(--xmas-gold)" strokeWidth="2.2" strokeLinecap="round">
          <path d="M22 84 C36 90 56 88 70 78" />
          <path d="M27 62 C38 67 52 65 62 57" />
          <path d="M33 42 C40 45 48 44 55 39" />
        </g>
        {/* 방울. 위에 작은 금빛 고리를 달고 왼쪽 위에 빛을 찍는다 */}
        <g fill="var(--xmas-gold-deep)">
          <rect x="28.6" y="81.6" width="2.8" height="2" rx="0.6" />
          <rect x="56.6" y="84.6" width="2.8" height="2" rx="0.6" />
          <rect x="45.7" y="73" width="2.6" height="1.8" rx="0.6" />
          <rect x="34.7" y="60" width="2.6" height="1.8" rx="0.6" />
          <rect x="54.7" y="57" width="2.6" height="1.8" rx="0.6" />
          <rect x="42.8" y="40.4" width="2.4" height="1.6" rx="0.6" />
        </g>
        <circle cx="30" cy="87" r="3.6" fill="var(--xmas-red)" />
        <circle cx="58" cy="90" r="3.6" fill="var(--xmas-ornament-blue)" />
        <circle cx="47" cy="78" r="3.2" fill="var(--xmas-gold)" />
        <circle cx="36" cy="65" r="3.2" fill="var(--xmas-ornament-blue)" />
        <circle cx="56" cy="62" r="3.2" fill="var(--xmas-red)" />
        <circle cx="44" cy="45" r="2.8" fill="var(--xmas-red)" />
        <circle cx="69" cy="88" r="2.6" fill="var(--xmas-gold)" />
        <circle cx="20" cy="91" r="2.6" fill="var(--xmas-gold)" />
        <circle cx="25" cy="70" r="2.4" fill="var(--xmas-red)" />
        <circle cx="64" cy="70" r="2.4" fill="var(--xmas-gold)" />
        <circle cx="51" cy="49" r="2.2" fill="var(--xmas-ornament-blue)" />
        <g fill="var(--xmas-fur)" opacity="0.75">
          <circle cx="29" cy="85.8" r="1.1" />
          <circle cx="57" cy="88.8" r="1.1" />
          <circle cx="46.2" cy="77" r="1" />
          <circle cx="35.2" cy="64" r="1" />
          <circle cx="55.2" cy="61" r="1" />
          <circle cx="43.3" cy="44.2" r="0.8" />
          <circle cx="68.3" cy="87.2" r="0.8" />
          <circle cx="19.3" cy="90.2" r="0.8" />
        </g>
      </Layer>
      {/* 방울에 번갈아 맺히는 반짝임. 겹마다 반짝임 가운데를 축으로 커지며 돈다 */}
      {SPARKLES.map(({ x, y, delay }) => (
        <Sparkle
          key={delay}
          viewBox={VIEW_BOX}
          focusable="false"
          style={{ transformOrigin: `${(x / 90) * 100}% ${(y / 120) * 100}%`, animationDelay: `${delay}s` }}
        >
          <path d={SPARKLE} transform={`translate(${x} ${y})`} />
        </Sparkle>
      ))}
      {/* 꼭대기 별과 그 빛. 빛은 별 가운데(45, 17)를 축으로 숨 쉬듯 커졌다 작아진다 */}
      <StarGlow viewBox={VIEW_BOX} focusable="false">
        <circle cx="45" cy="17" r="13" fill="var(--xmas-glow-gold)" />
      </StarGlow>
      <Layer viewBox={VIEW_BOX} focusable="false">
        <path
          d="M45.0 7.5 L47.5 13.6 L54.0 14.1 L49.0 18.3 L50.6 24.7 L45.0 21.2 L39.4 24.7 L41.0 18.3 L36.0 14.1 L42.5 13.6Z"
          fill="var(--xmas-gold)"
          stroke="var(--xmas-gold)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </Layer>
    </Root>
  );
}

export default ChristmasTree;

const Root = styled.div`
  position: relative;
`;

const Layer = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

const twinkle = keyframes`
  0%, 100% { opacity: 0.25; transform: scale(0.85); }
  50% { opacity: 0.85; transform: scale(1.05); }
`;

const StarGlow = styled(Layer)`
  transform-origin: 50% ${(17 / 120) * 100}%;
  animation: ${twinkle} 2.6s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.5;
  }
`;

const sparkle = keyframes`
  0%, 55%, 100% { opacity: 0; transform: scale(0.3) rotate(0deg); }
  70% { opacity: 1; transform: scale(1) rotate(20deg); }
  85% { opacity: 0; transform: scale(0.5) rotate(40deg); }
`;

const Sparkle = styled(Layer)`
  fill: var(--xmas-fur);
  animation: ${sparkle} 3.2s ease-in-out infinite both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0;
  }
`;
