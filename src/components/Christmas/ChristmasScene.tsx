/*
 * 크리스마스 테마를 켰을 때 화면 위에 얹는 장식 묶음이다(AppLayout이 켜져 있을 때만 그린다).
 * 콘텐츠 뒤의 빛 안개·빛 망울(ChristmasAtmosphere), 내리는 눈, 하늘을 나는 산타 썰매, 화면 아래 눈 언덕과 그 위의 눈사람·루돌프·트리·선물을 둔다.
 * 모두 클릭을 막지 않고(pointer-events: none) 화면 읽기에서 빠진다(aria-hidden).
 * 언덕이 본문 끝을 가리지 않도록 AppLayout이 크리스마스일 때 본문 아래 여백을 늘린다.
 */
import styled from "@emotion/styled";
import ChristmasAtmosphere from "./ChristmasAtmosphere";
import ChristmasTree from "./ChristmasTree";
import FlyingSleigh from "./FlyingSleigh";
import GiftStack from "./GiftStack";
import PeekingReindeer from "./PeekingReindeer";
import Snowman from "./Snowman";
import SnowfallCanvas from "./SnowfallCanvas";

// 언덕 세 겹의 윗선(viewBox 1440×100). 아래를 닫은 모양은 hillShape로 만든다. 완만한 곡선 두어 마디로 조용하게 두고,
// 가장 먼 언덕은 더 높이 솟되 옅게 칠해 뒤로 물러나 보이게 한다.
const FAR_RIDGE = "M0 30 C180 8 400 4 600 22 C820 40 1040 6 1240 12 C1340 15 1400 22 1440 26";
const BACK_RIDGE = "M0 44 C240 20 470 24 720 38 C960 52 1200 22 1440 30";
const FRONT_RIDGE = "M0 66 C260 48 520 54 760 64 C1000 74 1240 54 1440 58";

function hillShape(ridge: string) {
  return `${ridge} V100 H0 Z`;
}

function ChristmasScene() {
  return (
    <>
      <ChristmasAtmosphere />
      <SnowfallCanvas />
      <FlyingSleigh />
      <Ground aria-hidden="true">
        <Hill viewBox="0 0 1440 100" preserveAspectRatio="none" focusable="false">
          <path d={hillShape(FAR_RIDGE)} fill="var(--snow-hill-back)" opacity="0.45" />
          <path d={hillShape(BACK_RIDGE)} fill="var(--snow-hill-back)" />
          {/* 앞 언덕이 뒤 언덕에 드리우는 옅은 푸른 그림자. 앞 언덕 윗선을 조금씩 올려 두 번 칠해, 윗선 가까이가 더 짙은 번진 그림자가 된다 */}
          <path d={hillShape(FRONT_RIDGE)} transform="translate(0 -7)" fill="var(--snow-hill-shadow)" opacity="0.5" />
          <path d={hillShape(FRONT_RIDGE)} transform="translate(0 -3)" fill="var(--snow-hill-shadow)" opacity="0.6" />
        </Hill>
        {/* 캐릭터 발밑에 옅은 타원 그림자를 깔아 언덕 위에 서 있는 느낌을 낸다. 앞 언덕이 발과 그림자를 반쯤 덮는다 */}
        <SnowmanShadow />
        <GiftsShadow />
        <TreeShadow />
        <Reindeer />
        <SnowmanArt />
        <Gifts />
        <Tree />
        <Hill viewBox="0 0 1440 100" preserveAspectRatio="none" focusable="false">
          <path d={hillShape(FRONT_RIDGE)} fill="var(--snow-hill-front)" />
        </Hill>
      </Ground>
    </>
  );
}

export default ChristmasScene;

// --ground는 언덕 높이, --edge는 화면 가장자리에서 캐릭터까지의 여백이다. 캐릭터는 앞 언덕에 밑동이 살짝 묻히게 세우고,
// 왼쪽(눈사람·선물)과 오른쪽(트리·고개 내미는 루돌프)에 큰 것 하나, 작은 것 하나씩 같은 여백으로 마주 둔다.
// 높이를 바꾸면 AppLayout의 크리스마스 아래 여백도 맞춘다.
// 내리는 눈(29)과 헤더(30)보다 아래 층이라 헤더 팝오버를 덮지 않는다.
// 아이폰 홈 막대가 있는 화면에서는 언덕을 그만큼 높여 캐릭터가 막대 위에 서게 한다(안전 영역이 없으면 0).
const Ground = styled.div`
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --ground: calc(72px + var(--safe-bottom));
  --edge: max(20px, 3.5%);

  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 28;
  height: calc(172px + var(--safe-bottom));
  pointer-events: none;
  user-select: none;

  @media (max-width: 760px) {
    --ground: calc(42px + var(--safe-bottom));
    --edge: 10px;
    height: calc(96px + var(--safe-bottom));
  }
`;

const Hill = styled.svg`
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: var(--ground);
`;

const SnowmanArt = styled(Snowman)`
  position: absolute;
  left: var(--edge);
  bottom: calc(var(--ground) * 0.36);
  width: 76px;
  height: 95px;

  @media (max-width: 760px) {
    width: 38px;
    height: 48px;
  }
`;

const Reindeer = styled(PeekingReindeer)`
  position: absolute;
  right: calc(var(--edge) + 96px);
  bottom: calc(var(--ground) * 0.36);
  width: 76px;
  height: 78px;

  @media (max-width: 760px) {
    right: calc(var(--edge) + 48px);
    width: 38px;
    height: 39px;
  }
`;

const Tree = styled(ChristmasTree)`
  position: absolute;
  right: var(--edge);
  bottom: calc(var(--ground) * 0.38);
  width: 96px;
  height: 128px;

  @media (max-width: 760px) {
    width: 48px;
    height: 64px;
  }
`;

const Gifts = styled(GiftStack)`
  position: absolute;
  left: calc(var(--edge) + 80px);
  bottom: calc(var(--ground) * 0.4);
  width: 92px;
  height: 58px;

  @media (max-width: 760px) {
    left: calc(var(--edge) + 40px);
    width: 46px;
    height: 29px;
  }
`;

const FootShadow = styled.span`
  position: absolute;
  height: 14px;
  border-radius: 50%;
  background: radial-gradient(closest-side, var(--snow-hill-shadow), transparent);

  @media (max-width: 760px) {
    height: 8px;
  }
`;

const SnowmanShadow = styled(FootShadow)`
  left: calc(var(--edge) + 6px);
  bottom: calc(var(--ground) * 0.36 - 6px);
  width: 64px;

  @media (max-width: 760px) {
    left: calc(var(--edge) + 3px);
    bottom: calc(var(--ground) * 0.36 - 4px);
    width: 32px;
  }
`;

const GiftsShadow = styled(FootShadow)`
  left: calc(var(--edge) + 80px);
  bottom: calc(var(--ground) * 0.4 - 6px);
  width: 92px;

  @media (max-width: 760px) {
    left: calc(var(--edge) + 40px);
    bottom: calc(var(--ground) * 0.4 - 4px);
    width: 46px;
  }
`;

const TreeShadow = styled(FootShadow)`
  right: calc(var(--edge) + 4px);
  bottom: calc(var(--ground) * 0.38 - 6px);
  width: 88px;

  @media (max-width: 760px) {
    right: calc(var(--edge) + 2px);
    bottom: calc(var(--ground) * 0.38 - 4px);
    width: 44px;
  }
`;
