/*
 * 루돌프가 끄는 산타 썰매가 헤더 아래 전구 줄 밑의 하늘 띠를 왼쪽에서 오른쪽으로 가로질러 날아가며, 뒤로 옅은 금빛 꼬리를 남긴다.
 * 그 뒤를 연두색 꼬마 괴물(SleighChaser)이 두 팔을 뻗고 하늘을 달려 같은 길로 쫓아오는데, 거의 따라잡았다가 다시 멀어지기를 되풀이한다.
 * 쉬는 틈 없이 계속 날아, 오른쪽 끝으로 빠지면 곧바로 왼쪽에서 다시 들어온다. 탭이 숨겨지면 멈춘다.
 * 움직임 줄이기를 켠 사용자에게는 날리지 않는다.
 */
import { useEffect, useState } from "react";
import { css, keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import SleighChaser from "./SleighChaser";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function FlyingSleigh() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION_QUERY).matches);
  const [hidden, setHidden] = useState(() => document.hidden);

  // 앱을 연 채로 움직임 줄이기 설정을 바꿔도 바로 따른다.
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = () => setReduced(query.matches);
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  if (reduced) return null;

  return (
    <>
      <Track data-paused={hidden} aria-hidden="true">
        <Bob>
          <Trail />
          <SleighArt />
        </Bob>
      </Track>
      {/* 바짝 붙었을 때 괴물이 금빛 꼬리 위에 그려지도록 썰매 뒤(같은 z-index에서 나중)에 둔다 */}
      <ChaseTrack data-paused={hidden} aria-hidden="true">
        <SleighChaser />
      </ChaseTrack>
    </>
  );
}

export default FlyingSleigh;

// 깜빡이는 코 빛을 SVG 안에 두면 썰매 그림 전체를 매 프레임 다시 칠하므로, 같은 viewBox의 SVG 세 겹(루돌프 얼굴까지, 코 빛, 코와 썰매)으로
// 나눠 코 빛 겹만 opacity로 GPU 합성해 움직인다. 코 빛은 썰매·산타와 겹치지 않아 겹 순서를 바꿔도 그림은 같다.
const SLEIGH_VIEW_BOX = "0 0 300 110";

