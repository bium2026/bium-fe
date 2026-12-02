/*
 * 곧 먹어야 할 재료 칩이다. 레시피 화면의 "곧 먹어야 할 재료" 줄과 추천 레시피 카드가 같이 쓴다.
 * 흰 바탕에 테두리만 두고, 남은 날 글자에만 임박(D-3까지)·곧(D-5까지) 색을 입힌다.
 * 높이·모서리·글자 크기는 옆에 함께 놓이는 RecipeMetaChips 칩과 맞춘다.
 */
import styled from "@emotion/styled";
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
    <Chip as={as} $urgent={daysLeft <= 3}>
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

// 남은 날 글자는 상태 색에 글자색을 섞어 흰(다크: 검은) 패널 위에서 두 테마 모두 4.5:1을 넘기게 한다.
const Chip = styled.span<{ $urgent: boolean }>`
  --tone: ${(props) => (props.$urgent ? "var(--danger)" : "var(--warning)")};
  position: relative;
  min-width: 0;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;

  strong {
    color: color-mix(in srgb, var(--tone) 70%, var(--text));
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
`;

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
