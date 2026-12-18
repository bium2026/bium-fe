/*
 * 장보기 목록의 재료 목록(살 것 또는 산 것)이다. 묶음 제목과 담기 입력칸은 화면 쪽이 그린다.
 * 살 것은 도감 종류(채소·육류·유제품·과일·기타)별로 작은 제목을 달아 묶을 수 있다. 빈 종류는 숨긴다.
 * 토스 체크리스트처럼 한 줄에 체크 원, 재료 이름과 부가 정보(레시피, 담은 날), 시세, 이름 고치기·빼기 버튼을 둔다.
 * 이름 고치기는 그 자리에서 입력칸으로 바꿔, 서버에 저장된 뒤에만 이름을 바꾼다.
 * 시세가 있는 살 것에는 KAMIS 소매가 시세와 1주 전과의 차이를 보여 준다. 산 것은 시세를 볼 일이 없어 숨긴다.
 * 요청 중인 재료는 버튼을 잠그고, 요청에 실패한 재료 아래에 오류를 보여 준다.
 */
import { useId, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ArrowDown, ArrowUp, Check, ChefHat, Pencil, X } from "lucide-react";
import { Link } from "react-router";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import type { MarketPrice, ShoppingListItem } from "../../api/shoppingList";
import type { IngredientCategory } from "../../api/ingredientCatalog";
import { categoryLabel, categoryOrder } from "../Library/libraryCategories";

// 백엔드 검사(1~50자)와 같은 기준이다.
const NAME_MAX_LENGTH = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

// 입력 오류와 연결 오류는 서버 문구가 무엇을 고칠지 알려 주므로 그대로 보여 준다.
function getRenameErrorMessage(error: unknown) {
  if (error instanceof ApiError && (error.status === 400 || error.code === NETWORK_ERROR)) {
    return error.message;
  }
  return "이름을 고치지 못했어요. 잠시 후 다시 시도해 주세요.";
}

