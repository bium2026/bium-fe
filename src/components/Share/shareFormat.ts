/*
 * 냉장고 공유 화면의 날짜·코드 표시 형식과 오류 안내 문구를 정한다.
 */
import { ApiError, NETWORK_ERROR } from "../../api/client";

const CODE_LENGTH = 8;

// 사람이 읽기 쉽게 네 글자씩 끊어 보여 준다. 저장·전송은 붙인 값으로 한다.
export function formatInviteCode(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

// 복사해 붙여 넣으면 하이픈·공백·소문자가 섞일 수 있어 정리한 뒤 검사한다.
export function normalizeInviteCode(value: string) {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function getInviteCodeError(code: string) {
  if (!code) return "초대 코드를 입력해 주세요.";
  if (!new RegExp(`^[A-Z0-9]{${CODE_LENGTH}}$`).test(code)) return `초대 코드는 영문·숫자 ${CODE_LENGTH}자리예요.`;
  return "";
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function formatJoinedDate(value: string) {
  const date = new Date(value);
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} 참여`;
}

// 서버는 시간대 없는 한국 시각을 주므로, 다른 표시 함수처럼 new Date로 기기 시각에 맞춰 읽어 비교한다.
export function isExpired(expiresAt: string, now: number) {
  return new Date(expiresAt).getTime() <= now;
}

export function formatExpiresAt(value: string) {
  const date = new Date(value);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${pad(date.getHours())}:${pad(date.getMinutes())}까지`;
}

// 하루 안의 기록은 몇 분·몇 시간 전으로, 그 전 기록은 날짜로 보여 준다.
export function formatActivityTime(value: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  const date = new Date(value);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// 활동 기록을 날짜별로 묶을 때 쓰는 제목이다. 서머타임이 있는 기기에서도 하루 차이가 맞도록 반올림한다.
export function getActivityDay(value: string, now = Date.now()) {
  const date = new Date(value);
  const today = new Date(now);
  const startOfDay = (target: Date) => new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const days = Math.round((startOfDay(today) - startOfDay(date)) / (24 * 60 * 60 * 1000));
  const year = date.getFullYear() === today.getFullYear() ? "" : `${date.getFullYear()}년 `;
  const dateText = `${year}${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}요일`;
  const prefix = days <= 0 ? "오늘 · " : days === 1 ? "어제 · " : "";
  return { title: `${prefix}${dateText}`, isToday: days <= 0 };
}

// 날짜 제목 아래 지난 기록은 그날 몇 시였는지만 보여 준다.
export function formatClockTime(value: string) {
  const date = new Date(value);
  const hours = date.getHours();
  return `${hours < 12 ? "오전" : "오후"} ${hours % 12 || 12}:${pad(date.getMinutes())}`;
}

// 앞말의 마지막 글자에 받침이 있으면 '을', 없으면 '를'을 붙인다. 한글로 끝나지 않으면 둘 다 적는다.
export function getObjectParticle(word: string) {
  const offset = word.charCodeAt(word.length - 1) - 0xac00;
  if (Number.isNaN(offset) || offset < 0 || offset > 11171) return "을(를)";
  return offset % 28 === 0 ? "를" : "을";
}

// 서버 문구 대신 화면 말투로, 무엇이 문제고 어떻게 하면 되는지 알려 준다.
const shareErrorMessages: Partial<Record<string, string>> = {
  FRIDGE_NOT_FOUND: "이 냉장고에 더 이상 속해 있지 않아요. 주인이 내보냈을 수 있어요.",
  FRIDGE_OWNER_ONLY: "냉장고 주인만 할 수 있어요.",
  OWNER_CANNOT_LEAVE: "주인은 냉장고에서 나가거나 내보내질 수 없어요. 나가려면 먼저 다른 멤버에게 주인을 넘겨 주세요.",
  FRIDGE_MEMBER_NOT_FOUND: "이미 냉장고를 나간 멤버예요. 화면을 새로고침해 주세요.",
  ALREADY_FRIDGE_OWNER: "이미 이 냉장고의 주인이에요.",
  INVITE_NOT_FOUND: "초대 코드를 찾을 수 없어요. 받은 코드를 다시 확인해 주세요.",
  INVITE_EXPIRED: "만료됐거나 새 코드로 바뀐 초대 코드예요. 주인에게 새 코드를 받아 주세요.",
  ALREADY_FRIDGE_MEMBER: "이미 참여한 냉장고예요. 헤더의 냉장고 목록에서 바꿔 볼 수 있어요.",
};

// 모르는 오류는 화면마다 정한 문구로 다시 시도를 안내한다.
export function getShareErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === NETWORK_ERROR) return error.message;
  return shareErrorMessages[error.code] ?? fallback;
}

// 코드 검사 실패(INVALID_INPUT)와 형식이 틀린 요청 본문(BAD_REQUEST)이 모두 400으로 와서 오류 코드 대신 상태로 본다.
export function getJoinErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 400) {
    return "초대 코드 형식이 올바르지 않아요. 받은 코드를 다시 확인해 주세요.";
  }
  return getShareErrorMessage(error, "냉장고에 참여하지 못했어요. 잠시 후 다시 시도해 주세요.");
}
