/*
 * 추천 레시피 목록의 한 줄이다. 누르면 레시피 상세 화면으로 이동한다.
 * "있는 재료"는 상세 화면처럼 지금 냉장고 기준으로 맞춰, 요리 완료로 빠진 재료는 보이지 않게 한다.
 * 곧 먹어야 할 재료를 쓰면 배지와 굵은 글자로 알려 준다.
 */
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import type { Recipe } from "../../api/recipe";
import { formatDifficulty } from "./recipeFormat";
import { getHoldings, type Holdings } from "./recipeHoldings";
import { getRecipeTone } from "./recipeTone";
import { formatDaysLeft } from "./urgentItems";

type RecipeCardProps = {
  recipe: Recipe;
  // 곧 먹어야 할 냉장고 재료의 이름별 남은 날 수
  urgentDays: Map<string, number>;
};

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

function RecipeCard({ recipe, urgentDays }: RecipeCardProps) {
  const [holdings, setHoldings] = useState<Holdings | null>(null);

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

  return (
    <li>
      <Row to={`/recipes/${recipe.id}`}>
        <Thumb $tone={getRecipeTone(recipe.id)} aria-hidden="true">
          {recipe.emoji ?? recipe.name.slice(0, 1)}
        </Thumb>
        <Body>
          <TitleLine>
            <Name>{recipe.name}</Name>
            {urgentCount > 0 && <Badge>임박 재료 {urgentCount}개</Badge>}
          </TitleLine>
          {meta && <Meta>{meta}</Meta>}
          {fridgeMatches.length > 0 && (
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
          )}
        </Body>
        <Chevron size={18} aria-hidden="true" />
      </Row>
    </li>
  );
}

export default RecipeCard;

const Row = styled(Link)`
  display: flex;
  align-items: flex-start;
  gap: 16px;
  border-top: 1px solid var(--border);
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
