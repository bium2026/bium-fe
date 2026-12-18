/*
 * 크리스마스 테마에서 냉장고 둘레에 맺히는 금빛 반짝임과, 냉장고 뒤로 번지는 따뜻한 빛 망울(보케)이다.
 * 냉장고 보드(Shell) 안에 두면 보드 크기에 맞춰 퍼지고, 모두 냉장고 테두리 바깥(문 위 빈 곳, 손잡이 옆, 다리 옆)에 놓여 재료 칸을 가리지 않는다.
 * 반짝임은 주기의 대부분 꺼져 있다가 하나씩 어긋나게 맺히고(움직임 줄이기에서는 멈춘다), 빛 망울은 움직이지 않는다(모바일에서는 감춘다).
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

type FridgeSparklesProps = {
  className?: string;
};

// 네 갈래 반짝임(가운데가 원점, 반지름 10)
const SPARKLE = "M0 -10 C1.2 -2.6 2.6 -1.2 10 0 C2.6 1.2 1.2 2.6 0 10 C-1.2 2.6 -2.6 1.2 -10 0 C-2.6 -1.2 -1.2 -2.6 0 -10 Z";

// x·y는 보드 기준 %, size는 px, mobile이 false면 760px 이하에서 감춘다.
const SPARKLES = [
  { x: 4, y: 3, size: 14, delay: 0, mobile: true },
  { x: 25.5, y: 1, size: 9, delay: 2.3, mobile: false },
  { x: 74.5, y: 1.5, size: 11, delay: 4.1, mobile: false },
  { x: 96, y: 4, size: 13, delay: 1.2, mobile: true },
  { x: 0.5, y: 86, size: 10, delay: 3.2, mobile: false },
  { x: 99.5, y: 80, size: 12, delay: 5.4, mobile: false },
  { x: 8, y: 99, size: 9, delay: 6.3, mobile: true },
];

// 냉장고 뒤로 은은히 번지는 큰 빛 망울. 움직이지 않고 머문다.
// 가운데를 보드 안(0~100%)에 두어 보드 밖으로 덜 삐져나오게 한다. 남는 부분은 AppLayout이 가로로 잘라 가로 스크롤이 생기지 않는다.
const BOKEH = [
  { x: 0, y: 26, size: 220, glow: "var(--xmas-bokeh-gold)" },
  { x: 99, y: 40, size: 210, glow: "var(--xmas-bokeh-pink)" },
  { x: 50, y: 90, size: 300, glow: "var(--xmas-bokeh-sky)" },
];

function FridgeSparkles({ className }: FridgeSparklesProps) {
  return (
    <Root className={className} aria-hidden="true">
      {BOKEH.map((bokeh, index) => (
        <Bokeh
          key={index}
          style={{
            left: `${bokeh.x}%`,
            top: `${bokeh.y}%`,
            width: bokeh.size,
            height: bokeh.size,
            background: `radial-gradient(circle, ${bokeh.glow} 0%, transparent 70%)`,
          }}
        />
      ))}
      {SPARKLES.map((sparkle, index) => (
        <Sparkle
          key={index}
          $mobile={sparkle.mobile}
          viewBox="-10 -10 20 20"
          focusable="false"
          style={{
            left: `${sparkle.x}%`,
            top: `${sparkle.y}%`,
            width: sparkle.size,
            height: sparkle.size,
            animationDelay: `${sparkle.delay}s`,
          }}
        >
          <path d={SPARKLE} />
        </Sparkle>
      ))}
    </Root>
  );
}

export default FridgeSparkles;

// 7.2초 중 잠깐만 커지며 빛나서, 여러 개가 한꺼번에 반짝이지 않는다.
const twinkle = keyframes`
  0%, 62%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(0.4) rotate(0deg); }
  76% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(20deg); }
`;

const Root = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  user-select: none;
`;

// 보드(FridgeBoard의 Shell, isolation: isolate) 안에서 냉장고 뒤에 깐다. z-index -2는 Shell이 쌓임 맥락을 만들어 줄 때만
// 보드 바탕 위·냉장고 아래에 머무르므로, Shell의 isolation을 없애면 빛 망울이 페이지 바탕 뒤로 숨는다.
const Bokeh = styled.span`
  position: absolute;
  z-index: -2;
  border-radius: 50%;
  transform: translate(-50%, -50%);

  @media (max-width: 760px) {
    display: none;
  }
`;

const Sparkle = styled.svg<{ $mobile: boolean }>`
  position: absolute;
  z-index: 4;
  overflow: visible;
  fill: var(--xmas-gold);
  filter: drop-shadow(0 0 3px var(--xmas-glow-gold));
  opacity: 0;
  transform: translate(-50%, -50%);
  animation: ${twinkle} 7.2s ease-in-out infinite;

  @media (max-width: 760px) {
    ${(props) => (props.$mobile ? "" : "display: none;")}
    scale: 0.7;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.8;
  }
`;
