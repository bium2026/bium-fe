/*
 * 크리스마스 테마에서 헤더 아랫변에 얹힌 얇은 눈 처마와, 처마에 매달려 완만하게 늘어진 전구 줄이다.
 * 헤더 폭을 넓은 마디(데스크톱 약 200px, 좁은 화면 약 130px)로 나누고, 전선은 마디마다 한 번 늘어지며 전구 둘을 단다.
 * 처마의 눈 덩어리는 전선을 매단 자리에 맞춰 두어, 처마와 전구 줄이 한 덩어리로 보인다.
 * 전구 빛은 opacity만 천천히 움직여 가볍고(760px 이하는 세 개 중 하나만 깜빡인다), 움직임 줄이기를 켜면 켜진 채로 멈춘다.
 */
import { useEffect, useId, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

// 전구 색은 빨강·금·초록 순서로 되풀이한다.
const BULBS = [
  { key: "red", fill: "var(--xmas-red)", glow: "var(--xmas-glow-red)" },
  { key: "gold", fill: "var(--xmas-gold)", glow: "var(--xmas-glow-gold)" },
  { key: "green", fill: "var(--xmas-green)", glow: "var(--xmas-glow-green)" },
] as const;
const DURATIONS = [2.6, 3.4, 3, 3.8];

// 처마 아랫선(y)과 전선을 매다는 높이. 매단 자리는 처마 눈 덩어리 속이라 전선 끝이 눈에 묻혀 보인다.
const EAVE = 4;
const LUMP = 8.5;
const HANG = 6;

type Layout = { width: number; compact: boolean };

// 마디 하나의 처마 아랫선(start에서 end로, 오른쪽에서 왼쪽으로도 그린다). 매단 자리(양 끝)는 둥근 눈 덩어리로 내려오고, 그 사이는 얕게 물결친다.
function eaveSegment(start: number, end: number) {
  const d = Math.sign(end - start);
  const mid = (start + end) / 2;
  return [
    `C${start + d * 6} ${LUMP} ${start + d * 9} ${EAVE + 1} ${start + d * 14} ${EAVE}`,
    `Q${mid} ${EAVE + 1.6} ${end - d * 14} ${EAVE}`,
    `C${end - d * 9} ${EAVE + 1} ${end - d * 6} ${LUMP} ${end} ${LUMP}`,
  ].join(" ");
}

function HeaderGarland() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>({ width: 0, compact: false });
  // useId 값에는 콜론 같은 기호가 섞여 url(#...) 참조가 깨질 수 있어 글자와 숫자만 남긴다.
  const glowId = `garland-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const width = Math.round(root.clientWidth);
      setLayout({ width, compact: width <= 760 });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const { width, compact } = layout;
  const swags = Math.max(2, Math.round(width / (compact ? 130 : 200)));
  const span = width / swags;
  const sag = compact ? 10 : 13;
  const scale = compact ? 0.9 : 1.15;
  const anchors = Array.from({ length: swags + 1 }, (_, index) => index * span);

  const eave = `M0 0 H${width} V${LUMP} ${anchors
    .slice(1)
    .reverse()
    .map((end) => eaveSegment(end, end - span))
    .join(" ")} Z`;
  const wire = anchors
    .slice(0, -1)
    .map((start) => `M${start} ${HANG} Q${start + span / 2} ${HANG + sag * 2} ${start + span} ${HANG}`)
    .join(" ");

  // 마디마다 1/4, 3/4 지점에 전구를 단다. 그러면 전구 사이 간격이 어디서나 마디의 절반으로 같다.
  // 전구는 그 자리 전선의 기울기만큼 돌려 전선에 수직으로 매단다.
  const tangent = (Math.atan((4 * sag * 0.5) / span) * 180) / Math.PI;
  const bulbs = anchors.slice(0, -1).flatMap((start, swag) =>
    [0.25, 0.75].map((t, side) => ({
      index: swag * 2 + side,
      x: start + span * t,
      y: HANG + 4 * sag * t * (1 - t),
      tilt: side === 0 ? tangent : -tangent,
    })),
  );

  return (
    <Root ref={rootRef} aria-hidden="true">
      {width > 0 && (
        <Art viewBox={`0 0 ${width} 40`} focusable="false">
          <defs>
            {BULBS.map((bulb) => (
              <radialGradient key={bulb.key} id={`${glowId}-${bulb.key}`}>
                <stop offset="0" stopColor={bulb.glow} />
                <stop offset="1" stopColor={bulb.glow} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>

          <path d={wire} fill="none" stroke="var(--xmas-green-deep)" strokeWidth="1.4" strokeLinecap="round" />

          {bulbs.map(({ index, x, y, tilt }) => {
            const bulb = BULBS[index % BULBS.length];
            return (
              <g key={index} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(${scale})`}>
                <Glow
                  $mobileStill={index % 3 !== 0}
                  cy="10"
                  r="13"
                  fill={`url(#${glowId}-${bulb.key})`}
                  style={{
                    animationDuration: `${DURATIONS[index % DURATIONS.length]}s`,
                    animationDelay: `${(index * 0.53) % 2.4}s`,
                  }}
                />
                <rect x="-2.8" y="-0.5" width="5.6" height="5" rx="1.4" fill="var(--xmas-green-deep)" />
                <path d="M-2.6 4.4 C-5.6 6.6 -5.4 14.6 0 16.4 C5.4 14.6 5.6 6.6 2.6 4.4 Z" fill={bulb.fill} />
                <ellipse cx="-1.5" cy="8.6" rx="1.1" ry="2.4" fill="var(--xmas-fur)" opacity="0.7" />
              </g>
            );
          })}

          {/* 처마는 전선보다 나중에 그려 전선 끝을 덮는다. 아래로 1px 민 테두리와 번진 그림자를 먼저 깐다 */}
          <path d={eave} transform="translate(0 2.5)" fill="var(--snow-cap-shadow)" />
          <path d={eave} transform="translate(0 1)" fill="var(--snow-cap-shade)" />
          <path d={eave} fill="var(--snow-cap)" />
        </Art>
      )}
    </Root>
  );
}

export default HeaderGarland;

const twinkle = keyframes`
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.9; }
`;

// 헤더 아랫변(테두리 포함)을 덮고 아래로 매달린다.
const Root = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% - 1px);
  height: 40px;
  pointer-events: none;
  user-select: none;
`;

const Art = styled.svg`
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
`;

// 760px 이하에서는 휴대폰 부담을 줄이려고 전구 세 개 중 하나만 깜빡이고 나머지는 켜 둔 채로 둔다.
const Glow = styled.circle<{ $mobileStill: boolean }>`
  animation: ${twinkle} 3s ease-in-out infinite;

  @media (max-width: 760px) {
    ${({ $mobileStill }) => ($mobileStill ? "animation: none; opacity: 0.6;" : "")}
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.6;
  }
`;
