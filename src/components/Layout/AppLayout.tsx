/*
 * 헤더가 있는 화면(냉장고, 식재료 도감, AI 레시피, 장보기 목록, 냉장고 공유, 냉장고 피드)이 함께 쓰는 페이지 틀이다.
 * 상단 헤더 아래에 가운데 정렬된 콘텐츠 폭과 위아래 여백을 정한다.
 */
import styled from "@emotion/styled";
import { Outlet, useMatch } from "react-router";
import room from "../../assets/kitchen/room.webp";
import roomNight from "../../assets/kitchen/room-night.webp";
import { useChristmasStore } from "../../store/christmasStore";
import { useFridgeStore } from "../../store/fridgeStore";
import ChristmasScene from "../Christmas/ChristmasScene";
import AppHeader from "./AppHeader";

function AppLayout() {
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const christmas = useChristmasStore((state) => state.enabled);
  const isFridge = useMatch("/fridge") !== null;

  return (
    <Shell>
      {!christmas && <Backdrop aria-hidden="true" $fridge={isFridge} />}
      <AppHeader />
      <Content>
        {/* 헤더에서 냉장고를 바꾸면 화면을 새로 그려, 각 화면이 바뀐 냉장고의 데이터를 다시 불러오게 한다. */}
        <Outlet key={selectedFridgeId ?? "default"} />
      </Content>
      {christmas && <ChristmasScene />}
    </Shell>
  );
}

export default AppLayout;

// 배경은 틀 바탕과 콘텐츠 사이에만 그린다.
// 냉장고 옆 빛 망울처럼 화면 밖으로 번지는 장식이 가로 스크롤을 만들지 않게 가로로 자른다. hidden은 sticky 헤더를 깨므로 clip을 쓴다.
const Shell = styled.div`
  min-height: 100vh;
  isolation: isolate;
  background: var(--bg-ivory);

  html[data-christmas] & {
    overflow-x: clip;
  }
`;

// 냉장고 바깥에는 주방을 그대로 보여 주고 목록 화면에서는 가장자리에만 옅게 남긴다.
const Backdrop = styled.div<{ $fridge: boolean }>`
  position: fixed;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  background: url(${room}) center / cover no-repeat;
  opacity: ${(props) => (props.$fridge ? 1 : 0.12)};
  transition: opacity 0.42s ease;

  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  &::before {
    background: url(${roomNight}) center / cover no-repeat;
    opacity: 0;
    transition: opacity 0.72s ease;
  }

  html[data-theme="dark"] &::before {
    opacity: 1;
  }

  &::after {
    background: radial-gradient(ellipse at 50% 24%, var(--bg-ivory), transparent 85%);
    opacity: ${(props) => (props.$fridge ? 0.34 : 0.88)};
  }

  @media (prefers-reduced-motion: reduce) {
    &, &::before { transition: none; }
  }
`;

const Content = styled.main`
  width: min(1280px, calc(100% - 64px));
  margin: 0 auto;
  padding: 48px 0 72px;

  @media (max-width: 900px) {
    width: calc(100% - 24px);
    padding: 28px 0 48px;
  }

  /* 크리스마스 장식: 헤더 아래 전구 줄과 그 밑을 나는 썰매 띠가 첫 패널을, 화면 아래 눈 언덕과 트리가 본문 끝을 가리지 않게 그만큼 더 비운다.
     위 여백은 FlyingSleigh의 Track 위치(헤더 높이 + 전구 줄 + 썰매 높이)에 맞춘다. */
  html[data-christmas] & {
    padding-top: 84px;
    padding-bottom: calc(176px + env(safe-area-inset-bottom, 0px));
  }

  @media (max-width: 1210px) {
    html[data-christmas] & {
      padding-top: 80px;
    }
  }

  @media (max-width: 760px) {
    html[data-christmas] & {
      padding-top: 68px;
      padding-bottom: calc(104px + env(safe-area-inset-bottom, 0px));
    }
  }
`;
