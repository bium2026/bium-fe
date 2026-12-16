/*
 * 영양 정보의 g 값을 화면 문구로 바꾼다. 냉장고 영양 차트와 레시피 상세 화면이 함께 쓴다.
 */

// 서버 값은 소수 둘째 자리까지 와서 g은 소수 한 자리로 보여 준다.
export function roundGram(value: number) {
  return Math.round(value * 10) / 10;
}

// 값이 없으면 "-"로 보여 준다.
export function formatGram(value: number | null) {
  return value === null ? "-" : `${roundGram(value)}g`;
}