function SleighArt() {
  return (
    <>
      <Layer viewBox={SLEIGH_VIEW_BOX} aria-hidden="true" focusable="false">
        {/* 고삐 */}
        <path d="M128 50 C160 44 190 50 214 58" fill="none" stroke="var(--xmas-gold-deep)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M146 76 C170 74 190 70 206 66" fill="none" stroke="var(--xmas-gold-deep)" strokeWidth="1.6" strokeLinecap="round" />

        {/* 루돌프: 뒷다리·몸통·앞다리 */}
        <g strokeLinecap="round" fill="none" stroke="var(--xmas-reindeer-deep)" strokeWidth="5.5">
          <path d="M209 70 L194 78" />
          <path d="M216 72 L203 84" />
          <path d="M238 70 L254 78" />
          <path d="M232 72 L246 84" />
        </g>
        <g fill="var(--xmas-ink)">
          <circle cx="193" cy="78.5" r="3.2" />
          <circle cx="202" cy="84.5" r="3.2" />
          <circle cx="255" cy="78.5" r="3.2" />
          <circle cx="247" cy="84.5" r="3.2" />
        </g>
        <ellipse cx="203" cy="56" rx="6" ry="4" transform="rotate(-25 203 56)" fill="var(--xmas-reindeer-light)" />
        <ellipse cx="224" cy="63" rx="24" ry="13" fill="var(--xmas-reindeer)" />
        <ellipse cx="226" cy="69" rx="16" ry="5.5" fill="var(--xmas-reindeer-light)" />
        <path d="M238 56 C244 50 248 44 252 40 L262 48 C256 54 250 62 244 68 Z" fill="var(--xmas-reindeer)" />
        {/* 방울 목걸이 */}
        <path d="M241 55 C245 60 251 60 255 55" fill="none" stroke="var(--xmas-red)" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="248" cy="60" r="3" fill="var(--xmas-gold)" />
        {/* 루돌프 머리 */}
        <g fill="none" stroke="var(--xmas-antler)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M251 26 C248 19 244 15 237 13" />
          <path d="M247 19 C243 19 240 17 238 14" />
          <path d="M258 25 C260 17 264 13 270 11" />
          <path d="M262 18 C266 18 269 15 270 12" />
        </g>
        <ellipse cx="246" cy="32" rx="7" ry="3.4" transform="rotate(-28 246 32)" fill="var(--xmas-reindeer)" />
        <ellipse cx="246.5" cy="32" rx="4" ry="1.6" transform="rotate(-28 246.5 32)" fill="var(--xmas-reindeer-light)" />
        <circle cx="258" cy="38" r="13.5" fill="var(--xmas-reindeer)" />
        <ellipse cx="268" cy="44" rx="9" ry="7" fill="var(--xmas-reindeer-light)" />
        <circle cx="259.5" cy="35" r="2.1" fill="var(--xmas-ink)" />
        <circle cx="260.2" cy="34.3" r="0.7" fill="var(--xmas-fur)" />
        <ellipse cx="258" cy="43" rx="2.8" ry="2" fill="var(--xmas-cheek)" opacity="0.8" />
      </Layer>
      <NoseGlow viewBox={SLEIGH_VIEW_BOX} aria-hidden="true" focusable="false">
        <circle cx="276" cy="42" r="10" fill="var(--xmas-nose-glow)" />
      </NoseGlow>
      <Layer viewBox={SLEIGH_VIEW_BOX} aria-hidden="true" focusable="false">
        <circle cx="276" cy="42" r="4.6" fill="var(--xmas-nose)" />
        <circle cx="274.8" cy="40.8" r="1.2" fill="var(--xmas-fur)" opacity="0.8" />

        {/* 썰매 날 */}
        <g fill="none" stroke="var(--xmas-gold-deep)" strokeWidth="3" strokeLinecap="round">
          <path d="M44 97 H140 C150 97 157 91 156 84" />
          <path d="M66 88 V97" />
          <path d="M124 88 V97" />
        </g>

        {/* 선물 자루 */}
        <path d="M44 52 C40 36 50 26 62 26 C74 26 82 36 78 52 Z" fill="var(--xmas-reindeer-light)" />
        <rect x="50" y="20" width="12" height="11" rx="2" fill="var(--xmas-green)" />
        <rect x="54.6" y="20" width="2.8" height="11" fill="var(--xmas-gold)" />
        <rect x="61" y="17" width="11" height="13" rx="2" fill="var(--xmas-gold)" />
        <rect x="65" y="17" width="2.8" height="13" fill="var(--xmas-red)" />

        {/* 산타 */}
        <rect x="80" y="34" width="34" height="30" rx="13" fill="var(--xmas-red)" />
        <path d="M108 44 C116 46 121 48 126 50" fill="none" stroke="var(--xmas-red)" strokeWidth="8" strokeLinecap="round" />
        <rect x="117" y="44.5" width="6" height="9" rx="3" transform="rotate(14 120 49)" fill="var(--xmas-fur)" />
        <circle cx="128" cy="51" r="4.2" fill="var(--xmas-green-deep)" />
        <path d="M84 26 C84 42 91 49 96 49 C101 49 108 42 108 26 C103 31 89 31 84 26 Z" fill="var(--xmas-fur)" />
        <circle cx="96" cy="24" r="11" fill="var(--xmas-skin)" />
        <path d="M84 27 C84 41 91 47 96 47 C101 47 108 41 108 27 C104 32 99 31 96 33 C93 31 88 32 84 27 Z" fill="var(--xmas-fur)" />
        <ellipse cx="92.5" cy="30.5" rx="4.2" ry="2.4" fill="var(--xmas-fur)" />
        <ellipse cx="99.5" cy="30.5" rx="4.2" ry="2.4" fill="var(--xmas-fur)" />
        <circle cx="96" cy="28" r="2.4" fill="var(--xmas-cheek)" />
        <circle cx="91" cy="23.5" r="1.5" fill="var(--xmas-ink)" />
        <circle cx="101" cy="23.5" r="1.5" fill="var(--xmas-ink)" />
        <circle cx="87.5" cy="27" r="2.2" fill="var(--xmas-cheek)" opacity="0.7" />
        <circle cx="104.5" cy="27" r="2.2" fill="var(--xmas-cheek)" opacity="0.7" />
        {/* 산타 모자: 끝은 바람에 뒤로 날린다 */}
        <path d="M85 17 C86 7 94 3 102 5 C108 7 110 12 108 17 Z" fill="var(--xmas-red)" />
        <path d="M90 8 C84 4 76 6 72 13" fill="none" stroke="var(--xmas-red)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="71" cy="15" r="4.4" fill="var(--xmas-fur)" />
        <rect x="82" y="14" width="29" height="6.5" rx="3.25" fill="var(--xmas-fur)" />

        {/* 썰매 몸통(산타 앞을 가린다) */}
        <path d="M44 70 C40 56 44 44 54 44 C62 44 64 52 62 60 L60 60 Z" fill="var(--xmas-red-deep)" />
        <path d="M46 60 H128 C141 60 147 66 147 74 C147 83 139 89 127 89 H60 C51 89 45 82 45 72 Z" fill="var(--xmas-red)" />
        <path d="M141 82 C153 80 159 68 153 59 C149 53 141 56 144 62" fill="none" stroke="var(--xmas-red)" strokeWidth="6" strokeLinecap="round" />
        <rect x="45" y="60" width="98" height="4.5" rx="2.25" fill="var(--xmas-gold)" />
        <path d="M58 76 C70 70 82 82 94 76 C106 70 118 82 130 76" fill="none" stroke="var(--xmas-gold)" strokeWidth="2" strokeLinecap="round" />
        <path d="M118 63 C128 63 136 65 140 70" fill="none" stroke="var(--xmas-fur)" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      </Layer>
    </>
  );
}

// 썰매는 화면 왼쪽 밖(-180px)에서 오른쪽 밖까지 한 바퀴에 (100vw + 310px)를 간다. 끝점은 뒤따르는 괴물까지 화면 밖으로 나간 뒤다.
const fly = keyframes`
  from { transform: translateX(-180px); }
  to { transform: translateX(calc(100vw + 130px)); }
`;

