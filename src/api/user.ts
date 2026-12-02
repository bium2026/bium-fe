/*
 * 로그인한 사람의 계정 API다.
 * 요청·응답 형식은 백엔드 UserController(/api/users/me)의 DTO를 따른다.
 */
import { request } from "./client";
import type { LoginResponse } from "./auth";

export type MyProfile = {
  // 아이디로 로그인하던 때 만든 계정이면 비어 있을 수 있다.
  email: string | null;
  nickname: string;
};

export function getMyProfile() {
  return request<MyProfile>("/api/users/me");
}

// 서버가 앞뒤 공백을 지운 뒤 가입 때와 같은 규칙(2~10자)으로 검사한다. 냉장고 이름은 바꾸지 않는다.
// 실패: INVALID_INPUT(400)
export function changeNickname(nickname: string) {
  return request<MyProfile>("/api/users/me/nickname", { method: "PATCH", body: { nickname } });
}

// 새 비밀번호는 가입 때와 같은 규칙(공백 없이 영문·숫자를 넣은 8~20자)으로 검사한다.
// 성공하면 다른 기기의 로그인은 끊기고, 이 기기에서 쓸 새 토큰을 로그인 응답과 같은 형식으로 준다.
// 실패: WRONG_PASSWORD(400, 지금 비밀번호가 틀림), SAME_PASSWORD(400, 지금과 같은 비밀번호), INVALID_INPUT(400)
export function changePassword(currentPassword: string, newPassword: string) {
  return request<LoginResponse>("/api/users/me/password", { method: "PATCH", body: { currentPassword, newPassword } });
}
