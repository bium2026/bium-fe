import styled from "@emotion/styled";
import miniatures from "../../assets/kitchen/miniatures.webp";

// 한 장에 두 줄로 배치한 주방 소품. 각 칸은 정사각형이다.
const positions = {
  fridge: "0 0",
  library: "50% 0",
  recipe: "100% 0",
  shopping: "0 100%",
  share: "50% 100%",
  feed: "100% 100%",
};

type KitchenMiniatureProps = {
  name: keyof typeof positions;
  size?: number;
};

function KitchenMiniature({ name, size }: KitchenMiniatureProps) {
  return <Figure aria-hidden="true" $position={positions[name]} $size={size} />;
}

export default KitchenMiniature;

const Figure = styled.span<{ $position: string; $size?: number }>`
  display: inline-block;
  width: ${(props) => (props.$size ? `${props.$size}px` : "1.86em")};
  aspect-ratio: 1;
  flex: none;
  vertical-align: middle;
  margin: ${(props) => (props.$size ? "0 -0.12em" : "-0.16em 0.4em 0 0")};
  background: url(${miniatures}) ${(props) => props.$position} / 300% 200% no-repeat;
  filter: drop-shadow(0 3px 2px var(--fridge-shadow));
  pointer-events: none;
`;
