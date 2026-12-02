/*
 * 곧 먹어야 할 재료 칩이다. 레시피 화면의 "곧 먹어야 할 재료" 줄과 추천 레시피 카드가 같이 쓴다.
 * 조리 정보 테두리 칩과 갈리도록 앞에 임박(D-3까지)·곧(D-5까지) 색 점을 둔 상태 칩으로 두고, 오늘까지인 재료는 바탕을 옅은 빨강으로 채운다.
 */
import styled from "@emotion/styled";
import Chip from "../Common/Chip";
import IngredientIcon from "../Common/IngredientIcon";
import { formatDaysLeft } from "./urgentItems";

type UrgentChipProps = {
  name: string;
  daysLeft: number;
  emoji?: string | null;
  imageUrl?: string | null;
  as?: "li" | "span";
  // 화면 읽기 프로그램에만 이름 앞에 읽힐 글 (예: 링크 안에서 무슨 표시인지 알리기)
  hiddenLabel?: string;
};

function UrgentChip({ name, daysLeft, emoji, imageUrl, as = "span", hiddenLabel }: UrgentChipProps) {
  return (
    <Chip as={as} tone={daysLeft <= 3 ? "danger" : "warning"} variant={daysLeft <= 0 ? "solid" : "status"}>
      {hiddenLabel && <HiddenText>{hiddenLabel} </HiddenText>}
      {(emoji || imageUrl) && (
        <span aria-hidden="true">
          <IngredientIcon emoji={emoji} imageUrl={imageUrl} />
        </span>
      )}
      <Name>{name}</Name>
      <strong>{formatDaysLeft(daysLeft)}</strong>
    </Chip>
  );
}

export default UrgentChip;

const Name = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const HiddenText = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
