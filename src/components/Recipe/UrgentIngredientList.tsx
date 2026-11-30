/*
 * 레시피 화면의 "곧 먹어야 할 재료" 칩 줄이다.
 * 오늘부터 D-5까지인 냉장고 재료를 가까운 순서로 5개까지 보여 준다. 재료는 RecipePage가 불러와 넘겨준다.
 */
import styled from "@emotion/styled";
import { formatDaysLeft, type FridgeItemsView } from "./urgentItems";

const MAX_URGENT_ITEMS = 5;

type UrgentIngredientListProps = {
  view: FridgeItemsView;
  labelId: string;
  onReload: () => void;
  onFridgeRetry: () => void;
};

function UrgentIngredientList({ view, labelId, onReload, onFridgeRetry }: UrgentIngredientListProps) {
  if (view.status === "loading") {
    return <Message aria-busy="true">곧 먹어야 할 재료를 불러오는 중이에요.</Message>;
  }

  if (view.status === "error") {
    return (
      <Message role="alert">
        재료를 불러오지 못했어요.
        {/* 냉장고에서 나가졌으면 재료만 다시 받아도 같은 오류라 냉장고부터 다시 불러온다. */}
        <RetryButton type="button" onClick={view.isFridgeGone ? onFridgeRetry : onReload}>
          다시 불러오기
        </RetryButton>
      </Message>
    );
  }

  if (view.urgentItems.length === 0) return <Message>곧 먹어야 할 재료가 없어요.</Message>;

  return (
    <List aria-labelledby={labelId}>
      {view.urgentItems.slice(0, MAX_URGENT_ITEMS).map((item) => (
        <li key={item.id}>
          <span>{item.name}</span>
          <strong>{formatDaysLeft(item.daysLeft)}</strong>
        </li>
      ))}
    </List>
  );
}

export default UrgentIngredientList;

const List = styled.ul`
  flex: 1 1 420px;
  min-width: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  li {
    min-width: 0;
    height: 36px;
    border-radius: 9999px;
    background: var(--surface-soft);
    padding: 0 14px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }

  strong {
    font-weight: 700;
  }
`;

const Message = styled.p`
  flex: 1 1 420px;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: 14px;
  color: var(--text-subtle);
`;

const RetryButton = styled.button`
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;
