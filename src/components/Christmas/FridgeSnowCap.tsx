/*
 * 크리스마스 테마에서 냉장고 몸체·문 윗변에 소복이 쌓인 눈이다. 부모(몸체·문) 안에 두면 부모 윗변에 붙는다.
 * 부모의 실제 폭과 위 모서리 둥글기를 재서(useParentShape) 안쪽 선을 부모 윤곽과 똑같이 그리고,
 * 바깥 선은 윗변에서 가장 두껍다가 모서리를 따라 내려가며 얇아져 옆면에서 0이 된다. 윗면은 크고 작은 눈 덩어리로 울퉁불퉁하고,
 * 가장자리로 흘러내린 눈 방울과 고드름이 아래로 매달린다. 움직임 줄이기에서는 눈 위 반짝임이 멈춘다.
 */
import { useId, useMemo } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { seededRandom, topOutline, useParentShape } from "./fridgeOutline";

type FridgeSnowCapProps = {
  // body는 몸체(두껍게, 방울·고드름 여럿, 반짝임), door는 문(얇게, 방울 하나)
  variant: "body" | "door";
  // 같은 모양이 반복되지 않게 문마다 다른 씨앗을 준다.
  seed?: number;
  className?: string;
};

type Hang = { at: number; length: number; width: number };

// at은 윗변 평평한 구간에서의 위치(0~1), 길이·폭은 데스크톱 기준이며 모바일은 줄여 쓴다.
// 방울은 몸체 테두리(22px, 모바일 10px) 안에서 끝나 재료 칸에 닿지 않는다.
const DRIPS: Record<FridgeSnowCapProps["variant"], Hang[]> = {
  body: [
    { at: 0.06, length: 11, width: 7 },
    { at: 0.24, length: 7, width: 5.5 },
    { at: 0.47, length: 13, width: 7.5 },
    { at: 0.71, length: 8, width: 6 },
    { at: 0.93, length: 12, width: 7 },
  ],
  door: [{ at: 0.6, length: 9, width: 6 }],
};
const ICICLES: Record<FridgeSnowCapProps["variant"], Hang[]> = {
  body: [
    { at: 0.13, length: 15, width: 5 },
    { at: 0.155, length: 9, width: 4 },
    { at: 0.56, length: 13, width: 5 },
    { at: 0.585, length: 8, width: 4 },
    { at: 0.83, length: 16, width: 5 },
  ],
  door: [{ at: 0.3, length: 10, width: 4 }],
};
const GLINTS = [0.17, 0.39, 0.64, 0.88];

// 위로 솟는 눈 두께(데스크톱·모바일)와 덩어리 크기
const DEPTH = { body: [15, 9], door: [11, 7] } as const;
const STEP = 2;

const SPARKLE = "M0 -4 C0.5 -1 1 -0.5 4 0 C1 0.5 0.5 1 0 4 C-0.5 1 -1 0.5 -4 0 C-1 -0.5 -0.5 -1 0 -4 Z";

