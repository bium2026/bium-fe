/*
 * 활동 기록을 화면에 보여 줄 줄로 묶는 규칙이다. 공유 화면의 최근 기록 미리 보기와 활동 기록 화면이 함께 쓴다.
 * 요리로 줄이거나 되돌린 기록은 재료마다 한 줄씩 오는데, 되돌리기는 요리 단위라서 같은 요리는 한 줄로 묶는다.
 * 같은 사람이 같은 재료에 같은 일을 연달아 한 기록(오이를 여러 번 옮김 등)도 한 줄로 묶고, 펼치면 각 시각을 보여 준다.
 * 옮긴 기록은 "냉장실 → 냉동실"처럼 옮기기 전·후 위치를 함께 보여 준다.
 */
import {
  ArrowRightLeft,
  CookingPot,
  Crown,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SectionType, StorageType } from "../../api/fridge";
import type { Activity, ActivityAction } from "../../api/fridgeShare";
import { sectionIds, sectionType, storageZone } from "../Fridge/fridgeLayout";
import { sectionTitle, zoneMeta } from "../Fridge/fridgeZones";
import { getActivityDay } from "./shareFormat";

// 활동 기록 한 줄. 요리 기록은 같은 요리의 재료 이름을 itemNames에 모은다.
// repeats는 이 줄로 묶은 연달은 기록이다(최근 순, 첫 기록이 이 줄 자신). 묶지 않은 줄은 자기 하나만 둔다.
export type ActivityRow = Activity & { itemNames: string[]; repeats: Activity[] };

export type ActivityFilter = "all" | "add" | "edit" | "out" | "cook" | "member";

const MAX_SHOWN_ITEM_NAMES = 3;

export const activityFilters: { id: ActivityFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "add", label: "넣기" },
  { id: "edit", label: "수정·이동" },
  { id: "out", label: "빼기" },
  { id: "cook", label: "요리" },
  { id: "member", label: "멤버" },
];

export const actionMeta: Record<ActivityAction, { icon: LucideIcon; verb: string; filter: ActivityFilter }> = {
  ADD: { icon: Plus, verb: "넣었어요", filter: "add" },
  UPDATE: { icon: Pencil, verb: "수정했어요", filter: "edit" },
  MOVE: { icon: ArrowRightLeft, verb: "옮겼어요", filter: "edit" },
  DELETE: { icon: Trash2, verb: "뺐어요", filter: "out" },
  DEDUCT: { icon: CookingPot, verb: "요리에 썼어요", filter: "cook" },
  RESTORE: { icon: RotateCcw, verb: "요리 전으로 되돌렸어요", filter: "cook" },
  JOIN: { icon: LogIn, verb: "냉장고에 참여했어요", filter: "member" },
  LEAVE: { icon: LogOut, verb: "냉장고에서 나갔어요", filter: "member" },
  REMOVE: { icon: UserMinus, verb: "내보냈어요", filter: "member" },
  TRANSFER_OWNER: { icon: Crown, verb: "주인을 넘겼어요", filter: "member" },
};

// 바로 앞 기록과 같은 사람·같은 재료·같은 동작이고 같은 날이면 이어서 묶는다. 요리 기록은 요리 단위로 따로 묶는다.
function isRepeatOf(activity: Activity, prev: Activity) {
  return (
    activity.cookingLogId === null &&
    prev.cookingLogId === null &&
    activity.itemName !== null &&
    activity.itemName === prev.itemName &&
    activity.nickname === prev.nickname &&
    activity.action === prev.action &&
    getActivityDay(activity.createdAt).title === getActivityDay(prev.createdAt).title
  );
}

// 같은 요리의 같은 동작을 맨 처음(가장 최근) 줄에 모은다. 서버는 재료를 넣은 반대 순서로 주므로 이름 순서를 되돌린다.
// 더 보기로 이어 붙인 기록까지 한꺼번에 묶어서, 같은 요리나 연달은 기록이 페이지 사이에서 나뉘어 와도 한 줄로 보인다.
export function groupActivities(activities: Activity[]) {
  const rows: ActivityRow[] = [];
  const cookingRows = new Map<string, ActivityRow>();
  let prev: { activity: Activity; row: ActivityRow } | null = null;
  for (const activity of activities) {
    // 서버에 새 동작이 먼저 생기면 화면이 모르는 값이 온다. 보여 줄 문구가 없어 그 줄은 건너뛰고, 연달은 묶음도 끊는다.
    if (!(activity.action in actionMeta)) {
      prev = null;
      continue;
    }
    if (prev && isRepeatOf(activity, prev.activity)) {
      prev.row.repeats.push(activity);
      prev = { activity, row: prev.row };
      continue;
    }
    const itemNames = activity.itemName ? [activity.itemName] : [];
    if (activity.cookingLogId === null) {
      const newRow = { ...activity, itemNames, repeats: [activity] };
      rows.push(newRow);
      prev = { activity, row: newRow };
      continue;
    }
    prev = null;
    const key = `${activity.cookingLogId}-${activity.action}`;
    const row = cookingRows.get(key);
    if (row) {
      row.itemNames.unshift(...itemNames);
    } else {
      const newRow = { ...activity, itemNames, repeats: [activity] };
      cookingRows.set(key, newRow);
      rows.push(newRow);
    }
  }
  return rows;
}

export function getItemNamesText(itemNames: string[]) {
  const shown = itemNames.slice(0, MAX_SHOWN_ITEM_NAMES).join(", ");
  const hiddenCount = itemNames.length - MAX_SHOWN_ITEM_NAMES;
  return hiddenCount > 0 ? `${shown} 외 ${hiddenCount}개` : shown;
}

// 선반은 보관 위치만으로 알 수 있어 이름을 빼지만, 같은 보관 위치 안에서 옮겼으면 칸을 구분하도록 선반도 적는다.
function getPlaceName(storage: StorageType, section: SectionType | null, showShelf: boolean) {
  const zoneTitle = zoneMeta[storageZone[storage]].title;
  const sectionId = sectionIds.find((id) => sectionType[id] === section);
  if (!sectionId || (sectionId === "shelf" && !showShelf)) return zoneTitle;
  return `${zoneTitle} ${sectionTitle[sectionId]}`;
}

// 옮긴 기록의 "냉장실 → 냉동실". 위치 값이 없는 예전 기록과 다른 동작은 null이다.
export function getMovePlaceText({ action, fromStorage, toStorage, fromSection, toSection }: Activity) {
  if (action !== "MOVE" || !fromStorage || !toStorage) return null;
  const isSameStorage = fromStorage === toStorage;
  return `${getPlaceName(fromStorage, fromSection, isSameStorage)} → ${getPlaceName(toStorage, toSection, isSameStorage)}`;
}

// 묶은 줄은 옮긴 위치가 모두 같을 때만 줄 머리에 위치를 적는다. 다르면 펼친 각 시각 옆에서 보여 준다.
export function getRowPlaceText(row: ActivityRow) {
  const placeText = getMovePlaceText(row);
  return row.repeats.every((repeat) => getMovePlaceText(repeat) === placeText) ? placeText : null;
}
