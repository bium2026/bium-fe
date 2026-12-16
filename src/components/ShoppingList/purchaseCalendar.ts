/*
 * 구매 예상 달력(PurchaseCalendar)이 쓰는 날짜 계산과 재료 묶기다.
 * 날짜는 모두 지역 날짜 "yyyy-MM-dd" 문자열로 다뤄 시간대 때문에 하루씩 어긋나지 않게 한다.
 */
import type { PurchaseScheduleItem } from "../../api/purchaseSchedule";
import { getDaysLeft } from "../Common/expiry";

export type Month = { year: number; month: number };

// 주기의 최소공배수가 이보다 길면 1년 넘게 뒤라 장보기 계획에 쓸모가 없어 피버타임으로 치지 않는다.
const MAX_FEVER_PERIOD_DAYS = 365;

export function toDateKey({ year, month }: Month, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getMonthOf(dateKey: string): Month {
  const [year, month] = dateKey.split("-").map(Number);
  return { year, month: month - 1 };
}

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getGcd(a: number, b: number): number {
  return b === 0 ? a : getGcd(b, a % b);
}

// 같은 날 산 재료가 둘 이상이면 산 날 + 그 재료들 구매 주기의 최소공배수가 다시 같이 사는 날(피버타임)이다.
// 그날이 이미 지났으면 같은 간격으로 오늘 이후 처음 겹치는 날을 쓴다. 한 날에 여러 묶음이 겹칠 수 있어 날짜마다 재료를 모은다.
function getFeverItemsByDate(items: PurchaseScheduleItem[]) {
  const itemsByPurchase = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    if (item.cycleDays <= 0) continue;
    itemsByPurchase.set(item.lastPurchasedAt, [...(itemsByPurchase.get(item.lastPurchasedAt) ?? []), item]);
  }

  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const [purchasedAt, group] of itemsByPurchase) {
    if (group.length < 2) continue;
    let period = 1;
    for (const item of group) {
      period = (period / getGcd(period, item.cycleDays)) * item.cycleDays;
      if (period > MAX_FEVER_PERIOD_DAYS) break;
    }
    if (period > MAX_FEVER_PERIOD_DAYS) continue;
    const daysSincePurchase = -getDaysLeft(purchasedAt);
    const repeat = Math.max(1, Math.ceil(daysSincePurchase / period));
    const feverDate = addDays(purchasedAt, repeat * period);
    itemsByDate.set(feverDate, [...(itemsByDate.get(feverDate) ?? []), ...group]);
  }
  return itemsByDate;
}

export function getWeekday(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

// 서버는 같은 이름인지 볼 때 공백을 무시하므로 화면에서도 공백을 빼고 비교한다.
export function toNameKey(name: string) {
  return name.replace(/\s+/g, "");
}

export function getListKey(names: string[]) {
  return [...new Set(names.map(toNameKey))].sort().join("\n");
}

// 날짜마다 그날 살 재료를 모은다. 피버타임 날짜와 그날 같이 사는 재료도 따로 돌려준다.
export function groupItemsByDate(items: PurchaseScheduleItem[], todayKey: string) {
  // 이미 지난 재료는 지금 사야 하므로 오늘 칸에 모은다.
  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    const dateKey = item.nextPurchaseDate < todayKey ? todayKey : item.nextPurchaseDate;
    itemsByDate.set(dateKey, [...(itemsByDate.get(dateKey) ?? []), item]);
  }
  const feverItemsByDate = getFeverItemsByDate(items);
  // 피버타임 날에는 같이 사는 재료도 그날 살 재료다. 다음 구매일이 같은 날이라 이미 들어 있는 재료는 한 번만 넣는다.
  for (const [dateKey, feverItems] of feverItemsByDate) {
    const dayItems = itemsByDate.get(dateKey) ?? [];
    const names = new Set(dayItems.map((item) => item.name));
    const extraItems = feverItems.filter((item) => {
      if (names.has(item.name)) return false;
      names.add(item.name);
      return true;
    });
    itemsByDate.set(dateKey, [...dayItems, ...extraItems]);
  }
  return { itemsByDate, feverItemsByDate };
}
