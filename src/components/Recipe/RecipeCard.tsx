/*
 * 레시피 한 개를 큰 카드(추천 레시피) 또는 목록 한 줄(지난 레시피)로 보여 준다.
 * 누르면 레시피 상세 화면으로 이동하고, 휴지통 버튼으로 확인한 뒤 지운다.
 * 큰 카드는 이름 아래 가장 급한 냉장고 재료의 상태 칩을 맨 앞에 두고, 시간·난이도·인분은 칩과 갈리도록 옅은 글자로 이어 쓴다.
 * 목록 줄은 짧게 이름과 급한 재료 칩만 둔다. 소개·칼로리·재료는 상세 화면에서 본다.
 * 급한 재료는 상세 화면처럼 지금 냉장고 기준으로 맞춰, 요리 완료로 빠진 재료는 고르지 않는다.
 */
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import styled from "@emotion/styled";
import { ChevronRight, Trash2 } from "lucide-react";
import { Link } from "react-router";
import type { Recipe } from "../../api/recipe";
import { raisedCard, raisedTile } from "../Common/cardStyles";
import { formatCookTime, formatDifficulty, formatServings } from "./recipeFormat";
import { getHoldings, type Holdings } from "./recipeHoldings";
import { getRecipeTone } from "./recipeTone";
import UrgentChip from "./UrgentChip";

type RecipeCardProps = {
  recipe: Recipe;
  // 곧 먹어야 할 냉장고 재료의 이름별 남은 날 수
  urgentDays: Map<string, number>;
  // 지우지 못하면 던진다. 지우면 목록에서 빠져 줄이 사라진다.
  onDelete: (recipe: Recipe) => Promise<void>;
  // card: 추천 레시피 큰 카드, row: 지난 레시피 목록 한 줄
  layout?: RecipeCardLayout;
};

export type RecipeCardLayout = "card" | "row";

type DeleteStatus = "idle" | "deleting" | "error";

