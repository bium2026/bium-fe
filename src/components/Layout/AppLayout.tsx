/*
 * 헤더가 있는 화면(냉장고, 식재료 도감, AI 레시피, 장보기 목록, 냉장고 공유, 냉장고 피드)이 함께 쓰는 페이지 틀이다.
 * 상단 헤더 아래에 가운데 정렬된 콘텐츠 폭과 위아래 여백을 정한다.
 */
import styled from "@emotion/styled";
import { Outlet } from "react-router";
import { useChristmasStore } from "../../store/christmasStore";
import { useFridgeStore } from "../../store/fridgeStore";
import ChristmasScene from "../Christmas/ChristmasScene";
import AppHeader from "./AppHeader";

function AppLayout() {
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const christmas = useChristmasStore((state) => state.enabled);

  return (
    <Shell>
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

// 크리스마스에는 틀을 쌓임 맥락으로 만들어, 콘텐츠 뒤(z-index -1)에 까는 빛 안개(ChristmasAtmosphere)가 틀 바탕 위·콘텐츠 아래에 그려지게 한다.
// 냉장고 옆 빛 망울처럼 화면 밖으로 번지는 장식이 가로 스크롤을 만들지 않게 가로로 자른다. hidden은 sticky 헤더를 깨므로 clip을 쓴다.
const Shell = styled.div`
  min-height: 100vh;
  background: var(--bg);

  html[data-christmas] & {
    isolation: isolate;
    overflow-x: clip;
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