// 괴물은 썰매와 같은 길·같은 주기로 달리되, 마디마다 썰매와의 거리(썰매 왼쪽 끝과 괴물 왼쪽 끝 사이 px)를 달리 두어
// 손끝이 썰매 뒤 끝에 닿을락 말락(데스크톱 약 14px, 390px 약 11px)했다가 썰매 하나 길이(데스크톱 약 101px, 390px 약 80px)만큼
// 벌어지기를 되풀이한다. 처음과 끝 거리가 같아야 한 바퀴가 끊김 없이 이어진다.
// 좁은 화면에서는 애니메이션을 바꾸지 않고 거리 배율(--chase-k)만 줄인다. 이름을 바꾸면 폭이 760px를 넘나들 때(폰 회전 등)
// 괴물 애니메이션만 처음부터 다시 시작해 썰매와 영영 어긋난다.
const CHASE_GAPS: [number, number][] = [
  [0, 90],
  [16, 48],
  [30, 128],
  [47, 45],
  [62, 132],
  [80, 52],
  [100, 90],
];

const chase = keyframes`${CHASE_GAPS.map(
  ([percent, gap]) =>
    `${percent}% { transform: translateX(calc((100vw + 310px) * ${percent / 100} - 180px - ${gap}px * var(--chase-k, 1))); }`,
).join("\n")}`;

const bob = keyframes`
  0%, 100% { transform: translateY(-1px) rotate(-1.5deg); }
  50% { transform: translateY(-6px) rotate(1deg); }
`;

const noseGlow = keyframes`
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
`;

// 헤더 아래 전구 줄과 페이지 제목 사이에 비워 둔 하늘 띠를 난다. 위아래로 흔들려도(최대 6px) 전구와 제목에 닿지 않게
// 데스크톱(헤더 56px)·두 줄 헤더(91px)·휴대폰마다 전구 줄 아래에서 시작하고, AppLayout의 크리스마스 위 여백이 그 아래를 비운다.
// 헤더(z-index 30)보다 한 칸 아래에 두어 헤더 팝오버를 덮지 않는다. 썰매와 괴물이 같은 주기(데스크톱 18초, 휴대폰 14초)로 돈다.
const skyLane = css`
  position: fixed;
  z-index: 29;
  top: 96px;
  left: 0;
  pointer-events: none;
  will-change: transform;
  animation-duration: 18s;
  animation-timing-function: linear;
  animation-iteration-count: infinite;

  /* 탭이 숨겨지면 이동과 안쪽 흔들림·코 빛·괴물 동작까지 모두 멈춘다 */
  &[data-paused="true"],
  &[data-paused="true"] * {
    animation-play-state: paused;
  }

  @media (max-width: 1210px) {
    top: 131px;
  }

  @media (max-width: 760px) {
    top: 124px;
    animation-duration: 14s;
  }

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const Track = styled.div`
  ${skyLane};
  width: 104px;
  height: 38px;
  animation-name: ${fly};

  @media (max-width: 1210px) {
    width: 96px;
    height: 35px;
  }

  @media (max-width: 760px) {
    width: 84px;
    height: 31px;
  }
`;

const ChaseTrack = styled.div`
  ${skyLane};
  width: 48px;
  height: 41px;
  margin-top: -2px;
  animation-name: ${chase};

  @media (max-width: 1210px) {
    width: 44px;
    height: 37px;
  }

  @media (max-width: 760px) {
    width: 38px;
    height: 32px;
    --chase-k: 0.78;
  }
`;

const Bob = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  animation: ${bob} 1.8s ease-in-out infinite;
`;

const shimmer = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 0.8; }
`;

// 썰매 날 높이에서 뒤로 짧게 옅어지는 금빛 꼬리와 그 위의 작은 반짝이 셋. 바짝 쫓는 괴물 손끝과 이어져 밧줄처럼 보이지 않게
// 짧게 두고, 반짝이는 썰매 쪽 절반에만 찍어 괴물 쪽 끝은 투명하게 사라진다.
const Trail = styled.span`
  position: absolute;
  right: 86%;
  top: 74%;
  width: 16%;
  height: 8px;
  margin-top: -4px;
  background:
    radial-gradient(circle, var(--xmas-gold) 0 1.1px, transparent 1.7px) 66% 0 / 6px 6px no-repeat,
    radial-gradient(circle, var(--xmas-gold) 0 1.3px, transparent 1.9px) 98% 100% / 6px 6px no-repeat,
    radial-gradient(circle, var(--xmas-gold) 0 0.9px, transparent 1.5px) 52% 100% / 6px 6px no-repeat,
    linear-gradient(90deg, transparent 40%, var(--xmas-glow-gold)) 0 50% / 100% 2px no-repeat;
  border-radius: 999px;
  animation: ${shimmer} 1.4s ease-in-out infinite;
`;

const Layer = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

const NoseGlow = styled(Layer)`
  animation: ${noseGlow} 0.9s ease-in-out infinite;
`;