function RecipeCard({ recipe, urgentDays, onDelete, layout = "row" }: RecipeCardProps) {
  const [holdings, setHoldings] = useState<Holdings | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>("idle");
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let ignore = false;
    getHoldings(recipe.id).then(
      (next) => {
        if (!ignore) setHoldings(next);
      },
      () => {
        // 후보를 못 받으면 저장된 fridgeMatches를 그대로 보여 준다.
      },
    );
    return () => {
      ignore = true;
    };
  }, [recipe.id]);

  const owned = holdings?.recipeId === recipe.id ? holdings.owned : null;
  const ingredientEmoji = holdings?.recipeId === recipe.id ? holdings.emoji : null;
  // 지금 냉장고에 없다고 확인된 재료는 빼고, 곧 먹어야 할 재료 중 남은 날이 가장 적은 것 하나를 고른다.
  // 같은 날이면 레시피에 먼저 나온 재료를 쓴다.
  let urgent: { name: string; daysLeft: number } | null = null;
  for (const name of recipe.fridgeMatches) {
    const daysLeft = urgentDays.get(name);
    if (daysLeft === undefined || owned?.get(name) === false) continue;
    if (urgent === null || daysLeft < urgent.daysLeft) urgent = { name, daysLeft };
  }
  const isDeleting = deleteStatus === "deleting";

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteStatus("deleting");
    try {
      // 성공하면 줄이 목록에서 빠지므로 상태를 되돌리지 않는다.
      await onDelete(recipe);
    } catch {
      setDeleteStatus("error");
    }
  };

  const cancelDelete = () => {
    if (isDeleting) return;
    setIsConfirmingDelete(false);
    setDeleteStatus("idle");
    // 확인 영역이 사라지면 포커스가 갈 곳을 잃으므로 삭제 버튼으로 돌려놓는다.
    requestAnimationFrame(() => deleteButtonRef.current?.focus());
  };

  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") cancelDelete();
  };

  const thumbText = recipe.emoji ?? recipe.name.slice(0, 1);
  const urgentEmoji = urgent ? ingredientEmoji?.get(urgent.name) : undefined;

  // AI가 주지 않아 null인 값은 뺀다.
  const metaText = [
    recipe.cookTimeMinutes !== null && formatCookTime(recipe.cookTimeMinutes),
    recipe.difficulty !== null && `난이도 ${formatDifficulty(recipe.difficulty)}`,
    recipe.servings !== null && formatServings(recipe.servings),
  ]
    .filter(Boolean)
    .join(" · ");

  const urgentChip = urgent && (
    <UrgentChip name={urgent.name} daysLeft={urgent.daysLeft} emoji={urgentEmoji} hiddenLabel="곧 먹어야 할 재료" />
  );

  const deleteButton = (
    <DeleteButton
      ref={deleteButtonRef}
      type="button"
      $layout={layout}
      aria-label={`${recipe.name} 레시피 지우기`}
      onClick={() => setIsConfirmingDelete(true)}
      // 확인하는 동안 링크와 삭제 버튼에 키보드로 다시 닿지 않게 막는다.
      disabled={isConfirmingDelete}
    >
      <Trash2 size={16} aria-hidden="true" />
    </DeleteButton>
  );

  const confirm = isConfirmingDelete && (
    <Confirm
      role="group"
      aria-label={`${recipe.name} 삭제 확인`}
      onKeyDown={handleConfirmKeyDown}
      $layout={layout}
    >
      {deleteStatus === "error" ? (
        <p role="alert">지우지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      ) : (
        <p>{recipe.name} 레시피를 목록에서 지울까요?</p>
      )}
      {/* 실수로 지우지 않도록 취소에 먼저 포커스를 둔다. */}
      {/* disabled 대신 aria-disabled로 막아, 요청 중에도 포커스가 버튼에서 빠져나가지 않게 한다. */}
      <ConfirmButton type="button" onClick={cancelDelete} aria-disabled={isDeleting || undefined} autoFocus>
        닫기
      </ConfirmButton>
      <ConfirmButton type="button" $danger onClick={handleDelete} aria-disabled={isDeleting || undefined}>
        {isDeleting ? "지우는 중..." : "지우기"}
      </ConfirmButton>
    </Confirm>
  );

  if (layout === "card") {
    return (
      <CardItem>
        <CardLink to={`/recipes/${recipe.id}`} inert={isConfirmingDelete}>
          <Cover $tone={getRecipeTone(recipe.id)} aria-hidden="true">
            <CoverEmoji>{thumbText}</CoverEmoji>
          </Cover>
          <CardBody>
            <CardNameRow>
              <CardName>{recipe.name}</CardName>
              <Chevron size={20} aria-hidden="true" />
            </CardNameRow>
            {(urgentChip || metaText) && (
              <CardMeta>
                {urgentChip}
                {metaText && <MetaText>{metaText}</MetaText>}
              </CardMeta>
            )}
          </CardBody>
        </CardLink>
        {deleteButton}
        {confirm}
      </CardItem>
    );
  }

  return (
    <Item>
      <Row to={`/recipes/${recipe.id}`} inert={isConfirmingDelete}>
        <Thumb $tone={getRecipeTone(recipe.id)} aria-hidden="true">
          {thumbText}
        </Thumb>
        <Body>
          <Name>{recipe.name}</Name>
          {urgentChip}
        </Body>
        <Chevron size={18} aria-hidden="true" />
      </Row>
      {deleteButton}
      {confirm}
    </Item>
  );
}

export default RecipeCard;

// 링크 안에 버튼을 넣을 수 없어, 줄(li) 안에 링크와 삭제 버튼을 나란히 둔다.
const Item = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
  border-top: 1px solid var(--border);
`;

const Row = styled(Link)`
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 0;
  color: var(--text);
  text-decoration: none;

  &:hover svg {
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
    border-radius: 12px;
  }
