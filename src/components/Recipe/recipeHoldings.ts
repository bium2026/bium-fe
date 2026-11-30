/*
 * 레시피 재료가 지금 냉장고에 있는지 요리 재료 후보로 알아낸다. 레시피 상세 화면과 목록 카드가 함께 쓴다.
 * 레시피의 source·fridgeMatches는 만든 시점 값이라 요리 완료·되돌리기 뒤에도 바뀌지 않아서 이 값으로 표시를 맞춘다.
 * 컴포넌트 파일에서 함수를 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { getCookingCandidates } from "../../api/cooking";

// 재료 이름별로 지금 냉장고에 맞는 재료가 있는지. 기본 양념처럼 응답에 없는 재료는 들어 있지 않다.
// 레시피 추천처럼 유통기한이 지난 재료는 없는 재료로 본다.
// expiresAt: 재료 이름별로 유통기한이 지나지 않은 냉장고 재료 중 가장 빠른 유통기한. 유통기한이 없는 재료는 들어 있지 않다.
// emoji: 재료 이름별로 냉장고 재료의 이모지. 레시피 재료에는 이모지가 없어 상세 화면 재료 줄에 이 값을 쓴다.
export type Holdings = {
  recipeId: number;
  owned: Map<string, boolean>;
  expiresAt: Map<string, string>;
  emoji: Map<string, string>;
};

export async function getHoldings(recipeId: number): Promise<Holdings> {
  const ingredients = await getCookingCandidates(recipeId);
  // 후보는 유통기한이 지나지 않은 재료부터 빠른 순으로 와서, 유통기한이 있는 첫 후보가 가장 급하다.
  const expiresAt = new Map<string, string>();
  for (const item of ingredients) {
    const soonest = item.candidates.find((candidate) => !candidate.expired && candidate.expiresAt)?.expiresAt;
    if (soonest && !expiresAt.has(item.name)) expiresAt.set(item.name, soonest);
  }
  const emoji = new Map<string, string>();
  for (const item of ingredients) {
    const found = item.candidates.find((candidate) => candidate.emoji)?.emoji;
    if (found) emoji.set(item.name, found);
  }
  return {
    recipeId,
    emoji,
    owned: new Map(ingredients.map((item) => [item.name, item.candidates.some((candidate) => !candidate.expired)])),
    expiresAt,
  };
}