// "2026-11-10" -> "11월 10일"
function formatSurveyDate(surveyDate: string) {
  const [, month, day] = surveyDate.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

function formatWon(price: number) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function getTrend({ price, weekAgoPrice }: MarketPrice) {
  if (weekAgoPrice === null) return null;
  const diff = price - weekAgoPrice;
  if (diff > 0) {
    return { direction: "up", Icon: ArrowUp, short: formatWon(diff), text: `1주 전보다 ${formatWon(diff)} 올랐어요` } as const;
  }
  if (diff < 0) {
    return { direction: "down", Icon: ArrowDown, short: formatWon(-diff), text: `1주 전보다 ${formatWon(-diff)} 내렸어요` } as const;
  }
  return { direction: "same", Icon: null, short: "변동 없음", text: "1주 전과 같아요" } as const;
}

// 종류가 없거나(null, 아직 값을 주지 않는 서버) 모르는 값이면 기타로 묶는다.
function getCategory(item: ShoppingListItem): IngredientCategory {
  return categoryOrder.find((category) => category === item.category) ?? "ETC";
}

// 담은 날을 지역 날짜로 세어 "오늘 담음", "3일 전 담음"처럼 보여 준다. 읽을 수 없는 시각이면 비워 둔다.
function getAddedText(createdAt: string) {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const addedDay = new Date(created.getFullYear(), created.getMonth(), created.getDate());
  // 서머타임이 있는 지역에서는 하루가 23·25시간일 수 있어 반올림한다.
  const days = Math.round((today.getTime() - addedDay.getTime()) / DAY_MS);
  if (days <= 0) return "오늘 담음";
  if (days === 1) return "어제 담음";
  return `${days}일 전 담음`;
}

type ShoppingSectionProps = {
  items: ShoppingListItem[];
  // 비면 보여 줄 한 줄. 없으면 아무것도 그리지 않는다.
  emptyText?: string;
  pendingIds: number[];
  itemErrors: Record<number, string>;
  // 체크하면 재료가 다른 묶음으로 옮겨 새로 그려지므로, 화면이 옮긴 재료의 체크 상자를 찾아 포커스를 돌려놓을 때 쓴다.
  checkboxRefs: RefObject<Map<number, HTMLInputElement>>;
  // 산 것 묶음은 줄 높이와 글자를 줄여 살 것보다 덜 눈에 띄게 한다.
  muted?: boolean;
  // 살 것은 도감 종류 순서로 묶어 종류마다 작은 제목을 단다. 묶음 안에서는 받은 순서를 지킨다.
  groupByCategory?: boolean;
  onToggle: (item: ShoppingListItem, checked: boolean) => void;
  onRemove: (item: ShoppingListItem) => void;
  // 실패하면 입력칸이 오류를 보여 주도록 던진다.
  onRename: (item: ShoppingListItem, name: string) => Promise<void>;
};

function ShoppingSection({
  items,
  emptyText,
  pendingIds,
  itemErrors,
  checkboxRefs,
  muted = false,
  groupByCategory = false,
  onToggle,
  onRemove,
  onRename,
}: ShoppingSectionProps) {
  const listId = useId();
  const [editingId, setEditingId] = useState<number | null>(null);

  // 고치기를 마치면 입력칸이 사라지므로 그 재료의 고치기 버튼으로 포커스를 돌려놓는다.
  const finishEditing = (itemId: number) => {
    setEditingId(null);
    requestAnimationFrame(() => document.getElementById(`${listId}-${itemId}-edit`)?.focus());
  };

  if (items.length === 0) return emptyText ? <Empty $muted={muted}>{emptyText}</Empty> : null;

  const renderList = (listItems: ShoppingListItem[]) => (
    <List $muted={muted}>
      {listItems.map((item) => {
        const isPending = pendingIds.includes(item.id);
        const error = itemErrors[item.id];
        const checkboxId = `${listId}-${item.id}-check`;
        const errorId = `${listId}-${item.id}-error`;
        const hasRecipe = item.recipeId !== null && Boolean(item.recipeName);
        const addedText = getAddedText(item.createdAt);

        if (editingId === item.id) {
          return (
            <EditItem key={item.id}>
              <NameEditor
                item={item}
                onSave={async (name) => {
                  await onRename(item, name);
                  finishEditing(item.id);
                }}
                onCancel={() => finishEditing(item.id)}
              />
            </EditItem>
          );
        }

        return (
          <Item key={item.id} $muted={muted}>
            <CheckArea>
              <CheckInput
                id={checkboxId}
                ref={(node) => {
                  if (node) checkboxRefs.current.set(item.id, node);
                  else checkboxRefs.current.delete(item.id);
                }}
                type="checkbox"
                checked={item.checked}
                onChange={(event) => onToggle(item, event.target.checked)}
                // 요청 중에도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 알리고, 누르면 화면이 무시한다.
                aria-disabled={isPending || undefined}
                aria-describedby={error ? errorId : undefined}
              />
              <CheckCircle aria-hidden="true" $checked={item.checked}>
                {item.checked && <Check size={14} strokeWidth={3} />}
              </CheckCircle>
            </CheckArea>

            <Body>
              {/* 이름을 눌러도 체크되게 같은 체크 상자의 label로 둔다. 막 체크한 재료(요청 중)는 줄이 그어지는 모습을 보여 준다. */}
              <ItemName htmlFor={checkboxId} $checked={item.checked} $animate={item.checked && isPending}>
                <span>{item.name}</span>
              </ItemName>

              {(hasRecipe || addedText) && (
                <Meta>
                  {hasRecipe && (
                    <RecipeLink to={`/recipes/${item.recipeId}`}>
                      <ChefHat size={13} aria-hidden="true" />
                      <span>{item.recipeName} 레시피</span>
                    </RecipeLink>
                  )}
                  {hasRecipe && addedText && <span aria-hidden="true">·</span>}
                  {addedText && <time dateTime={item.createdAt}>{addedText}</time>}
                </Meta>
              )}

              {error && (
                <ItemError id={errorId} role="alert">
                  {error}
                </ItemError>
              )}
            </Body>

            {item.marketPrice && !item.checked && <MarketPriceInfo marketPrice={item.marketPrice} />}

            <Actions>
              <IconButton
                id={`${listId}-${item.id}-edit`}
                type="button"
                aria-label={`${item.name} 이름 고치기`}
                aria-disabled={isPending || undefined}
                onClick={() => {
                  if (!isPending) setEditingId(item.id);
                }}
              >
                <Pencil size={15} aria-hidden="true" />
              </IconButton>
              <IconButton
                type="button"
                aria-label={`${item.name} 장보기 목록에서 빼기`}
                aria-disabled={isPending || undefined}
                onClick={() => onRemove(item)}
              >
                <X size={16} aria-hidden="true" />
              </IconButton>
            </Actions>
          </Item>
        );
      })}
    </List>
  );

  if (!groupByCategory) return renderList(items);

  // 묶음마다 목록을 따로 두되 고치기 상태와 포커스 id는 이 컴포넌트 하나가 맡아, 이름을 고쳐 종류가 바뀌어도 이어진다.
  return (
    <div>
      {categoryOrder.map((category) => {
        const groupItems = items.filter((item) => getCategory(item) === category);
        if (groupItems.length === 0) return null;
        const titleId = `${listId}-${category}-title`;
        return (
          <section key={category} aria-labelledby={titleId}>
            <GroupTitle id={titleId}>
              {categoryLabel[category]}
              <span>
                {groupItems.length}
                <ScreenReaderOnly>개</ScreenReaderOnly>
              </span>
            </GroupTitle>
            {renderList(groupItems)}
          </section>
        );
      })}
    </div>
  );
}

type NameEditorProps = {
  item: ShoppingListItem;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
};

// 앞뒤 공백을 지운 이름이 비었거나 50자를 넘으면 저장을 막는다. 이름이 그대로면 저장하지 않고 닫는다.
function NameEditor({ item, onSave, onCancel }: NameEditorProps) {
  const messageId = useId();
  const [value, setValue] = useState(item.name);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const name = value.trim();
  const isTooLong = name.length > NAME_MAX_LENGTH;
  const message = !name
    ? "재료 이름을 입력해 주세요."
    : isTooLong
      ? `재료 이름은 ${NAME_MAX_LENGTH}자까지 쓸 수 있어요.`
      : errorMessage;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || !name || isTooLong) return;
    if (name === item.name) {
      onCancel();
      return;
    }
    setIsSaving(true);
    setErrorMessage("");
    try {
      await onSave(name);
    } catch (error) {
      setErrorMessage(getRenameErrorMessage(error));
      setIsSaving(false);
    }
  };

  return (
    <EditForm onSubmit={handleSubmit} noValidate>
      <EditRow>
        <EditInput
          value={value}
          autoFocus
          aria-label={`${item.name} 새 이름`}
          autoComplete="off"
          // 요청 중에도 포커스가 빠지지 않게 disabled 대신 읽기 전용으로 막는다.
          readOnly={isSaving}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          $invalid={Boolean(message)}
          onChange={(event) => {
            setValue(event.target.value);
            setErrorMessage("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isSaving) onCancel();
          }}
        />
        <SaveButton type="submit" disabled={!name || isTooLong} aria-disabled={isSaving || undefined}>
          {isSaving ? "저장하는 중..." : "저장하기"}
        </SaveButton>
        <CancelButton type="button" disabled={isSaving} onClick={onCancel}>
          닫기
        </CancelButton>
      </EditRow>
      {message && (
        <EditError id={messageId} role="alert">
          {message}
        </EditError>
      )}
    </EditForm>
  );
}

