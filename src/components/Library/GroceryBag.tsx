/*
 * 식재료 도감 오른쪽의 장본 음식 패널이다.
 * 냉장고에 담긴 장본 음식을 최근에 담은 순서로 보여 주고, 잘못 담은 재료는 뺄 수 있다.
 * 서버에서 빠진 뒤에 목록에서 사라지고, 빼지 못하면 그 재료 아래에 오류를 보여 준다.
 * 유통기한을 누르면 날짜를 골라 바로 저장한다.
 * 장본 음식을 불러오지 못하면 도감은 그대로 두고 이 패널에서만 다시 불러올 수 있다.
 * 장본 음식은 냉장고 화면에서 칸에 끌어다 넣으므로, 담은 것이 있으면 냉장고 화면으로 가는 버튼을 둔다.
 */
import { useId, useState } from "react";
import styled from "@emotion/styled";
import { Refrigerator, X } from "lucide-react";
import { Link } from "react-router";
import type { PurchasedItem } from "../../api/purchasedItem";
import IngredientIcon from "../Common/IngredientIcon";
import ExpiryDateButton from "../Common/ExpiryDateButton";
import { CHRISTMAS_STICKY_TOP } from "../Christmas/christmasSnowCap";

type GroceryBagProps = {
  items: PurchasedItem[];
  // 불러오는 중이거나 실패하면 빈 목록 대신 그 상태를 보여 준다.
  status: "loading" | "error" | "success";
  onRemove: (item: PurchasedItem) => Promise<void>;
  // 유통기한을 저장하고 목록을 고친다. 실패하면 날짜 버튼이 오류를 보여 주도록 그대로 던진다.
  onExpirySave: (item: PurchasedItem, date: string) => Promise<void>;
  onRetry: () => void;
};

function GroceryBag({ items, status, onRemove, onExpirySave, onRetry }: GroceryBagProps) {
  const titleId = useId();
  // 여러 재료를 연달아 뺄 수 있게 빼는 중인 재료와 빼지 못한 재료를 재료마다 따로 둔다.
  const [removingIds, setRemovingIds] = useState<number[]>([]);
  const [failedIds, setFailedIds] = useState<number[]>([]);

  const handleRemove = async (item: PurchasedItem) => {
    if (removingIds.includes(item.id)) return;
    setRemovingIds((prev) => [...prev, item.id]);
    setFailedIds((prev) => prev.filter((id) => id !== item.id));
    try {
      // 성공하면 재료가 목록에서 빠지므로 따로 알리지 않는다.
      await onRemove(item);
    } catch {
      setFailedIds((prev) => [...prev, item.id]);
    } finally {
      setRemovingIds((prev) => prev.filter((id) => id !== item.id));
    }
  };

  const renderContent = () => {
    if (status === "loading") return <Message>장본 음식을 불러오는 중이에요.</Message>;
    if (status === "error") {
      return (
        <ErrorBox role="alert">
          <p>장본 음식을 불러오지 못했어요.</p>
          <RetryButton type="button" onClick={onRetry}>
            다시 시도
          </RetryButton>
        </ErrorBox>
      );
    }
    if (items.length === 0) return <Message>도감에서 담기를 누르면 여기에 모여요.</Message>;
    return (
      <>
        <List>
          {items.map((item) => (
            <Item key={item.id}>
              <ItemIcon aria-hidden="true">
                <IngredientIcon emoji={item.emoji} imageUrl={item.imageUrl} />
              </ItemIcon>
              <ItemText>
                <strong>{item.name}</strong>
                <ExpiryDateButton
                  name={item.name}
                  expiresAt={item.expiresAt}
                  disabled={removingIds.includes(item.id)}
                  onSave={(date) => onExpirySave(item, date)}
                />
                {failedIds.includes(item.id) && <RemoveError role="alert">빼지 못했어요. 다시 시도해 주세요.</RemoveError>}
              </ItemText>
              <RemoveButton
                type="button"
                aria-label={`${item.name} 장본 음식에서 빼기`}
                disabled={removingIds.includes(item.id)}
                onClick={() => handleRemove(item)}
              >
                <X size={16} aria-hidden="true" />
              </RemoveButton>
            </Item>
          ))}
        </List>
        <FridgeLink to="/fridge">
          <Refrigerator size={18} aria-hidden="true" />
          냉장고로 가서 넣기
        </FridgeLink>
      </>
    );
  };

  return (
    <Panel aria-labelledby={titleId}>
      <Title id={titleId}>
        장본 음식
        {status === "success" && <Count aria-label={`${items.length}개`}>{items.length}</Count>}
      </Title>
      {renderContent()}
    </Panel>
  );
}

export default GroceryBag;

// 옆에 놓일 때는 도감을 내려 봐도 패널이 보이게 붙여 두고, 아래로 내려가는 휴대폰 화면에서는 풀어 준다.
const Panel = styled.aside`
  position: sticky;
  top: 80px;

  /* 크리스마스에는 헤더 아래 전구 줄에 가리지 않게 더 내려 붙인다 */
  html[data-christmas] & {
    top: ${CHRISTMAS_STICKY_TOP};
  }
  flex: 1 1 340px;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media (max-width: 760px) {
    position: static;
  }
`;

const Title = styled.h2`
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.2px;
`;

// 제목보다 앞서 읽히지 않게 개수는 옅고 한 단계 가볍게 둔다.
const Count = styled.span`
  font-weight: 600;
  color: var(--text-muted);
`;

const Message = styled.p`
  font-size: 15px;
  line-height: 1.5;
  color: var(--text-muted);
  word-break: keep-all;
`;

const ErrorBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  font-size: 15px;
  line-height: 1.5;
  color: var(--text-muted);
  word-break: keep-all;
`;

const RetryButton = styled.button`
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }
`;

const List = styled.ul`
  list-style: none;
  max-height: 420px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Item = styled.li`
  padding: 8px 0;
  display: flex;
  align-items: center;
  gap: 12px;
`;

// IngredientIcon의 사진은 1em이라 글자 크기로 이모지와 사진 크기를 함께 맞춘다.
const ItemIcon = styled.span`
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  background: var(--surface-soft);
  display: grid;
  place-items: center;
  font-size: 20px;
  line-height: 1;
`;

const ItemText = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 16px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  span {
    font-size: 13px;
    color: var(--text-muted);
  }
`;

const RemoveError = styled.p`
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--danger);
  word-break: keep-all;
`;

const RemoveButton = styled.button`
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 0;
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover:not(:disabled) {
    color: var(--text);
  }

  &:disabled {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }
`;

const FridgeLink = styled(Link)`
  height: 48px;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
