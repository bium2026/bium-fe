/*
 * 레시피의 조리 시간·난이도·인분(상세 화면에서는 칼로리까지)을 테두리 칩 한 줄로 보여 준다.
 * 상세 화면 머리에서 쓴다. AI가 주지 않아 null인 값의 칩은 뺀다.
 */
import styled from "@emotion/styled";
import Chip from "../Common/Chip";
import { ChefHat, Clock3, Flame, Users } from "lucide-react";
import type { Recipe } from "../../api/recipe";
import { formatCalories, formatCookTime, formatDifficulty, formatServings } from "./recipeFormat";

type RecipeMetaChipsProps = {
  recipe: Pick<Recipe, "cookTimeMinutes" | "difficulty" | "servings" | "caloriesKcal">;
  showCalories?: boolean;
};

function RecipeMetaChips({ recipe, showCalories = false }: RecipeMetaChipsProps) {
  return (
    <MetaLine>
      {recipe.cookTimeMinutes !== null && (
        <Chip>
          <Clock3 size={15} aria-hidden="true" />
          {formatCookTime(recipe.cookTimeMinutes)}
        </Chip>
      )}
      {recipe.difficulty !== null && (
        <Chip>
          <ChefHat size={15} aria-hidden="true" />
          난이도 {formatDifficulty(recipe.difficulty)}
        </Chip>
      )}
      {recipe.servings !== null && (
        <Chip>
          <Users size={15} aria-hidden="true" />
          {formatServings(recipe.servings)}
        </Chip>
      )}
      {showCalories && recipe.caloriesKcal !== null && (
        <Chip>
          <Flame size={15} aria-hidden="true" />
          {formatCalories(recipe.caloriesKcal)}
        </Chip>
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
