/*
 * 유통기한 남은 날을 세고, 표기(D-n·D-day·D+n)와 급함 단계를 정하는 한 곳이다.
 * 냉장고 재료 카드, 피드 냉장고, 레시피의 곧 먹어야 할 재료 칩, 장본 음식 유통기한 칩이 모두 이 기준을 쓴다.
 * 컴포넌트 파일에서 함수를 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import type { ChipTone, ChipVariant } from "./Chip";

const DAY_MS = 24 * 60 * 60 * 1000;

// "YYYY-MM-DD"를 new Date()에 그대로 넣으면 UTC 자정으로 읽혀서, 지역 날짜로 바꿔 오늘과 비교한다.
export function getDaysLeft(expiresAt: string) {
  const [year, month, day] = expiresAt.split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(year, month - 1, day);
  // 서머타임이 있는 지역에서는 하루가 23·25시간일 수 있어 반올림한다.
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

// "YYYY-MM-DD"가 달력에 있는 날짜인지 검사한다. 날짜 입력칸은 2026-02-30처럼 없는 날짜를 빈칸으로 보여 주므로,
// 화면에 보이는 값과 저장하는 값이 어긋나지 않게 없는 날짜는 빈 값으로 둔다.
export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// 급함 단계. 지남 → 지남, D-day~D-3 → 급함, D-4~D-5 → 곧, D-6부터 → 여유.
// 급함(D-3까지)은 알림이 보내는 범위와 같고, 냉장고 카드 애니메이션도 이 단계를 따른다(급함=흔들림·냄새, 곧=통통 튀기).
// 곧(D-5까지)은 레시피 화면이 곧 먹어야 할 재료로 고르는 범위(URGENT_DAYS)와 같다.
export type Freshness = "expired" | "urgent" | "soon" | "safe";

export function getFreshness(daysLeft: number): Freshness {
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 3) return "urgent";
  if (daysLeft <= 5) return "soon";
  return "safe";
}

export const freshnessTone: Record<Freshness, ChipTone> = {
  expired: "danger",
  urgent: "danger",
  soon: "warning",
  safe: "success",
};

// 오늘까지(D-day)와 지난 것만 바탕을 채운 칩으로 두고, 나머지는 앞 점 색으로 나눈다.
export function getExpiryChip(daysLeft: number): { tone: ChipTone; variant: ChipVariant } {
  return { tone: freshnessTone[getFreshness(daysLeft)], variant: daysLeft <= 0 ? "solid" : "status" };
}

export function formatDday(daysLeft: number) {
  if (daysLeft < 0) return `D+${Math.abs(daysLeft)}`;
  if (daysLeft === 0) return "D-day";
  return `D-${daysLeft}`;
}

// 화면 읽기 프로그램이 "D+2" 대신 읽을 문장
export function describeDday(daysLeft: number) {
  if (daysLeft < 0) return `유통기한 ${Math.abs(daysLeft)}일 지남`;
  if (daysLeft === 0) return "오늘까지";
  return `유통기한 ${daysLeft}일 남음`;
}