// 눈으로는 "2,980원 / 1kg · ↑120원"처럼 짧게 보여 주고, 스크린 리더에는 기준일까지 넣은 한 문장으로 읽어 준다.
function MarketPriceInfo({ marketPrice }: { marketPrice: MarketPrice }) {
  const trend = getTrend(marketPrice);
  const unitText = marketPrice.unit ? `${marketPrice.unit} ` : "";
  const srText = `시세 ${unitText}${formatWon(marketPrice.price)}, ${formatSurveyDate(marketPrice.surveyDate)} 기준${
    trend ? `, ${trend.text}` : ""
  }`;

  return (
    <Price>
      <strong aria-hidden="true">{formatWon(marketPrice.price)}</strong>
      {(marketPrice.unit || trend) && (
        <PriceSub aria-hidden="true">
          {marketPrice.unit && <span>{marketPrice.unit}</span>}
          {marketPrice.unit && trend && <span>·</span>}
          {trend && (
            <Trend $direction={trend.direction}>
              {trend.Icon && <trend.Icon size={12} strokeWidth={2.5} />}
              <span>{trend.short}</span>
            </Trend>
          )}
        </PriceSub>
      )}
      <ScreenReaderOnly>{srText}</ScreenReaderOnly>
    </Price>
  );
}

export default ShoppingSection;

const strike = keyframes`
  from { background-size: 0% 1.5px; }
  to { background-size: 100% 1.5px; }
`;

const Empty = styled.p<{ $muted: boolean }>`
  padding: ${(props) => (props.$muted ? "12px 24px 16px" : "20px 24px")};
  font-size: ${(props) => (props.$muted ? "14px" : "15px")};
  line-height: 1.55;
  color: var(--text-muted);
  word-break: keep-all;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

// 패널 제목보다 작게, 왼쪽을 체크 원의 왼쪽 끝(패널 안쪽 여백 24, 좁은 화면 16)에 맞춘다.
const GroupTitle = styled.h3`
  padding: 12px 24px 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  color: var(--text-muted);

  > span {
    font-weight: 600;
    color: var(--text-subtle);
  }

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

const List = styled.ul<{ $muted: boolean }>`
  list-style: none;
  padding: ${(props) => (props.$muted ? "0 0 4px" : "4px 0")};
  display: grid;
`;

