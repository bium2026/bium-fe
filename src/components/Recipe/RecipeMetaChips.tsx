/*
 * 레시피의 조리 시간·난이도·인분(상세 화면에서는 칼로리까지)을 파스텔 칩 한 줄로 보여 준다.
 * 상세 화면 머리와 추천 레시피 카드가 같이 쓴다. AI가 주지 않아 null인 값의 칩은 뺀다.
 */
import type { ReactNode } from "react";
import styled from "@emotion/styled";
import { ChefHat, Clock3, Flame, Users } from "lucide-react";
import type { Recipe } from "../../api/recipe";
import { formatCalories, formatCookTime, formatDifficulty, formatServings } from "./recipeFormat";

type RecipeMetaChipsProps = {
  recipe: Pick<Recipe, "cookTimeMinutes" | "difficulty" | "servings" | "caloriesKcal">;
  showCalories?: boolean;
  // 칩 줄 맨 앞에 함께 둘 칩
  children?: ReactNode;
};

function RecipeMetaChips({ recipe, showCalories = false, children }: RecipeMetaChipsProps) {
  return (
    <MetaLine>
      {children}
      {recipe.cookTimeMinutes !== null && (
        <MetaChip $tone="var(--block-mint)">
          <Clock3 size={15} aria-hidden="true" />
          {formatCookTime(recipe.cookTimeMinutes)}
        </MetaChip>
      )}
      {recipe.difficulty !== null && (
        <MetaChip $tone="var(--block-lilac)">
          <ChefHat size={15} aria-hidden="true" />
          난이도 {formatDifficulty(recipe.difficulty)}
        </MetaChip>
      )}
      {recipe.servings !== null && (
        <MetaChip $tone="var(--block-cream)">
          <Users size={15} aria-hidden="true" />
          {formatServings(recipe.servings)}
        </MetaChip>
      )}
      {showCalories && recipe.caloriesKcal !== null && (
        <MetaChip $tone="var(--block-coral)">
          <Flame size={15} aria-hidden="true" />
          1인분 {formatCalories(recipe.caloriesKcal)}
        </MetaChip>
      )}
    </MetaLine>
  );
}

export default RecipeMetaChips;

const MetaLine = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;

  &:empty {
    display: none;
  }
`;

const MetaChip = styled.span<{ $tone: string }>`
  height: 30px;
  border-radius: 9999px;
  background: ${(props) => props.$tone};
  color: var(--text);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
`;
