/*
 * 크리스마스 테마에서 냉장고 몸체 윗변 테두리를 따라 두른 전나무 가랜드다. 몸체(Cabinet) 안에 두면 윗변에 붙는다.
 * 몸체의 실제 폭과 모서리 둥글기를 재서(useParentShape) 테두리 한가운데를 따라 솔잎을 촘촘히 꽂고,
 * 빨강·금·파랑·흰 전구와 작은 방울을 달고 양 끝 어깨에 나비 리본을 묶는다. 눈 덮개(FridgeSnowCap)가 위를 덮는다.
 * 솔잎은 몸체 테두리 안에 머물고, 방울과 전구 빛은 테두리 아래 안쪽 여백(윗변에서 약 31~33px)까지 내려오지만 재료 칸에는 닿지 않는다.
 * 전구 빛은 몇 개만 서로 어긋나게 opacity로 깜빡이고, 움직임 줄이기에서는 켜진 채로 멈춘다.
 */
import { useMemo } from "react";
import { css, keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import RibbonBow from "./RibbonBow";
import { seededRandom, topOutline, useParentShape } from "./fridgeOutline";

const BULBS = [
  { fill: "var(--xmas-red)", glow: "var(--xmas-glow-red)" },
  { fill: "var(--xmas-gold)", glow: "var(--xmas-glow-gold)" },
  { fill: "var(--xmas-ornament-blue)", glow: "var(--xmas-glow-blue)" },
  { fill: "var(--xmas-fur)", glow: "var(--xmas-glow-gold)" },
] as const;
const DURATIONS = [3.2, 4.1, 3.6, 4.6];
const NEEDLE_COLORS = ["var(--xmas-tree-deep)", "var(--xmas-tree)", "var(--xmas-tree-light)"] as const;
// 평평한 윗변에서 방울을 매다는 자리(0~1)와 색
const BAUBLES = [
  { at: 0.17, fill: "var(--xmas-gold)" },
  { at: 0.39, fill: "var(--xmas-red)" },
  { at: 0.61, fill: "var(--xmas-gold)" },
  { at: 0.83, fill: "var(--xmas-red)" },
];

type GarlandArt = {
  core: string;
  needles: string[][];
  tufts: { x: number; y: number; r: number }[];
  bulbs: { x: number; y: number; tilt: number; index: number }[];
  baubles: { x: number; y: number; fill: string; index: number }[];
  bows: { x: number; y: number }[];
};

// 솔잎 천여 가닥과 전구·방울 자리를 계산한다. 몸체 폭·둥글기가 같으면 다시 계산하지 않도록 useMemo로 부른다.
function garlandArt(width: number, leftRadius: number, rightRadius: number, compact: boolean): GarlandArt {
  const art: GarlandArt = { core: "", needles: [[], [], []], tufts: [], bulbs: [], baubles: [], bows: [] };
  if (width <= 0) return art;

  // 테두리 두께(데스크톱 22px, 모바일 10px)의 가운데쯤을 따라 두른다.
  const inset = compact ? 5.5 : 12;
  const scale = compact ? 0.5 : 1;
  const bulbGap = compact ? 30 : 46;
  const outline = topOutline(width, leftRadius, rightRadius);
  const random = seededRandom(31);
  // 옆면 가까이의 가파른 곳은 비우고, 모서리 곡선의 35% 지점부터 반대쪽 35% 지점까지 두른다.
  const start = outline.flatStart * 0.35;
  const end = outline.length - (outline.length - outline.flatEnd) * 0.35;
  const along = (s: number) => {
    const point = outline.at(s);
    return { x: point.x - point.nx * inset, y: point.y - point.ny * inset, tx: -point.ny, ty: point.nx };
  };

  const corePoints: string[] = [];
  for (let s = start; s <= end; s += 2.5) {
    const { x, y, tx, ty } = along(s);
    corePoints.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    // 몇 자리마다 둥근 솔잎 뭉치를 위아래로 번갈아 깔아 가랜드 윤곽이 몽글몽글해진다.
    if (corePoints.length % 5 === 0) {
      const side = corePoints.length % 10 === 0 ? 1 : -1;
      art.tufts.push({ x: x - ty * side * 3 * scale, y: y + tx * side * 3 * scale, r: (6 + random() * 2) * scale });
    }
    // 한 자리에 솔잎 네 가닥을 가랜드 진행 방향으로 비스듬히 위·아래로 뻗어 깃털처럼 한쪽으로 결이 나게 한다.
    const heading = Math.atan2(ty, tx);
    for (let n = 0; n < 4; n += 1) {
      const side = n % 2 === 0 ? 1 : -1;
      const angle = heading + side * (0.45 + random() * 0.7);
      const length = (6 + random() * 6) * scale;
      const ox = x + (random() - 0.5) * 4 * scale - Math.cos(angle) * 2 * scale;
      const oy = y + (random() - 0.5) * 4 * scale - Math.sin(angle) * 2 * scale;
      const pick = random();
      const color = pick < 0.4 ? 0 : pick < 0.8 ? 1 : 2;
      art.needles[color].push(
        `M${ox.toFixed(1)} ${oy.toFixed(1)} l${(Math.cos(angle) * length).toFixed(1)} ${(Math.sin(angle) * length).toFixed(1)}`,
      );
    }
  }
  art.core = `M${corePoints.join(" L")}`;

  let index = 0;
  for (let s = start + bulbGap * 0.6; s <= end - bulbGap * 0.4; s += bulbGap) {
    const { x, y, tx, ty } = along(s);
    art.bulbs.push({ x, y: y + 2 * scale, tilt: (Math.atan2(ty, tx) * 180) / Math.PI + (index % 2 === 0 ? 14 : -12), index });
    index += 1;
  }

  BAUBLES.forEach((bauble, baubleIndex) => {
    if (compact && baubleIndex % 2 === 0) return;
    const { x, y } = along(outline.flatStart + (outline.flatEnd - outline.flatStart) * bauble.at);
    art.baubles.push({ x, y, fill: bauble.fill, index: baubleIndex });
  });

  const leftEnd = along(start);
  const rightEnd = along(end);
  art.bows.push({ x: leftEnd.x, y: leftEnd.y }, { x: rightEnd.x, y: rightEnd.y });
  return art;
}

function FridgeGarland() {
  const { ref, shape } = useParentShape<HTMLDivElement>();
  const { width, leftRadius, rightRadius, compact } = shape;
  const { core, needles, tufts, bulbs, baubles, bows } = useMemo(
    () => garlandArt(width, leftRadius, rightRadius, compact),
    [width, leftRadius, rightRadius, compact],
  );

  const scale = compact ? 0.5 : 1;
  const bulbScale = compact ? 0.45 : 0.85;
  const top = 24;
  const bottom = Math.max(leftRadius, rightRadius) + 30;
  const bowSize = compact ? 30 : 56;
  const viewBox = `0 ${-top} ${width} ${top + bottom}`;
  const artStyle = { top: -top, height: top + bottom };

  return (
    <Root ref={ref} aria-hidden="true">
      {width > 0 && (
        <>
          <Art viewBox={viewBox} style={artStyle} focusable="false">
            {/* 솔잎 사이가 비어 보이지 않게 짙은 심을 먼저 깔고 솔잎을 짙은 색부터 꽂는다 */}
            <path d={core} fill="none" stroke="var(--xmas-tree-deep)" strokeWidth={14 * scale} strokeLinecap="round" strokeLinejoin="round" />
            {tufts.map(({ x, y, r }, index) => (
              <circle key={index} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(1)} fill="var(--xmas-tree-deep)" />
            ))}
            {needles.map((lines, color) => (
              <path
                key={color}
                d={lines.join(" ")}
                fill="none"
                stroke={NEEDLE_COLORS[color]}
                strokeWidth={compact ? 1.1 : 1.9}
                strokeLinecap="round"
              />
            ))}

            {/* 방울: 솔잎 사이로 짧은 금줄에 매달려 테두리 아래 안쪽 여백까지 내려온다 */}
            {baubles.map(({ x, y, fill, index }) => {
              const r = compact ? 3.4 : 5.6;
              const drop = compact ? 4 : 8;
              return (
                <g key={index}>
                  <path d={`M${x.toFixed(1)} ${y.toFixed(1)} v${drop}`} stroke="var(--xmas-gold-deep)" strokeWidth={compact ? 0.8 : 1.1} />
                  <rect x={x - r * 0.4} y={y + drop - r * 0.2} width={r * 0.8} height={r * 0.5} rx={r * 0.15} fill="var(--xmas-gold-deep)" />
                  <circle cx={x} cy={y + drop + r} r={r} fill={fill} />
                  <circle cx={x - r * 0.35} cy={y + drop + r * 0.65} r={r * 0.3} fill="var(--xmas-fur)" opacity="0.75" />
                </g>
              );
            })}
          </Art>

          {/* 전구 빛은 솔잎과 전구 사이에 HTML 원으로 깐다. SVG 안에서 깜빡이면 가랜드 전체를 매 프레임 다시 칠하므로,
              따로 떼어 opacity만 GPU 합성으로 움직인다. 전구 그림 (0, 10)을 중심으로 반지름 13인 빛을 전구와 같이 돌리고 줄인 자리에 둔다. */}
          {bulbs.map(({ x, y, tilt, index }) => {
            const angle = (tilt * Math.PI) / 180;
            const r = 13 * bulbScale;
            const cx = x - Math.sin(angle) * 10 * bulbScale;
            const cy = y + Math.cos(angle) * 10 * bulbScale;
            return (
              <Glow
                key={index}
                $still={compact ? index % 3 !== 0 : index % 2 !== 0}
                style={{
                  left: cx - r,
                  top: cy - r,
                  width: r * 2,
                  height: r * 2,
                  background: `radial-gradient(closest-side, ${BULBS[index % BULBS.length].glow}, transparent)`,
                  animationDuration: `${DURATIONS[index % DURATIONS.length]}s`,
                  animationDelay: `${(index * 0.71) % 3}s`,
                }}
              />
            );
          })}

          <Art viewBox={viewBox} style={artStyle} focusable="false">
            {bulbs.map(({ x, y, tilt, index }) => (
              <g key={index} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(${bulbScale})`}>
                <rect x="-2.8" y="-0.5" width="5.6" height="5" rx="1.4" fill="var(--xmas-green-deep)" />
                <path d="M-2.6 4.4 C-5.6 6.6 -5.4 14.6 0 16.4 C5.4 14.6 5.6 6.6 2.6 4.4 Z" fill={BULBS[index % BULBS.length].fill} />
                <ellipse cx="-1.5" cy="8.6" rx="1.1" ry="2.4" fill="var(--xmas-fur)" opacity="0.7" />
              </g>
            ))}

            {bows.map(({ x, y }, index) => (
              <RibbonBow key={index} x={x - bowSize / 2} y={y - bowSize * 0.42} width={bowSize} height={bowSize * (60 / 64)} />
            ))}
          </Art>
        </>
      )}
    </Root>
  );
}

export default FridgeGarland;

const twinkle = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
`;

const Root = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 0;
  z-index: 2;
  pointer-events: none;
  user-select: none;
`;

const Art = styled.svg`
  position: absolute;
  left: 0;
  width: 100%;
  overflow: visible;
`;

// 깜빡이는 전구는 데스크톱에서 둘에 하나, 모바일에서 셋에 하나만 두고 나머지는 켜 둔 채로 둔다.
const Glow = styled.span<{ $still: boolean }>`
  position: absolute;
  border-radius: 50%;
  opacity: 0.7;
  ${(props) =>
    !props.$still &&
    css`
      animation: ${twinkle} 3.6s ease-in-out infinite;
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.7;
  }
`;
