/*
 * 크리스마스 테마에서 헤더 아랫변에 소복이 쌓여 흘러내린 눈과, 그 아래 늘어진 반짝이 전구 줄이다.
 * 헤더 폭에 맞춰 전구 개수를 정하고, 전선은 전구 사이마다 아래로 늘어진다.
 * 전구 빛은 opacity만 움직여 가볍고(760px 이하는 세 개 중 하나만 깜빡인다), 움직임 줄이기를 켜면 켜진 채로 멈춘다.
 */
import { useEffect, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { driftShadowTile, driftTile } from "./christmasSnowCap";

// 전구 한 칸의 폭(px)과 색 순서
const SPACING = 54;
const BULBS = [
  { fill: "var(--xmas-red)", glow: "var(--xmas-glow-red)" },
  { fill: "var(--xmas-gold)", glow: "var(--xmas-glow-gold)" },
  { fill: "var(--xmas-green)", glow: "var(--xmas-glow-green)" },
] as const;
const DURATIONS = [1.3, 1.9, 1.6, 2.3];

function HeaderGarland() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => setCount(Math.max(4, Math.round(root.clientWidth / SPACING)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const width = count * SPACING;
  // 전구 사이마다 아래로 늘어진 전선. 전구는 늘어진 곳 가운데에 매단다.
  const wire = Array.from({ length: count }, (_, index) => {
    const x = index * SPACING;
    return `M${x} 2 Q${x + SPACING / 2} 16 ${x + SPACING} 2`;
  }).join(" ");

  return (
    <Root ref={rootRef} aria-hidden="true">
      {count > 0 && (
        <Lights viewBox={`0 0 ${width} 30`} preserveAspectRatio="none" focusable="false">
          <path d={wire} fill="none" stroke="var(--xmas-green-deep)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          {Array.from({ length: count }, (_, index) => {
            const bulb = BULBS[index % BULBS.length];
            const x = index * SPACING + SPACING / 2;
            const tilt = index % 2 === 0 ? -10 : 10;
            return (
              <g key={index} transform={`translate(${x} 9) rotate(${tilt})`}>
                <Glow
                  $mobileStill={index % 3 !== 0}
                  cy="9"
                  r="9"
                  fill={bulb.glow}
                  style={{
                    animationDuration: `${DURATIONS[index % DURATIONS.length]}s`,
                    animationDelay: `${(index * 0.37) % 1.5}s`,
                  }}
                />
                <rect x="-2.6" y="0" width="5.2" height="4" rx="1" fill="var(--xmas-green-deep)" />
                <ellipse cy="9.5" rx="4" ry="5.6" fill={bulb.fill} />
                <ellipse cx="-1.4" cy="7.6" rx="1.1" ry="1.8" fill="var(--xmas-fur)" opacity="0.7" />
              </g>
            );
          })}
        </Lights>
      )}
      {/* 전선 끝이 눈 속에 묻혀 보이게 눈을 전구 줄보다 나중에 그린다 */}
      <Drift />
    </Root>
  );
}

export default HeaderGarland;

const twinkle = keyframes`
  0%, 100% { opacity: 0.2; }
  50% { opacity: 0.95; }
`;

// 헤더 아랫변(테두리 포함)을 덮고 아래로 매달린다.
const Root = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% - 1px);
  height: 48px;
  pointer-events: none;
  user-select: none;
`;

// 그늘(아래로 1.5px 민 테두리와 3.5px 번진 옅은 그림자)을 먼저 깔고 그 위에 눈을 얹어, 흰 헤더 아래에서도 눈 덩어리가 보이게 한다.
const Drift = styled.div`
  position: absolute;
  inset: 0 0 auto;
  height: 30px;

  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    -webkit-mask: ${driftTile} 0 0 / 160px 26px repeat-x;
    mask: ${driftTile} 0 0 / 160px 26px repeat-x;
  }

  &::before {
    background: var(--snow-cap-shade);
    -webkit-mask:
      ${driftTile} 0 1.5px / 160px 26px repeat-x,
      ${driftShadowTile} 0 3.5px / 160px 26px repeat-x;
    mask:
      ${driftTile} 0 1.5px / 160px 26px repeat-x,
      ${driftShadowTile} 0 3.5px / 160px 26px repeat-x;
  }

  /* 위는 눈 색, 흘러내린 덩어리 끝으로 갈수록 그늘진 눈 색 */
  &::after {
    background: linear-gradient(var(--snow-cap) 25%, var(--snow-cap-under) 65%);
  }
`;

const Lights = styled.svg`
  position: absolute;
  left: 0;
  top: 12px;
  width: 100%;
  height: 32px;
  overflow: visible;
`;

// 760px 이하에서는 휴대폰 부담을 줄이려고 전구 세 개 중 하나만 깜빡이고 나머지는 켜 둔 채로 둔다.
const Glow = styled.circle<{ $mobileStill: boolean }>`
  animation: ${twinkle} 1.6s ease-in-out infinite;

  @media (max-width: 760px) {
    ${({ $mobileStill }) => ($mobileStill ? "animation: none; opacity: 0.6;" : "")}
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.6;
  }
`;
