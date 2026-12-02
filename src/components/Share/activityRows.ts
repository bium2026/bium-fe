/*
 * 활동 기록을 화면에 보여 줄 줄로 묶는 규칙이다. 공유 화면의 최근 기록 미리 보기와 활동 기록 화면이 함께 쓴다.
 * 요리로 줄이거나 되돌린 기록은 재료마다 한 줄씩 오는데, 되돌리기는 요리 단위라서 같은 요리는 한 줄로 묶는다.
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
import type { Activity, ActivityAction } from "../../api/fridgeShare";

// 활동 기록 한 줄. 요리 기록은 같은 요리의 재료 이름을 itemNames에 모은다.
export type ActivityRow = Activity & { itemNames: string[] };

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

// 같은 요리의 같은 동작을 맨 처음(가장 최근) 줄에 모은다. 서버는 재료를 넣은 반대 순서로 주므로 이름 순서를 되돌린다.
// 더 보기로 이어 붙인 기록까지 한꺼번에 묶어서, 같은 요리가 페이지 사이에서 나뉘어 와도 한 줄로 보인다.
export function groupActivities(activities: Activity[]) {
  const rows: ActivityRow[] = [];
  const cookingRows = new Map<string, ActivityRow>();
  for (const activity of activities) {
    // 서버에 새 동작이 먼저 생기면 화면이 모르는 값이 온다. 보여 줄 문구가 없어 그 줄은 건너뛴다.
    if (!(activity.action in actionMeta)) continue;
    const itemNames = activity.itemName ? [activity.itemName] : [];
    if (activity.cookingLogId === null) {
      rows.push({ ...activity, itemNames });
      continue;
    }
    const key = `${activity.cookingLogId}-${activity.action}`;
    const row = cookingRows.get(key);
    if (row) {
      row.itemNames.unshift(...itemNames);
    } else {
      const newRow = { ...activity, itemNames };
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
