/*
 * 냉장고 재료를 불러와 유통기한이 가까운 재료를 고른다. 레시피 화면의 "곧 먹어야 할 재료" 칩과 추천 목록 배지가 함께 쓴다.
 * 컴포넌트 파일에서 함수를 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { getFridgeItems, type FridgeContentsResponse, type FridgeItemResponse } from "../../api/fridge";

export const URGENT_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export type UrgentItem = FridgeItemResponse & { daysLeft: number };

export type FridgeItemsView =
  | { status: "loading" }
  // isFridgeGone: 화면을 연 뒤 그 냉장고에서 나갔거나 내보내져 같은 fridgeId로는 계속 실패하는 경우
  | { status: "error"; isFridgeGone: boolean }
  // urgentItems: 오늘부터 D-5까지인 재료를 가까운 순서로 모두 담는다.
  | { status: "success"; urgentItems: UrgentItem[]; itemCount: number };

// 다시 불러오기를 누르거나 냉장고가 바뀌면 requestKey가 바뀌어, 이전 결과 대신 로딩을 보여 준다.
type ItemsResult = { requestKey: string } & (
  | { contents: FridgeContentsResponse }
  | { failed: true; isFridgeGone: boolean }
);

// "YYYY-MM-DD"를 new Date()에 그대로 넣으면 UTC 자정으로 읽혀서, 지역 날짜로 바꿔 오늘과 비교한다.
export function getDaysLeft(expiresAt: string) {
  const [year, month, day] = expiresAt.split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(year, month - 1, day);
  // 서머타임이 있는 지역에서는 하루가 23·25시간일 수 있어 반올림한다.
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

export function formatDaysLeft(daysLeft: number) {
  return daysLeft === 0 ? "오늘" : `D-${daysLeft}`;
}

// 재료 목록은 구역·칸별로 나뉘어 오므로, 어디에 있든 유통기한만 보고 고르도록 한데 모은다.
function getAllItems({ fridge, freezer, room }: FridgeContentsResponse) {
  return [fridge, freezer, room].flatMap((storage) => [...storage.center, ...storage.leftDoor, ...storage.rightDoor]);
}

function getUrgentItems(items: FridgeItemResponse[]) {
  return items
    .flatMap((item) => (item.expiresAt ? [{ ...item, daysLeft: getDaysLeft(item.expiresAt) }] : []))
    .filter((item) => item.daysLeft >= 0 && item.daysLeft <= URGENT_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

// fridgeId가 null이면(냉장고를 아직 모르면) 요청하지 않고 로딩으로 둔다.
export function useFridgeItems(fridgeId: number | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ItemsResult | null>(null);
  const requestKey = `${fridgeId}-${attempt}`;

  useEffect(() => {
    if (fridgeId === null) return;
    let ignore = false;
    getFridgeItems(fridgeId).then(
      (contents) => {
        if (!ignore) setResult({ requestKey, contents });
      },
      (error: unknown) => {
        if (ignore) return;
        const isFridgeGone = error instanceof ApiError && error.code === "FRIDGE_NOT_FOUND";
        setResult({ requestKey, failed: true, isFridgeGone });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, requestKey]);

  const reload = () => setAttempt((prev) => prev + 1);

  let view: FridgeItemsView;
  if (fridgeId === null || result?.requestKey !== requestKey) {
    view = { status: "loading" };
  } else if ("failed" in result) {
    view = { status: "error", isFridgeGone: result.isFridgeGone };
  } else {
    const items = getAllItems(result.contents);
    view = { status: "success", urgentItems: getUrgentItems(items), itemCount: items.length };
  }
  return { view, reload };
}
