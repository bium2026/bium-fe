/*
 * 레시피 한 개를 큰 카드(최근 레시피) 또는 목록 한 줄(지난 레시피)로 보여 준다.
 * 누르면 레시피 상세 화면으로 이동하고, 휴지통 버튼으로 확인한 뒤 지운다.
 * "있는 재료"는 상세 화면처럼 지금 냉장고 기준으로 맞춰, 요리 완료로 빠진 재료는 보이지 않게 한다.
 * 곧 먹어야 할 재료를 쓰면 배지와 굵은 글자로 알려 준다.
 */
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import styled from "@emotion/styled";
import { ChevronRight, Clock3, Trash2 } from "lucide-react";
import { Link } from "react-router";
import type { Recipe } from "../../api/recipe";
import { formatDifficulty } from "./recipeFormat";
import { getHoldings, type Holdings } from "./recipeHoldings";
import { getRecipeTone } from "./recipeTone";
import { formatDaysLeft } from "./urgentItems";
import { playSound } from "../../sound/soundEffects";

type RecipeCardProps = {
  recipe: Recipe;
  // 곧 먹어야 할 냉장고 재료의 이름별 남은 날 수
  urgentDays: Map<string, number>;
  // 지우지 못하면 던진다. 지우면 목록에서 빠져 줄이 사라진다.
  onDelete: (recipe: Recipe) => Promise<void>;
  // card: 최근 레시피 큰 카드, row: 지난 레시피 목록 한 줄
  layout?: RecipeCardLayout;
};

export type RecipeCardLayout = "card" | "row";

type DeleteStatus = "idle" | "deleting" | "error";

// AI가 주지 않은 값은 빼고 "15분 · 난이도 하 · 2인분"처럼 잇는다.
function getMeta(recipe: Recipe) {
  return [
    recipe.cookTimeMinutes !== null && `${recipe.cookTimeMinutes}분`,
    recipe.difficulty !== null && `난이도 ${formatDifficulty(recipe.difficulty)}`,
    recipe.servings !== null && `${recipe.servings}인분`,
  ]
    .filter(Boolean)
    .join(" · ");
}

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
  // 지금 냉장고에 없다고 확인된 재료만 뺀다. 후보 응답에 없는 재료는 그대로 둔다.
  const fridgeMatches = recipe.fridgeMatches.filter((name) => owned?.get(name) !== false);
  const urgentCount = new Set(fridgeMatches.filter((name) => urgentDays.has(name))).size;
  const meta = getMeta(recipe);
  const isDeleting = deleteStatus === "deleting";

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteStatus("deleting");
    try {
      // 성공하면 줄이 목록에서 빠지므로 상태를 되돌리지 않는다.
      await onDelete(recipe);
      playSound("delete");
    } catch {
      playSound("error");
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

  const typeLabel = recipe.type === "TARGET" ? "만들고 싶은 음식" : "AI 추천";
  const thumbText = recipe.emoji ?? recipe.name.slice(0, 1);

  const uses = fridgeMatches.length > 0 && (
    <Uses>
      <UsesLabel>있는 재료</UsesLabel>
      {fridgeMatches.map((name, index) => {
        const daysLeft = urgentDays.get(name);
        const tail = index < fridgeMatches.length - 1 ? "," : "";
        return daysLeft === undefined ? (
          <span key={`${index}-${name}`}>
            {name}
            {tail}
          </span>
        ) : (
          <span key={`${index}-${name}`}>
            <strong>
              {name} {formatDaysLeft(daysLeft)}
            </strong>
            {tail}
          </span>
        );
      })}
    </Uses>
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
        취소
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
            <CardBadges>
              <TypeBadge>{typeLabel}</TypeBadge>
              {urgentCount > 0 && <Badge>임박 재료 {urgentCount}개</Badge>}
            </CardBadges>
            <CardNameRow>
              <CardName>{recipe.name}</CardName>
              <Chevron size={20} aria-hidden="true" />
            </CardNameRow>
            {meta && (
              <CardMeta>
                <Clock3 size={14} aria-hidden="true" />
                {meta}
              </CardMeta>
            )}
            {recipe.summary && <Summary>{recipe.summary}</Summary>}
            {uses}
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
          <TitleLine>
            <Name>{recipe.name}</Name>
            <TypeBadge>{typeLabel}</TypeBadge>
            {urgentCount > 0 && <Badge>임박 재료 {urgentCount}개</Badge>}
          </TitleLine>
          {meta && <Meta>{meta}</Meta>}
          {uses}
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
  align-items: flex-start;
  gap: 16px;
  padding: 20px 0;
  color: var(--text);
  text-decoration: none;

  &:hover h3 {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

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
    opacity: 0.4;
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
    opacity: 0.5;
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
  background: ${(props) => props.$tone};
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
  gap: 6px;
`;

const TitleLine = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
`;

const Name = styled.h3`
  margin-right: 2px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.3px;
  overflow-wrap: anywhere;
`;

const Badge = styled.span`
  height: 22px;
  border-radius: 6px;
  background: var(--block-cream);
  color: var(--text);
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
`;

// 추천받은 레시피와 만들고 싶은 음식 레시피가 한 목록에 섞여 있어 어느 쪽인지 알려 준다.
const TypeBadge = styled(Badge)`
  background: var(--surface-soft);
  color: var(--text-muted);
`;

const Meta = styled.span`
  font-size: 13px;
  color: var(--text-subtle);
`;

const Uses = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);

  strong {
    color: var(--text);
    font-weight: 700;
  }
`;

const UsesLabel = styled.span`
  margin-right: 4px;
  color: var(--text-subtle);
`;

const Chevron = styled(ChevronRight)`
  flex: none;
  align-self: center;
  color: var(--text-subtle);
`;

// 최근 레시피 큰 카드. 링크 안에 버튼을 넣을 수 없어 카드(li) 안에 링크와 삭제 버튼을 겹쳐 둔다.
const CardItem = styled.li`
  position: relative;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:hover {
      transform: none;
    }
  }
`;

const CardLink = styled(Link)`
  flex: 1;
  display: flex;
  flex-direction: column;
  color: var(--text);
  text-decoration: none;

  &:hover h3 {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: -2px;
    border-radius: 16px;
  }
`;

// 레시피 그림 칸. 같은 레시피는 늘 같은 파스텔 색이 되고, 가운데 옅은 원 위에 음식 이모지를 크게 둔다.
const Cover = styled.span<{ $tone: string }>`
  position: relative;
  height: 168px;
  background: ${(props) => props.$tone};
  display: grid;
  place-items: center;

  &::before {
    content: "";
    position: absolute;
    width: 128px;
    height: 128px;
    border-radius: 50%;
    background: var(--surface);
    opacity: 0.5;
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

const CardBadges = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-subtle);
`;

// 한 줄 소개는 카드 높이가 들쭉날쭉하지 않게 두 줄까지만 보여 준다.
const Summary = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;