// 체크 원 · 이름과 부가 정보 · 시세 · 버튼 순서로 한 줄에 둔다. 좁은 화면에서는 시세를 이름 아래로 내려 이름 칸을 넓힌다.
const Item = styled.li<{ $muted: boolean }>`
  min-height: ${(props) => (props.$muted ? "60px" : "64px")};
  padding: ${(props) => (props.$muted ? "6px 16px" : "8px 16px")};
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto auto;
  grid-template-areas: "check body price actions";
  align-items: center;
  column-gap: 8px;

  @media (max-width: 760px) {
    padding-inline: 8px;
    grid-template-columns: 40px minmax(0, 1fr) auto;
    grid-template-areas:
      "check body actions"
      ". price actions";
    row-gap: 2px;
  }
`;

// 입력칸 왼쪽을 위 담기 입력칸과 체크 원의 왼쪽 끝(패널 안쪽 여백 24, 좁은 화면 16)에 맞춘다.
const EditItem = styled.li`
  min-height: 64px;
  padding: 8px 16px 8px 24px;
  display: grid;
  align-items: center;

  @media (max-width: 760px) {
    padding: 8px 8px 8px 16px;
  }
`;

const CheckArea = styled.label`
  grid-area: check;
  position: relative;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  cursor: pointer;
`;

// 브라우저 기본 체크 상자 대신 옆의 원을 보여 주고, 실제 입력은 키보드·스크린 리더용으로 남긴다.
const CheckInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
  pointer-events: none;

  &:focus-visible + span {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &[aria-disabled="true"] + span {
    cursor: wait;
    opacity: 0.45;
  }
`;

const CheckCircle = styled.span<{ $checked: boolean }>`
  width: 24px;
  height: 24px;
  border: 2px solid ${(props) => (props.$checked ? "var(--primary)" : "var(--text-subtle)")};
  border-radius: 9999px;
  background: ${(props) => (props.$checked ? "var(--primary)" : "transparent")};
  color: var(--on-primary);
  display: grid;
  place-items: center;
  transition: background-color 0.15s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Body = styled.div`
  grid-area: body;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  gap: 2px;
`;

// 줄긋기는 text-decoration 대신 배경 선으로 그려 그어지는 움직임을 줄 수 있게 한다.
// 이름이 두 줄로 넘어가도 줄마다 선이 그어지게 안쪽 글자를 inline으로 둔다.
const ItemName = styled.label<{ $checked: boolean; $animate: boolean }>`
  max-width: 100%;
  font-size: 16px;
  font-weight: ${(props) => (props.$checked ? 400 : 600)};
  line-height: 1.4;
  color: ${(props) => (props.$checked ? "var(--text-muted)" : "var(--text)")};
  overflow-wrap: anywhere;
  cursor: pointer;

  span {
    background: ${(props) =>
      props.$checked ? "linear-gradient(currentColor, currentColor) no-repeat 0 55% / 100% 1.5px" : "none"};
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    animation: ${(props) => (props.$animate ? strike : "none")} 0.35s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
    }
  }
`;

const Meta = styled.p`
  max-width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-muted);

  a {
    color: var(--text-muted);
  }
`;

const RecipeLink = styled(Link)`
  min-width: 0;
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 500;
  text-decoration: none;

  svg {
    flex-shrink: 0;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const ItemError = styled.p`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  word-break: keep-all;
`;

const Price = styled.div`
  grid-area: price;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  white-space: nowrap;

  strong {
    font-size: 15px;
    font-weight: 700;
  }

  @media (max-width: 760px) {
    flex-direction: row;
    align-items: center;
    justify-self: start;
    gap: 6px;

    strong {
      font-size: 14px;
    }
  }
`;

const PriceSub = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-muted);
`;

// 오르면 빨강, 내리면 초록 화살표로 보여 준다. 숫자 글자는 읽히도록 회색 그대로 둔다.
const Trend = styled.span<{ $direction: "up" | "down" | "same" }>`
  display: inline-flex;
  align-items: center;
  gap: 2px;

  svg {
    flex-shrink: 0;
    color: ${(props) =>
      props.$direction === "up" ? "var(--danger)" : props.$direction === "down" ? "var(--success)" : "inherit"};
  }
`;

const Actions = styled.div`
  grid-area: actions;
  display: flex;
`;

const IconButton = styled.button`
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-subtle);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    color: var(--disabled-text);
  }
`;

const EditForm = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
`;

const EditRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;

const EditInput = styled.input<{ $invalid: boolean }>`
  flex: 1 1 160px;
  min-width: 0;
  height: 44px;
  border: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  box-shadow: ${(props) => (props.$invalid ? "inset 0 0 0 1px var(--danger)" : "none")};
  color: var(--text);
  padding: 0 14px;
  font-size: 16px;

  &:read-only {
    cursor: wait;
  }
`;

const SaveButton = styled.button`
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 0 16px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:disabled,
  &[aria-disabled="true"] {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }
`;

const CancelButton = styled.button`
  height: 40px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 14px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }
`;

const EditError = styled.p`
  padding: 0 4px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  word-break: keep-all;
`;

const ScreenReaderOnly = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
