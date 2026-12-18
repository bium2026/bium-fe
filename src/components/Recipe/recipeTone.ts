/*
 * 추천 목록 줄 왼쪽의 작은 레시피 그림 칸 배경색을 정한다.
 * 레시피 id로 파스텔 색을 골라서 같은 레시피는 늘 같은 색이 된다.
 */
const recipeTones = [
  "var(--block-cream)",
  "var(--block-mint)",
  "var(--block-coral)",
  "var(--block-pink)",
];

export function getRecipeTone(recipeId: number) {
  return recipeTones[recipeId % recipeTones.length];
}
