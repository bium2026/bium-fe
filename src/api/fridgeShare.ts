/*
 * 냉장고 공유(초대 코드·참여·멤버·활동 기록) API다.
 * 요청·응답 형식은 백엔드 FridgeInviteController, FridgeMemberController, ActivityLogController의 DTO를 따른다.
 * 초대 코드 만들기·내보내기는 주인만, 나가기는 멤버만 할 수 있다. 멤버가 아닌 냉장고는 모두 FRIDGE_NOT_FOUND(404)로 실패한다.
 */
import type { Fridge, MemberRole, SectionType, StorageType } from "./fridge";
import { request, requestNoContent } from "./client";

export type InviteCode = {
  // 영문 대문자·숫자 8자
  code: string;
  // 만든 때부터 24시간 뒤
  expiresAt: string;
};

export type FridgeMember = {
  userId: number;
  nickname: string;
  role: MemberRole;
  joinedAt: string;
  // 화면은 내 userId를 몰라서, 요청한 사람의 줄인지 서버가 알려 준다.
  isMe: boolean;
};

// MOVE는 재료를 다른 칸으로 옮긴 기록이다. 같은 칸 안에서 순서만 바꾸면 남지 않는다.
// REMOVE는 주인이 멤버를 내보낸 기록이다. 스스로 나간 기록은 LEAVE다.
// TRANSFER_OWNER는 주인이 다른 멤버에게 주인을 넘긴 기록이다.
export type ActivityAction =
  | "ADD"
  | "UPDATE"
  | "MOVE"
  | "DELETE"
  | "DEDUCT"
  | "RESTORE"
  | "JOIN"
  | "LEAVE"
  | "REMOVE"
  | "TRANSFER_OWNER";

export type Activity = {
  id: number;
  nickname: string;
  action: ActivityAction;
  // 참여·나가기처럼 재료가 없는 기록은 null
  itemName: string | null;
  // 요리로 줄이거나 되돌린 기록이면 어느 요리인지 알려 준다. 요리와 상관없는 기록은 null
  cookingLogId: number | null;
  // 이미 되돌린 요리면 true
  undone: boolean;
  // 내보낸 기록(REMOVE)이면 내보내진 멤버, 주인을 넘긴 기록(TRANSFER_OWNER)이면 새 주인의 닉네임이다. nickname은 그 일을 한 주인이다.
  // 나머지 기록은 null이다.
  targetNickname: string | null;
  // 옮긴 기록(MOVE)이면 옮기기 전(from)·후(to)의 보관 위치와 칸이다. 칸만 바뀌어 보관 위치가 같을 수도 있다.
  // MOVE가 아닌 기록과 이 값이 생기기 전에 남은 MOVE는 모두 null이다.
  fromStorage: StorageType | null;
  toStorage: StorageType | null;
  fromSection: SectionType | null;
  toSection: SectionType | null;
  createdAt: string;
};

// 새로 만들면 이전 코드는 바로 쓸 수 없게 된다.
// 실패: FRIDGE_OWNER_ONLY(403), FRIDGE_NOT_FOUND(404)
export function createInvite(fridgeId: number) {
  return request<InviteCode>(`/api/fridges/${fridgeId}/invites`, { method: "POST" });
}

// 지금 쓸 수 있는 코드가 없으면 null을 준다.
// 실패: FRIDGE_OWNER_ONLY(403), FRIDGE_NOT_FOUND(404)
export function getActiveInvite(fridgeId: number) {
  return request<InviteCode | null>(`/api/fridges/${fridgeId}/invites/active`);
}

// 멤버로 들어간 냉장고를 냉장고 목록(GET /api/fridges)과 같은 모양으로 준다. 소문자·앞뒤 공백은 서버도 무시한다.
// 실패: INVALID_INPUT(400), INVITE_NOT_FOUND(404), ALREADY_FRIDGE_MEMBER(409), INVITE_EXPIRED(410, 새 코드로 바뀐 코드 포함)
export function joinFridge(code: string) {
  return request<Fridge>("/api/fridges/join", { method: "POST", body: { code } });
}

// 주인이 맨 앞, 나머지는 참여한 순서로 준다.
// 실패: FRIDGE_NOT_FOUND(404)
export function getFridgeMembers(fridgeId: number) {
  return request<FridgeMember[]>(`/api/fridges/${fridgeId}/members`);
}

// 내보낸 사람이 같은 코드로 다시 들어오지 못하게 서버가 지금 초대 코드도 함께 끈다.
// 실패: FRIDGE_OWNER_ONLY(403), FRIDGE_NOT_FOUND·FRIDGE_MEMBER_NOT_FOUND(404), OWNER_CANNOT_LEAVE(409)
export function removeFridgeMember(fridgeId: number, userId: number) {
  return requestNoContent(`/api/fridges/${fridgeId}/members/${userId}`, { method: "DELETE" });
}

// 주인만 지금 멤버에게 넘길 수 있다. 넘기면 나는 멤버가 되고, 넘긴 뒤의 멤버 목록(새 주인이 맨 앞)을 준다.
// 실패: FRIDGE_OWNER_ONLY(403), FRIDGE_NOT_FOUND·FRIDGE_MEMBER_NOT_FOUND(404), ALREADY_FRIDGE_OWNER(409)
export function transferFridgeOwner(fridgeId: number, userId: number) {
  return request<FridgeMember[]>(`/api/fridges/${fridgeId}/members/${userId}/owner`, { method: "PUT" });
}

// 실패: FRIDGE_NOT_FOUND(404), OWNER_CANNOT_LEAVE(409)
export function leaveFridge(fridgeId: number) {
  return requestNoContent(`/api/fridges/${fridgeId}/members/me`, { method: "DELETE" });
}

export type ActivityPage = {
  activities: Activity[];
  // 다음 페이지가 없으면 null이다. 있으면 다음 요청의 cursor로 그대로 보낸다.
  nextCursor: number | null;
};

// cursor가 null이면 최근 기록부터, 있으면 그 기록보다 오래된 기록부터 50개씩 준다.
// 요리 하나로 남은 기록이 페이지 사이에서 나뉘지 않게 50개를 넘겨 줄 수 있다.
// 실패: INVALID_INPUT(400, 다른 냉장고의 cursor), FRIDGE_NOT_FOUND(404)
export function getActivities(fridgeId: number, cursor: number | null = null) {
  const query = cursor === null ? "" : `?cursor=${cursor}`;
  return request<ActivityPage>(`/api/fridges/${fridgeId}/activities${query}`);
}
