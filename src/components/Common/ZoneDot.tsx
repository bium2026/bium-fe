/*
 * 냉장실·냉동실·실온 구역을 가리키는 작은 색 점이다. 냉장고 화면 구역 바로 가기와 피드 카드가 같이 쓴다.
 * 다크 테마의 짙은 구역 색도 바탕에 묻히지 않게 냉장고 구역 테두리와 같은 색으로 두르고, 속은 --zone-dot-mix만큼 밝힌다.
 * glow를 주면 흰 바탕에서도 보이게 테두리 색으로 채우고, 같은 색을 옅게 번지게 둘러 은은하게 빛나 보인다.
 */
import styled from "@emotion/styled";

const ZoneDot = styled.span<{ $tone: string; $glow?: boolean }>`
  --zone-dot-edge: color-mix(in srgb, ${(props) => props.$tone} var(--fridge-frame-mix), var(--text));
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border: 1px solid var(--zone-dot-edge);
  border-radius: 999px;
  background: ${(props) =>
    props.$glow ? "var(--zone-dot-edge)" : `color-mix(in srgb, ${props.$tone} var(--zone-dot-mix), var(--text))`};
  box-shadow: ${(props) => (props.$glow ? "0 0 0 3px color-mix(in srgb, var(--zone-dot-edge) 30%, transparent)" : "none")};
`;

export default ZoneDot;
