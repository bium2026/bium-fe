/*
 * 산타 썰매를 잡으러 하늘을 달려오는 연두색 장난꾸러기 꼬마 괴물이다. 동글동글한 한 덩어리 몸에 작은 뿔 둘, 큰 눈과
 * 송곳니 두 개가 보이게 벌린 입을 하고, 두 팔을 산타 쪽으로 쭉 뻗어 손톱을 꼼지락거리며 눈구름을 박차고 뛴다.
 * 무섭지 않게 둥글고 볼이 발그레하게 그린다.
 * 하늘을 가로지르는 이동은 FlyingSleigh의 ChaseTrack이 맡고(썰매와 같은 길, 거리가 줄었다 늘었다 한다),
 * 여기서는 앞으로 기운 몸이 통통 튀고, 두 다리가 번갈아 구르고, 손이 오므렸다 펴지는 달리기 동작만 그린다.
 * 움직이는 조각마다 같은 viewBox의 SVG 겹으로 나눠 겹 자체를 움직인다(SVG 안쪽 요소의 애니메이션은 그림 전체를 다시 칠한다).
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

const VIEW_BOX = "0 0 130 110";

// viewBox 좌표를 겹(그림 상자) 안의 백분율로 바꿔 transform-origin에 쓴다. 그림 상자는 viewBox와 비율이 거의 같아(차이 0.2px 안쪽) 그대로 맞는다.
function origin(x: number, y: number) {
  return `${(x / 130) * 100}% ${(y / 110) * 100}%`;
}

const PUFFS = [
  { cx: 40, cy: 96, r: 6, delay: 0 },
  { cx: 26, cy: 93, r: 4.6, delay: -0.2 },
  { cx: 14, cy: 98, r: 3.4, delay: -0.4 },
];

// 손톱 셋. 손 가운데(hx, hy)를 기준으로 오므렸다 편다.
function Claws({ hx, hy, delay, paths }: { hx: number; hy: number; delay?: number; paths: string[] }) {
  return (
    <Grab viewBox={VIEW_BOX} focusable="false" $delay={delay} style={{ transformOrigin: origin(hx, hy) }}>
      <g fill="var(--xmas-fur)" stroke="var(--xmas-monster-deep)" strokeWidth="0.8" strokeLinejoin="round">
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </Grab>
  );
}

// 움직이는 조각(눈구름, 다리, 팔, 손톱)을 SVG 안에서 움직이면 괴물 그림 전체를 매 프레임 다시 칠하므로,
// 같은 viewBox의 SVG를 조각마다 한 겹씩 쌓아 겹 자체를 transform·opacity로 GPU 합성해 움직인다. 겹 순서가 곧 그리는 순서다.
function SleighChaser() {
  return (
    <Chaser aria-hidden="true">
      {/* 발이 박차고 간 자리에 퍽퍽 피어나는 작은 눈구름 */}
      {PUFFS.map(({ cx, cy, r, delay }) => (
        <Puff key={cx} viewBox={VIEW_BOX} focusable="false" $delay={delay} style={{ transformOrigin: origin(cx, cy) }}>
          <circle cx={cx} cy={cy} r={r} fill="var(--snow)" stroke="var(--snow-edge)" strokeWidth="1" />
        </Puff>
      ))}

      {/* 뒷다리(몸 뒤) */}
      <Leg viewBox={VIEW_BOX} focusable="false" $delay={-0.25} style={{ transformOrigin: origin(62, 66) }}>
        <path d="M62 66 L62 86" stroke="var(--xmas-monster-deep)" strokeWidth="8.5" strokeLinecap="round" />
        <ellipse cx="66" cy="89" rx="6.4" ry="3.8" fill="var(--xmas-monster-deep)" />
      </Leg>

      {/* 뒤쪽 팔: 산타 쪽으로 쭉 뻗어 손톱을 벌렸다 오므린다 */}
      <Reach $delay={-0.25} style={{ transformOrigin: origin(80, 52) }}>
        <Layer viewBox={VIEW_BOX} focusable="false">
          <path d="M80 52 C92 48 102 44 110 41" fill="none" stroke="var(--xmas-monster-deep)" strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="111" cy="40" r="3.9" fill="var(--xmas-monster-deep)" />
        </Layer>
        <Claws
          hx={111}
          hy={40}
          delay={-0.18}
          paths={["M113.5 36.5 L118 33.5 L115.5 38.5 Z", "M115 39.5 L120.5 39 L115.5 42 Z", "M113.5 42.6 L117.5 45.8 L112.5 44.8 Z"]}
        />
      </Reach>

      <Layer viewBox={VIEW_BOX} focusable="false">
        {/* 작은 뿔 둘 */}
        <path d="M56 31 C53.5 26 53.5 21 56 17 C59.5 20 62.5 24 63.5 29 Z" fill="var(--xmas-reindeer-light)" />
        <path d="M74 28.5 C75 23.5 78 19.5 82.5 17.5 C83 22.5 82 26.5 80.5 30.5 Z" fill="var(--xmas-reindeer-light)" />

        {/* 몸: 머리와 몸이 한 덩어리인 동그란 몸, 밝은 배, 등의 짙은 점무늬 */}
        <ellipse cx="68" cy="48" rx="21" ry="22" fill="var(--xmas-monster)" />
        <ellipse cx="70" cy="60" rx="12" ry="8" fill="var(--xmas-monster-light)" />
        <g fill="var(--xmas-monster-deep)" opacity="0.7">
          <circle cx="52" cy="42" r="3" />
          <circle cx="54.5" cy="55" r="2.2" />
          <circle cx="58" cy="31.5" r="1.8" />
        </g>

        {/* 큰 눈: 산타를 똑바로 바라보며 한쪽 눈썹을 치켜올렸다 */}
        <circle cx="70" cy="39" r="5.6" fill="var(--xmas-fur)" />
        <circle cx="82" cy="40" r="4.8" fill="var(--xmas-fur)" />
        <circle cx="72" cy="39.4" r="2.6" fill="var(--xmas-ink)" />
        <circle cx="83.6" cy="40.4" r="2.3" fill="var(--xmas-ink)" />
        <circle cx="72.9" cy="38.4" r="0.85" fill="var(--xmas-fur)" />
        <circle cx="84.4" cy="39.5" r="0.75" fill="var(--xmas-fur)" />
        <g fill="none" stroke="var(--xmas-monster-deep)" strokeWidth="2.1" strokeLinecap="round">
          <path d="M65 31 C68 28.5 72 28.5 75 30.5" />
          <path d="M79.5 33.5 C81.5 32.5 84.5 32.5 86.5 33.5" />
        </g>

        {/* 신나서 크게 벌린 입, 삐죽 나온 송곳니 둘, 발그레한 볼 */}
        <path d="M70 50 C75 52 83 51 88 47 C89 56 83 62 77 61 C72 60 70 55 70 50 Z" fill="var(--xmas-red-deep)" />
        <path d="M75 58 C77 56 81 56 84 57.5 C82 60.5 77 60.8 75 58 Z" fill="var(--xmas-cheek)" />
        <g fill="var(--xmas-fur)">
          <path d="M73.8 50.8 L77.8 51.6 L75.4 55 Z" />
          <path d="M83.4 50.4 L87.4 48.4 L86.2 52.8 Z" />
        </g>
        <ellipse cx="62.5" cy="48.5" rx="3.3" ry="2.1" fill="var(--xmas-cheek)" opacity="0.7" />
      </Layer>

      {/* 앞다리(몸 앞) */}
      <Leg viewBox={VIEW_BOX} focusable="false" style={{ transformOrigin: origin(72, 68) }}>
        <path d="M72 68 L72 88" stroke="var(--xmas-monster)" strokeWidth="8.5" strokeLinecap="round" />
        <ellipse cx="76" cy="91" rx="6.4" ry="3.8" fill="var(--xmas-monster)" />
        <g fill="var(--xmas-fur)" stroke="var(--xmas-monster-deep)" strokeWidth="0.7" strokeLinejoin="round">
          <path d="M80.5 88.6 L85 88.4 L81.6 91 Z" />
          <path d="M81 91.6 L85.2 93 L80.4 93.6 Z" />
        </g>
      </Leg>

      {/* 앞쪽 팔 */}
      <Reach style={{ transformOrigin: origin(84, 58) }}>
        <Layer viewBox={VIEW_BOX} focusable="false">
          <path d="M84 58 C96 57 106 55 114 52" fill="none" stroke="var(--xmas-monster)" strokeWidth="7" strokeLinecap="round" />
          <circle cx="116" cy="51" r="4.5" fill="var(--xmas-monster)" />
        </Layer>
        <Claws
          hx={116}
          hy={51}
          paths={["M118.5 46.5 L123 43.5 L120.5 48.5 Z", "M120 50 L125.5 49.5 L120.5 52.5 Z", "M118.5 54.1 L122.5 57.3 L117.5 56.3 Z"]}
        />
      </Reach>
    </Chaser>
  );
}