function smoothstep(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

type SnowArt = { snow: string; icicles: string; glints: { x: number; y: number; index: number }[] };

// 눈 덮개 윤곽·방울·고드름 경로를 만든다. 부모 폭·둥글기가 같으면 다시 계산하지 않도록 useMemo로 부른다.
function snowArt(
  width: number,
  leftRadius: number,
  rightRadius: number,
  compact: boolean,
  variant: FridgeSnowCapProps["variant"],
  seed: number,
): SnowArt {
  if (width <= 0) return { snow: "", icicles: "", glints: [] };
  const depth = DEPTH[variant][compact ? 1 : 0];
  const scale = compact ? 0.6 : 1;
  let snow = "";
  let icicles = "";
  const glints: SnowArt["glints"] = [];

  const outline = topOutline(width, leftRadius, rightRadius);
  const random = seededRandom(seed);

  // 윗면 덩어리: 길이를 따라 폭이 들쭉날쭉한 반달 모양을 이어 붙인다.
  const lumps: { start: number; width: number; height: number }[] = [];
  for (let s = -random() * 20; s < outline.length; ) {
    const lumpWidth = (22 + random() * 26) * scale;
    lumps.push({ start: s, width: lumpWidth, height: (2.5 + random() * 4.5) * scale });
    s += lumpWidth;
  }
  let lumpIndex = 0;
  const lumpAt = (s: number) => {
    while (lumpIndex < lumps.length - 1 && s > lumps[lumpIndex].start + lumps[lumpIndex].width) lumpIndex += 1;
    const lump = lumps[lumpIndex];
    return lump.height * Math.sin((Math.PI * Math.min(Math.max(s - lump.start, 0), lump.width)) / lump.width);
  };

  // 모서리 곡선 위에서는 옆면 가까이 갈수록 눈이 미끄러져 얇아진다(곡선의 앞 15%는 비우고 85%에서 다 쌓인다).
  const thickness = (s: number) => {
    if (s < outline.flatStart) return depth * smoothstep(0.15, 0.85, s / Math.max(outline.flatStart, 1));
    if (s > outline.flatEnd) {
      const rightArc = outline.length - outline.flatEnd;
      return depth * smoothstep(0.15, 0.85, (outline.length - s) / Math.max(rightArc, 1));
    }
    return depth;
  };

  const outer: string[] = [];
  const inner: string[] = [];
  for (let s = 0; s <= outline.length + STEP; s += STEP) {
    const at = Math.min(s, outline.length);
    const point = outline.at(at);
    const base = thickness(at);
    const lift = base > 0 ? base + lumpAt(at) * (base / depth) : 0;
    outer.push(`${(point.x + point.nx * lift).toFixed(1)} ${(point.y + point.ny * lift).toFixed(1)}`);
    // 안쪽 선은 윤곽보다 0.6px 안으로 넣어 눈과 몸체 사이에 틈이 비치지 않게 한다.
    inner.push(`${(point.x - point.nx * 0.6).toFixed(1)} ${(point.y - point.ny * 0.6).toFixed(1)}`);
  }
  snow = `M${outer.join(" L")} L${inner.reverse().join(" L")} Z`;

  const flatAt = (t: number) => outline.at(outline.flatStart + (outline.flatEnd - outline.flatStart) * t);

  // 흘러내린 눈 방울: 윗변에서 넓게 시작해 목이 살짝 잘록해졌다가 끝이 동그랗게 부푼다.
  const f = (value: number) => value.toFixed(1);
  for (const drip of DRIPS[variant]) {
    if (compact && variant === "door") continue;
    const { x, y } = flatAt(drip.at);
    const r = (drip.width * (compact ? 0.75 : 1)) / 2;
    const length = drip.length * scale;
    const bulb = r * 0.8;
    const end = y + length;
    snow += ` M${f(x - r - 2)} ${f(y - 2)} C${f(x - r)} ${f(y)} ${f(x - r * 0.55)} ${f(y + length * 0.35)} ${f(x - bulb)} ${f(end - bulb)}`;
    snow += ` A${f(bulb)} ${f(bulb)} 0 0 0 ${f(x + bulb)} ${f(end - bulb)}`;
    snow += ` C${f(x + r * 0.55)} ${f(y + length * 0.35)} ${f(x + r)} ${f(y)} ${f(x + r + 2)} ${f(y - 2)} Z`;
  }

  // 고드름: 윗변에서 가늘어지며 살짝 휘어 내려온다.
  for (const icicle of ICICLES[variant]) {
    if (compact && variant === "door") continue;
    const { x, y } = flatAt(icicle.at);
    const half = (icicle.width * scale) / 2;
    const end = y + icicle.length * scale;
    icicles += ` M${(x - half).toFixed(1)} ${(y - 1).toFixed(1)} L${(x + half).toFixed(1)} ${(y - 1).toFixed(1)}`;
    icicles += ` Q${(x + half * 0.3).toFixed(1)} ${(y + (end - y) * 0.55).toFixed(1)} ${(x + 0.4).toFixed(1)} ${end.toFixed(1)}`;
    icicles += ` Q${(x - half * 0.4).toFixed(1)} ${(y + (end - y) * 0.5).toFixed(1)} ${(x - half).toFixed(1)} ${(y - 1).toFixed(1)} Z`;
  }

  if (variant === "body") {
    GLINTS.forEach((t, index) => {
      if (compact && index % 2 === 1) return;
      const s = outline.flatStart + (outline.flatEnd - outline.flatStart) * t;
      glints.push({ x: outline.at(s).x, y: -thickness(s) * 0.55, index });
    });
  }
  return { snow, icicles, glints };
}

function FridgeSnowCap({ variant, seed = 7, className }: FridgeSnowCapProps) {
  const { ref, shape } = useParentShape<HTMLDivElement>();
  const gradientId = `snow-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { width, leftRadius, rightRadius, compact } = shape;
  const depth = DEPTH[variant][compact ? 1 : 0];
  const top = depth + 10;
  const bottom = Math.max(leftRadius, rightRadius) + 24;
  const { snow, icicles, glints } = useMemo(
    () => snowArt(width, leftRadius, rightRadius, compact, variant, seed),
    [width, leftRadius, rightRadius, compact, variant, seed],
  );
  const glintSize = 8 * (compact ? 0.7 : 1);

  return (
    <Root ref={ref} className={className} aria-hidden="true">
      {width > 0 && (
        <>
          <Art
            viewBox={`0 ${-top} ${width} ${top + bottom}`}
            style={{ top: -top, height: top + bottom }}
            focusable="false"
          >
            <defs>
              <linearGradient id={`${gradientId}-ice`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--snow-cap)" />
                <stop offset="1" stopColor="var(--xmas-ice)" />
              </linearGradient>
            </defs>
            {/* 아래로 번진 그림자와 아랫입술 테두리를 먼저 깔고 눈을 얹는다 */}
            <path d={snow} transform="translate(0 2.2)" fill="var(--snow-cap-shadow)" />
            <path d={icicles} transform="translate(0 1.5)" fill="var(--snow-cap-shadow)" />
            <path d={snow} transform="translate(0 1.2)" fill="var(--snow-cap-shade)" />
            <path d={icicles} fill={`url(#${gradientId}-ice)`} stroke="var(--snow-cap-shade)" strokeWidth="0.6" />
            {/* 흰 바탕에서도 눈 덩어리 윤곽이 보이도록 옅은 테두리를 두르고 그 위에 눈을 칠한다 */}
            <path d={snow} fill="none" stroke="var(--snow-cap-shade)" strokeWidth="1.4" strokeLinejoin="round" />
            <path d={snow} fill="var(--snow-cap)" />
          </Art>
          {/* 눈 위 반짝임은 SVG 밖 작은 그림으로 따로 얹는다. SVG 안에서 깜빡이면 눈 덮개 전체를 매 프레임 다시 칠하므로,
              따로 떼어 opacity만 GPU 합성으로 움직인다. */}
          {glints.map(({ x, y, index }) => (
            <Glint
              key={index}
              viewBox="-4 -4 8 8"
              focusable="false"
              $delay={index * 1.7}
              style={{ left: x - glintSize / 2, top: y - glintSize / 2, width: glintSize, height: glintSize }}
            >
              <path d={SPARKLE} />
            </Glint>
          ))}
        </>
      )}
    </Root>
  );
}

export default FridgeSnowCap;

// 눈 위 반짝임은 주기의 대부분 꺼져 있다가 잠깐씩 맺힌다. 넷이 서로 다른 때에 빛나 한꺼번에 깜빡이지 않는다.
const glint = keyframes`
  0%, 70%, 100% { opacity: 0; }
  82% { opacity: 1; }
`;

const Root = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 0;
  z-index: 3;
  pointer-events: none;
  user-select: none;
`;

const Art = styled.svg`
  position: absolute;
  left: 0;
  width: 100%;
  overflow: visible;
`;

const Glint = styled.svg<{ $delay: number }>`
  position: absolute;
  overflow: visible;
  fill: var(--xmas-gold);
  opacity: 0;
  animation: ${glint} 6.8s ease-in-out ${(props) => props.$delay}s infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.85;
  }
`;
