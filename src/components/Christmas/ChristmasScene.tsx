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

// 언덕 세 겹의 윗선(viewBox 1440×120). 아래를 닫은 모양은 hillShape로 만든다.
const BACK_RIDGE = "M0 54 C170 22 340 28 520 46 C700 64 860 24 1040 30 C1220 36 1340 14 1440 34";
const MID_RIDGE = "M0 70 C200 48 380 56 560 68 C740 80 900 54 1080 56 C1260 58 1360 46 1440 54";
const FRONT_RIDGE = "M0 82 C160 64 300 68 460 82 C640 98 800 74 980 76 C1160 78 1300 62 1440 70";

function hillShape(ridge: string) {
  return `${ridge} V120 H0 Z`;
}

// 앞 언덕이 바로 뒤 언덕에 드리우는 그림자. 윗선을 조금 올려 칠한 띠로, 앞 언덕에 가려지고 윗선 위로만 보인다.
function HillShadow({ ridge }: { ridge: string }) {
  return <path d={hillShape(ridge)} transform="translate(0 -7)" fill="var(--snow-hill-shadow)" />;
}

// 언덕 한 겹. 눈 면 위에 윗선 그늘을 긋는다.
function HillLayer({ ridge, fill }: { ridge: string; fill: string }) {
  return (
    <>
      <path d={hillShape(ridge)} fill={fill} />
      <path
        d={ridge}
        fill="none"
        stroke="var(--snow-cap-shade)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

function ChristmasScene() {
  return (
    <>
      <SnowfallCanvas />
      <FlyingSleigh />
      <Ground aria-hidden="true">
        <Hill viewBox="0 0 1440 120" preserveAspectRatio="none" focusable="false">
          <path d={hillShape(BACK_RIDGE)} fill="var(--snow-hill-back)" />
          <HillShadow ridge={MID_RIDGE} />
          <HillLayer ridge={MID_RIDGE} fill="var(--snow-hill-mid)" />
          {/* 캐릭터 위에 그늘이 지지 않게 앞 언덕 그림자는 캐릭터보다 먼저 그린다 */}
          <HillShadow ridge={FRONT_RIDGE} />
        </Hill>
        <Reindeer />
        <SnowmanArt />
        <Tree />
        <Gifts />
        <Hill viewBox="0 0 1440 120" preserveAspectRatio="none" focusable="false">
          <HillLayer ridge={FRONT_RIDGE} fill="var(--snow-hill-front)" />
        </Hill>
      </Ground>
    </>
  );
}

export default ChristmasScene;

// --ground는 언덕 높이다. 캐릭터는 앞 언덕에 밑동이 살짝 묻히게 세운다.
// 데스크톱은 캐릭터를 크게, 760px 이하는 작게 둔다. 높이를 바꾸면 AppLayout의 크리스마스 아래 여백도 맞춘다.
// 내리는 눈(29)과 헤더(30)보다 아래 층이라 헤더 팝오버를 덮지 않는다.
// 아이폰 홈 막대가 있는 화면에서는 언덕을 그만큼 높여 캐릭터가 막대 위에 서게 한다(안전 영역이 없으면 0).
const Ground = styled.div`
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --ground: calc(88px + var(--safe-bottom));

  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 28;
  height: calc(210px + var(--safe-bottom));
  pointer-events: none;
  user-select: none;

  @media (max-width: 760px) {
    --ground: calc(46px + var(--safe-bottom));
    height: calc(100px + var(--safe-bottom));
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
  width: 92px;
  height: 95px;

  @media (max-width: 760px) {
    width: 42px;
    height: 43px;
  }
`;

const SnowmanArt = styled(Snowman)`
  position: absolute;
  left: calc(max(12px, 2.5%) + 104px);
  bottom: calc(var(--ground) * 0.3);
  width: 90px;
  height: 112px;

  @media (max-width: 760px) {
    left: calc(max(12px, 2.5%) + 46px);
    bottom: calc(var(--ground) * 0.33);
    width: 40px;
    height: 50px;
  }
`;

const Tree = styled(ChristmasTree)`
  position: absolute;
  right: max(12px, 2.5%);
  bottom: calc(var(--ground) * 0.34);
  width: 120px;
  height: 160px;

  @media (max-width: 760px) {
    bottom: calc(var(--ground) * 0.36);
    width: 52px;
    height: 70px;
  }
`;

const Gifts = styled(GiftStack)`
  position: absolute;
  right: calc(max(12px, 2.5%) + 106px);
  bottom: calc(var(--ground) * 0.38);
  width: 124px;
  height: 78px;

  @media (max-width: 760px) {
    right: calc(max(12px, 2.5%) + 44px);
    bottom: calc(var(--ground) * 0.34);
    width: 54px;
    height: 34px;
  }
`;