export default SleighChaser;

// 한 걸음(0.5초)에 두 번 통통 튀며, 산타 쪽으로 몸을 앞으로 기울인 채 달린다.
const bounce = keyframes`
  0%, 50%, 100% { transform: translateY(0) rotate(8deg); }
  25%, 75% { transform: translateY(-4px) rotate(10deg); }
`;

// 엉덩이를 축으로 다리를 앞뒤로 흔든다. 두 다리는 반 박자 어긋나 번갈아 구른다.
const stride = keyframes`
  0%, 100% { transform: rotate(-34deg); }
  50% { transform: rotate(30deg); }
`;

// 어깨를 축으로 뻗은 팔을 위아래로 조금씩 휘젓는다.
const reach = keyframes`
  0%, 100% { transform: rotate(-7deg); }
  50% { transform: rotate(6deg); }
`;

// 손톱을 오므렸다 펴며 움켜쥐려 한다.
const grab = keyframes`
  0%, 100% { transform: scale(1.12); }
  50% { transform: scale(0.72); }
`;

// 박찬 자리의 눈구름이 부풀며 사라진다.
const puff = keyframes`
  0% { transform: scale(0.5); opacity: 0.95; }
  100% { transform: scale(1.25); opacity: 0; }
`;

type DelayProps = {
  $delay?: number;
};

const Chaser = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 85%;
  animation: ${bounce} 0.5s ease-in-out infinite;
`;

// 괴물 그림의 한 겹. 모든 겹이 같은 상자·같은 viewBox라 겹쳐 놓으면 한 장의 그림이 된다.
const Layer = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

// 아래 겹들의 transform-origin은 viewBox 좌표를 백분율로 바꿔 style에 준다.
const Leg = styled(Layer)<DelayProps>`
  animation: ${stride} 0.5s ease-in-out ${(props) => props.$delay ?? 0}s infinite;
`;

// 팔 겹과 손톱 겹을 함께 돌려, 손톱은 팔을 따라가며 따로 오므렸다 편다.
const Reach = styled.div<DelayProps>`
  position: absolute;
  inset: 0;
  animation: ${reach} 0.5s ease-in-out ${(props) => props.$delay ?? 0}s infinite;
`;

const Grab = styled(Layer)<DelayProps>`
  animation: ${grab} 0.36s ease-in-out ${(props) => props.$delay ?? 0}s infinite;
`;

const Puff = styled(Layer)<DelayProps>`
  animation: ${puff} 0.6s ease-out ${(props) => props.$delay ?? 0}s infinite;
`;
