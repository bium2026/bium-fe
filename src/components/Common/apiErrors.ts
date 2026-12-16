/*
 * 여러 화면이 서버 오류(ApiError)를 같은 기준으로 나누는 함수다.
 */
import { ApiError, NETWORK_ERROR } from "../../api/client";

// 화면 데이터를 불러오지 못했을 때 보여 줄 문구다. 연결 문제면 그 안내를, 나머지는 새로고침 안내를 보여 준다.
export function getLoadErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.code === NETWORK_ERROR) return error.message;
  return "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.";
}

// 그사이 다른 멤버가 고치거나 지운 재료라 다시 시도해도 같은 결과라서, 냉장고를 새로 불러와야 하는 오류다.
export function isStaleItemError(error: unknown) {
  return (
    error instanceof ApiError && (error.code === "CONCURRENT_MODIFICATION" || error.code === "FRIDGE_ITEM_NOT_FOUND")
  );
}

// 서버가 준 안내(다른 멤버가 먼저 수정, 없는 재료, 입력 오류 등)를 그대로 보여 주고, 서버 오류가 아니면 fallback을 보여 준다.
export function getApiErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}
