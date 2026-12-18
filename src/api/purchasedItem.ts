/*
 * 장본 음식(냉장고에 넣기 전 단계) API다.
 * 요청·응답 형식은 백엔드 PurchasedItemController의 DTO를 따른다.
 * 장본 음식은 냉장고에 묶여 있어, 냉장고 멤버가 담은 재료를 함께 보고 뺄 수 있다.
 */
import { request } from "./client";
import type { FridgeItemResponse, SectionType, StorageType } from "./fridge";

// 도감 재료에서만 담을 수 있고 도감 재료는 이모지·기본 유통기한이 필수라서 null이 오지 않는다.
export type PurchasedItem = {
  id: number;
  name: string;
  emoji: string;
  // 담은 도감 재료에 올린 사진 주소. 없으면 null이고 emoji를 보여 준다.
  imageUrl: string | null;
  // "YYYY-MM-DD", 담은 날부터 도감의 기본 유통기한을 더한 날
  expiresAt: string;
};

type PurchasedItemListResponse = {
  items: PurchasedItem[];
};

// 아직 냉장고로 옮기지 않은 장본 음식을 최근에 담은 순서로 준다.
// 실패: FRIDGE_NOT_FOUND(404)
export async function getPurchasedItems(fridgeId: number) {
  const { items } = await request<PurchasedItemListResponse>(`/api/fridges/${fridgeId}/purchased-items`);
  return items;
}

// 도감 재료를 오늘 산 것으로 담는다. 같은 재료를 여러 번 담아도 막지 않는다.
// 실패: FRIDGE_NOT_FOUND(404), CATALOG_NOT_FOUND(404)
export function addPurchasedItem(fridgeId: number, catalogId: number) {
  return request<PurchasedItem>(`/api/fridges/${fridgeId}/purchased-items`, {
    method: "POST",
    body: { catalogId },
  });
}

// 장본 음식의 유통기한("YYYY-MM-DD")을 바꾸고 바뀐 장본 음식을 돌려준다. 냉장고 멤버면 누구나 바꿀 수 있다.
// 실패: INVALID_INPUT(400, 빈 날짜나 오늘보다 앞선 날짜), PURCHASED_ITEM_NOT_FOUND(404, 이미 옮겼거나 뺀 장본 음식 포함)
export function updatePurchasedItemExpiry(purchasedItemId: number, expiresAt: string) {
  return request<PurchasedItem>(`/api/purchased-items/${purchasedItemId}`, { method: "PATCH", body: { expiresAt } });
}

// 이미 빠졌거나 냉장고로 옮긴 장본 음식이면 PURCHASED_ITEM_NOT_FOUND(404)로 실패한다.
export function removePurchasedItem(purchasedItemId: number) {
  return request<null>(`/api/purchased-items/${purchasedItemId}`, { method: "DELETE" });
}

// 장본 음식을 끌어다 놓은 냉장고 위치. index는 놓을 칸 안에서 0부터 센 위치다.
export type PurchasedItemMoveRequest = {
  storage: StorageType;
  section: SectionType;
  index: number;
};

// 같은 이름·아이콘과 장본 음식의 유통기한으로 냉장고 재료를 만들어 돌려주고, 장본 음식 목록에서는 빠진다.
// 실패: PURCHASED_ITEM_NOT_FOUND(404, 이미 옮겼거나 뺀 장본 음식 포함)
export function movePurchasedItem(purchasedItemId: number, body: PurchasedItemMoveRequest) {
  return request<FridgeItemResponse>(`/api/purchased-items/${purchasedItemId}/move`, { method: "POST", body });
}
