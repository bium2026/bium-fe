/*
 * 레시피 API 응답 값을 화면에 보여 줄 문구로 바꾼다.
 * AI가 주지 않은 값은 null로 오므로 "-"로 표시한다.
 */
import type { RecipeDifficulty } from "../../api/recipe";

const EMPTY = "-";

const difficultyLabels: Record<RecipeDifficulty, string> = {
  EASY: "하",
  NORMAL: "중",
  HARD: "상",
};

export function formatDifficulty(difficulty: RecipeDifficulty | null) {
  return difficulty ? difficultyLabels[difficulty] : EMPTY;
}

export function formatCookTime(minutes: number | null) {
  return minutes === null ? EMPTY : `${minutes}분`;
}

export function formatServings(servings: number | null) {
  return servings === null ? EMPTY : `${servings}인분`;
}

export function formatCalories(kcal: number | null) {
  return kcal === null ? EMPTY : `${kcal}kcal`;
}
