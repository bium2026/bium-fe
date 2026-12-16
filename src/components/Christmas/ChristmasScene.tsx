/*
 * 크리스마스 테마를 켰을 때 화면 위에 얹는 장식 묶음이다(AppLayout이 켜져 있을 때만 그린다).
 * 내리는 눈, 하늘을 나는 산타 썰매, 화면 아래 눈 언덕과 그 위의 눈사람·루돌프·트리·선물을 둔다.
 * 모두 클릭을 막지 않고(pointer-events: none) 화면 읽기에서 빠진다(aria-hidden).
 * 언덕이 본문 끝을 가리지 않도록 AppLayout이 크리스마스일 때 본문 아래 여백을 늘린다.
 */
import styled from "@emotion/styled";
import ChristmasTree from "./ChristmasTree";
import FlyingSleigh from "./FlyingSleigh";
import GiftStack from "./GiftStack";
import PeekingReindeer from "./PeekingReindeer";
import Snowman from "./Snowman";
import SnowfallCanvas from "./SnowfallCanvas";

function ChristmasScene() {
  return (
    <>
      <SnowfallCanvas />
      <FlyingSleigh />
      <Ground aria-hidden="true">
        <Hill viewBox="0 0 1440 120" preserveAspectRatio="none" focusable="false">
          <path
            d="M0 58 C170 24 340 30 520 50 C700 70 860 28 1040 34 C1220 40 1340 18 1440 38 V120 H0 Z"
            fill="var(--snow-hill-back)"
          />
        </Hill>
        <Reindeer />
        <SnowmanArt />
        <Tree />
        <Gifts />
        <Hill viewBox="0 0 1440 120" preserveAspectRatio="none" focusable="false">
          <path
            d="M0 76 C160 58 300 62 460 76 C640 92 800 68 980 70 C1160 72 1300 56 1440 64 V120 H0 Z"
            fill="var(--snow-hill-front)"
          />
          <path
            d="M0 76 C160 58 300 62 460 76 C640 92 800 68 980 70 C1160 72 1300 56 1440 64"
            fill="none"
            stroke="var(--snow-cap-shade)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </Hill>
      </Ground>
    </>
  );
}

export default ChristmasScene;

// --ground는 언덕 높이다. 캐릭터는 앞 언덕에 밑동이 살짝 묻히게 세운다.
const Ground = styled.div`
  --ground: 80px;

  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 34;
  height: 150px;
  pointer-events: none;
  user-select: none;

  @media (max-width: 760px) {
    --ground: 46px;
    height: 100px;
  }
`;

const Hill = styled.svg`
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: var(--ground);
`;

const Reindeer = styled(PeekingReindeer)`
  position: absolute;
  left: max(12px, 2.5%);
  bottom: calc(var(--ground) * 0.3);
  width: 66px;
  height: 68px;

  @media (max-width: 760px) {
    width: 42px;
    height: 43px;
  }
`;

const SnowmanArt = styled(Snowman)`
  position: absolute;
  left: calc(max(12px, 2.5%) + 76px);
  bottom: calc(var(--ground) * 0.33);
  width: 64px;
  height: 80px;

  @media (max-width: 760px) {
    left: calc(max(12px, 2.5%) + 46px);
    width: 40px;
    height: 50px;
  }
`;

const Tree = styled(ChristmasTree)`
  position: absolute;
  right: max(12px, 2.5%);
  bottom: calc(var(--ground) * 0.36);
  width: 84px;
  height: 112px;

  @media (max-width: 760px) {
    width: 52px;
    height: 70px;
  }
`;

const Gifts = styled(GiftStack)`
  position: absolute;
  right: calc(max(12px, 2.5%) + 74px);
  bottom: calc(var(--ground) * 0.34);
  width: 88px;
  height: 55px;

  @media (max-width: 760px) {
    right: calc(max(12px, 2.5%) + 44px);
    width: 54px;
    height: 34px;
  }
`;
