import { useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ArrowLeft, ArrowRight } from "lucide-react";
import fridge from "../../assets/kitchen/fridge.webp";
import market from "../../assets/kitchen/market.webp";
import recipe from "../../assets/kitchen/recipe.webp";

const scenes = [
  { image: fridge, title: "내 냉장고를 한눈에", detail: "재료가 어디에 있는지, 언제까지 먹어야 하는지 확인해요." },
  { image: market, title: "필요한 만큼만 장보기", detail: "식재료 도감에서 필요한 재료를 골라 장보기 목록에 담아요." },
  { image: recipe, title: "남은 재료로 맛있는 한 끼", detail: "냉장고에 있는 재료로 만들 수 있는 AI 레시피를 추천받아요." },
];

function KitchenScenes() {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const scene = scenes[index];

  function step(direction: number) {
    setIndex((current) => (current + direction + scenes.length) % scenes.length);
  }

  return (
    <Stage
      aria-label="Bium 기능 소개"
      onPointerDown={(event) => {
        if (event.pointerType === "touch" && event.isPrimary) startX.current = event.clientX;
      }}
      onPointerCancel={() => {
        startX.current = null;
      }}
      onPointerUp={(event) => {
        if (!event.isPrimary || startX.current === null) return;
        const distance = event.clientX - startX.current;
        startX.current = null;
        if (Math.abs(distance) > 48) step(distance < 0 ? 1 : -1);
      }}
    >
      {scenes.map((item, i) => (
        <Still
          key={item.image}
          src={item.image}
          alt=""
          draggable={false}
          fetchPriority={i === 0 ? "high" : "low"}
          $active={index === i}
        />
      ))}
      <Sunlight aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 98}%`, top: `${(i * 19) % 71 + 6}%`, animationDelay: `${i * 0.08}s` }} />
        ))}
      </Sunlight>
      <Caption aria-live="polite" aria-atomic="true">
        <div key={index}>
          <strong>{scene.title}</strong>
          <p>{scene.detail}</p>
        </div>
      </Caption>
      <Controls>
        <Positions>
          {scenes.map((item, i) => (
            <Position
              key={item.image}
              type="button"
              aria-label={`${item.title} 장면 보기`}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            />
          ))}
        </Positions>
        <Arrow type="button" aria-label="이전 장면" onClick={() => step(-1)}>
          <ArrowLeft size={20} aria-hidden="true" />
        </Arrow>
        <Arrow type="button" aria-label="다음 장면" onClick={() => step(1)}>
          <ArrowRight size={20} aria-hidden="true" />
        </Arrow>
      </Controls>
    </Stage>
  );
}

export default KitchenScenes;

const Stage = styled.section`
  position: sticky;
  top: 20px;
  height: calc(100svh - 40px);
  min-height: 480px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 32px;
  background: var(--kitchen-shade);
  color: var(--kitchen-caption);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 20px;
  padding: clamp(28px, 3.6vw, 64px);
  touch-action: pan-y pinch-zoom;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(to top,
      color-mix(in srgb, var(--kitchen-shade) 86%, transparent),
      color-mix(in srgb, var(--kitchen-shade) 55%, transparent) 16%, transparent 42%);
    pointer-events: none;
  }

  button:focus-visible {
    outline-color: currentColor;
  }

  @media (max-width: 760px) {
    position: relative;
    top: auto;
    height: clamp(230px, 37svh, 380px);
    min-height: 0;
    border-radius: 24px;
    padding: 16px 20px;
    gap: 0;
  }
`;

const Still = styled.img<{ $active: boolean }>`
  position: absolute;
  inset: 0;
  z-index: -3;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 55% 40%;
  opacity: ${(props) => (props.$active ? 1 : 0)};
  transition: opacity 0.6s ease;

  @media (max-width: 760px) {
    &:first-of-type { object-position: 55% 62%; }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const drift = keyframes`
  from { transform: translate3d(-8px, 28px, -80px); }
  25%, 65% { opacity: 0.84; }
  to { transform: translate3d(22px, -36px, 100px); }
`;

// 햇빛 속 먼지만 잠깐 띄우고, 입력하는 동안 장면은 가만히 둔다.
const Sunlight = styled.div`
  position: absolute;
  inset: 0;
  z-index: -2;
  perspective: 460px;
  pointer-events: none;

  i {
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
    box-shadow: 0 0 8px 2px var(--fridge-gold-light);
    opacity: 0;
    animation: ${drift} 3.6s ease-in-out;
  }

  i:nth-of-type(3n) {
    filter: blur(2px);
    width: 8px;
    height: 8px;
  }

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const reveal = keyframes`
  from { opacity: 0; transform: translateY(12px); }
`;

const Caption = styled.div`
  word-break: keep-all;
  text-shadow: 0 2px 10px var(--scrim);

  strong {
    font-size: clamp(28px, 2.65vw, 46px);
    font-weight: 750;
    letter-spacing: -0.04em;
  }

  p {
    margin-top: 10px;
    font-size: clamp(15px, 1.2vw, 20px);
    font-weight: 480;
    line-height: 1.5;
    letter-spacing: -0.02em;
  }

  @media (prefers-reduced-motion: no-preference) {
    > div { animation: ${reveal} 0.52s ease-out; }
  }

  @media (max-width: 760px) {
    strong { font-size: clamp(17px, 5.3vw, 22px); }
    p { display: none; }
  }
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  @media (max-width: 760px) {
    margin-top: 4px;
    margin-bottom: -4px;
  }
`;

const Positions = styled.div`
  margin-right: auto;
  display: flex;
  align-items: center;
  margin-left: -8px;
`;

const Position = styled.button`
  padding: 0 8px;
  height: 36px;
  display: grid;
  place-items: center;
  background: transparent;
  border: 0;
  cursor: pointer;

  &::before {
    content: "";
    width: 9px;
    height: 9px;
    border-radius: 999px;
    background: currentColor;
    opacity: 0.55;
  }

  &[aria-pressed="true"]::before {
    width: 32px;
    opacity: 1;
  }
`;

const Arrow = styled.button`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  background: color-mix(in srgb, currentColor 14%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 46%, transparent);
  backdrop-filter: blur(12px);
  border-radius: 50%;
  cursor: pointer;

  &:hover {
    background: color-mix(in srgb, currentColor 30%, transparent);
  }

  @media (max-width: 760px) {
    width: 36px;
    height: 36px;
  }
`;