`;

// 카드에서는 그림 칸 오른쪽 위에 띄워, 색 바탕 위에서도 보이도록 흰 원 위에 둔다.
const DeleteButton = styled.button<{ $layout: RecipeCardLayout }>`
  flex: none;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: ${(props) => (props.$layout === "card" ? "var(--surface)" : "transparent")};
  color: ${(props) => (props.$layout === "card" ? "var(--text-muted)" : "var(--text-subtle)")};
  display: grid;
  place-items: center;
  cursor: pointer;
  ${(props) =>
    props.$layout === "card" &&
    `
    position: absolute;
    top: 12px;
    right: 12px;
    box-shadow: var(--shadow-sm);
  `}

  &:hover:not(:disabled) {
    background: ${(props) => (props.$layout === "card" ? "var(--surface)" : "var(--surface-soft)")};
    color: var(--danger);
  }

  &:disabled {
    cursor: default;
    color: var(--disabled-text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const Confirm = styled.div<{ $layout: RecipeCardLayout }>`
  flex-basis: 100%;
  margin: ${(props) => (props.$layout === "card" ? "0 20px 20px" : "0 0 16px")};
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 12px 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;

  p {
    flex: 1 1 200px;
    line-height: 1.45;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }

  p[role="alert"] {
    color: var(--danger);
    font-weight: 600;
  }
`;

const ConfirmButton = styled.button<{ $danger?: boolean }>`
  min-height: 36px;
  border: 1px solid ${(props) => (props.$danger ? "transparent" : "var(--border)")};
  border-radius: 9999px;
  background: var(--surface);
  color: ${(props) => (props.$danger ? "var(--danger)" : "var(--text)")};
  padding: 0 16px;
  font-size: 14px;
  font-weight: ${(props) => (props.$danger ? 700 : 600)};
  white-space: nowrap;
  cursor: pointer;

  &[aria-disabled="true"] {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const Thumb = styled.span<{ $tone: string }>`
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: 12px;
  background-color: ${(props) => props.$tone};
  ${raisedTile}
  color: var(--text);
  display: grid;
  place-items: center;
  font-size: 26px;
  font-weight: 700;
`;

const Body = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
`;

const Name = styled.h3`
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.3px;
  overflow-wrap: anywhere;
`;

const Chevron = styled(ChevronRight)`
  flex: none;
  align-self: center;
  color: var(--text-subtle);
`;

// 추천 레시피 큰 카드. 링크 안에 버튼을 넣을 수 없어 카드(li) 안에 링크와 삭제 버튼을 겹쳐 둔다.
const CardItem = styled.li`
  position: relative;
  min-width: 0;
  ${raisedCard}
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;

const CardLink = styled(Link)`
  flex: 1;
  display: flex;
  flex-direction: column;
  color: var(--text);
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: -2px;
    border-radius: 16px;
  }
`;

// 레시피별 색 위에 테두리가 도톰한 접시와 음식 그림을 겹친다.
const Cover = styled.span<{ $tone: string }>`
  position: relative;
  height: 168px;
  background: linear-gradient(125deg, var(--fridge-body-light), transparent 60%), ${(props) => props.$tone};
  display: grid;
  place-items: center;

  &::before {
    content: "";
    position: absolute;
    width: 128px;
    height: 128px;
    border-radius: 50%;
    background: radial-gradient(circle closest-side,
      var(--surface) 58%, var(--surface-soft) 68%, var(--border-soft) 74%,
      var(--surface) 80%, var(--surface) 94%, var(--border) 100%);
    box-shadow: 2px 4px 3px -2px var(--fridge-shadow), 4px 10px 14px -5px var(--fridge-shadow);
  }

  @media (max-width: 760px) {
    height: 144px;

    &::before {
      width: 108px;
      height: 108px;
    }
  }
`;

const CoverEmoji = styled.span`
  position: relative;
  text-shadow: 0 5px 4px var(--fridge-shadow);
  font-size: 72px;
  line-height: 1;
  font-weight: 700;
  color: var(--text);

  @media (max-width: 760px) {
    font-size: 60px;
  }
`;

const CardBody = styled.span`
  padding: 18px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const CardNameRow = styled.span`
  display: flex;
  align-items: center;
  gap: 8px;

  svg {
    margin-left: auto;
  }
`;

const CardName = styled.h3`
  min-width: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.4px;
  line-height: 1.35;
  overflow-wrap: anywhere;
`;

const CardMeta = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
`;

const MetaText = styled.span`
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 500;
`;
