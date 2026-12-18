/*
 * 크리스마스 테마의 몽환적인 공기층이다. 화면 위와 가장자리를 감싸는 빛 안개, 하늘 위쪽을 천천히 흐르는 아주 옅은 빛 띠
 * (라이트는 새벽빛 분홍·하늘, 다크는 초록·푸른 오로라), 가장자리에 떠 있는 흐릿한 빛 망울과 엇갈려 반짝이는 빛 가루를 둔다.
 * 페이지 틀(AppLayout) 안에서 z-index -1로 모든 콘텐츠 뒤에 깔려, 패널·재료 카드·글자 위로는 절대 올라오지 않는다.
 * 빛 망울과 빛 가루는 화면 양옆 가장자리에만 두고, 움직임은 transform·opacity만 아주 천천히 쓴다. 움직임 줄이기에서는 멈춘다.
 */
import { css, keyframes } from "@emotion/react";
import styled from "@emotion/styled";

// x·y는 화면 기준 %, size는 px. mobile이 false면 760px 이하에서 감춘다. moving이 false면 제자리에서 빛만 머문다.
const BOKEH = [
  { x: 3, y: 22, size: 120, color: "var(--xmas-bokeh-gold)", mobile: true, moving: true, delay: 0 },
  { x: 8, y: 48, size: 54, color: "var(--xmas-bokeh-pink)", mobile: false, moving: false, delay: 0 },
  { x: 2.5, y: 70, size: 86, color: "var(--xmas-bokeh-sky)", mobile: false, moving: true, delay: 6 },
  { x: 9, y: 12, size: 40, color: "var(--xmas-bokeh-sky)", mobile: false, moving: false, delay: 0 },
  { x: 97, y: 18, size: 104, color: "var(--xmas-bokeh-pink)", mobile: true, moving: true, delay: 3 },
  { x: 92, y: 40, size: 46, color: "var(--xmas-bokeh-gold)", mobile: false, moving: false, delay: 0 },
  { x: 97.5, y: 62, size: 130, color: "var(--xmas-bokeh-sky)", mobile: true, moving: false, delay: 0 },
  { x: 91, y: 80, size: 60, color: "var(--xmas-bokeh-gold)", mobile: false, moving: false, delay: 0 },
];

const DUST = [
  { x: 6, y: 32, size: 7, delay: 0 },
  { x: 11, y: 60, size: 5, delay: 2.6 },
  { x: 94, y: 28, size: 8, delay: 1.3 },
  { x: 89, y: 54, size: 5, delay: 4.2 },
  { x: 96, y: 74, size: 6, delay: 3.4 },
];

// 네 갈래 작은 별(가운데가 원점, 반지름 10)
const STAR = "M0 -10 C1.2 -2.6 2.6 -1.2 10 0 C2.6 1.2 1.2 2.6 0 10 C-1.2 2.6 -2.6 1.2 -10 0 C-2.6 -1.2 -1.2 -2.6 0 -10 Z";

function ChristmasAtmosphere() {
  return (
    <Root aria-hidden="true">
      <Aurora />
      {BOKEH.map((bokeh, index) => (
        <Bokeh
          key={index}
          $mobile={bokeh.mobile}
          $moving={bokeh.moving}
          style={{
            left: `${bokeh.x}%`,
            top: `${bokeh.y}%`,
            width: bokeh.size,
            height: bokeh.size,
            background: `radial-gradient(circle, ${bokeh.color} 0 52%, transparent 70%)`,
            animationDelay: `${bokeh.delay}s`,
          }}
        />
      ))}
      {DUST.map((dust, index) => (
        <Dust
          key={index}
          viewBox="-10 -10 20 20"
          focusable="false"
          style={{ left: `${dust.x}%`, top: `${dust.y}%`, width: dust.size, height: dust.size, animationDelay: `${dust.delay}s` }}
        >
          <path d={STAR} />
        </Dust>
      ))}
    </Root>
  );
}

export default ChristmasAtmosphere;

const drift = keyframes`
  0%, 100% { transform: translateX(-3%) scaleY(1); opacity: 0.75; }
  50% { transform: translateX(3%) scaleY(1.12); opacity: 1; }
`;

const float = keyframes`
  0%, 100% { transform: translate(-50%, -50%); opacity: 0.7; }
  50% { transform: translate(-50%, calc(-50% - 14px)); opacity: 1; }
`;

const twinkle = keyframes`
  0%, 64%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(0.3); }
  78% { opacity: 0.9; transform: translate(-50%, -50%) scale(1); }
`;

// 위는 따뜻한 빛 안개(왼쪽 분홍, 오른쪽 크림), 아래는 하늘빛이 옅게 감싼다. 가운데는 비워 콘텐츠가 깨끗한 바탕 위에 놓인다.
const Root = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
  background:
    radial-gradient(ellipse 60% 42% at 8% 0%, var(--xmas-haze-pink), transparent 70%),
    radial-gradient(ellipse 60% 40% at 92% 0%, var(--xmas-haze-warm), transparent 70%),
    radial-gradient(ellipse 30% 70% at 0% 60%, var(--xmas-haze-warm), transparent 70%),
    radial-gradient(ellipse 30% 70% at 100% 60%, var(--xmas-haze-pink), transparent 70%),
    radial-gradient(ellipse 80% 34% at 50% 100%, var(--xmas-haze-sky), transparent 70%);
`;

// 하늘 위쪽을 비스듬히 가로지르는 아주 옅은 빛 띠. 넓은 타원 그라데이션 둘을 겹쳐 가장자리가 흐릿하다.
const Aurora = styled.div`
  position: absolute;
  left: -10%;
  right: -10%;
  top: 4%;
  height: 34%;
  background:
    radial-gradient(ellipse 38% 30% at 30% 55%, var(--xmas-aurora-1), transparent 72%),
    radial-gradient(ellipse 44% 26% at 64% 40%, var(--xmas-aurora-2), transparent 72%);
  transform-origin: 50% 50%;
  rotate: -4deg;
  animation: ${drift} 26s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Bokeh = styled.span<{ $mobile: boolean; $moving: boolean }>`
  position: absolute;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  opacity: 0.85;
  ${(props) =>
    props.$moving &&
    css`
      animation: ${float} 16s ease-in-out infinite;
    `}

  @media (max-width: 760px) {
    ${(props) => (props.$mobile ? "scale: 0.6;" : "display: none;")}
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Dust = styled.svg`
  position: absolute;
  overflow: visible;
  fill: var(--xmas-gold);
  opacity: 0;
  transform: translate(-50%, -50%);
  animation: ${twinkle} 8s ease-in-out infinite;

  @media (max-width: 760px) {
    &:nth-of-type(2n) {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.7;
  }
`;
