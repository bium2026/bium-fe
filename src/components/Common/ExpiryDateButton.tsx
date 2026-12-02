/*
 * 장본 음식의 유통기한을 보여 주고, 누르면 기기의 날짜 고르기를 열어 바로 저장하는 버튼이다.
 * 남은 날짜는 내 냉장고 재료 배지와 같은 기준의 D-n 상태 칩으로, 날짜는 옆에 옅은 보조 글자로 보여 준다.
 * 냉장고 화면의 장본 음식 패널과 도감의 장본 음식 칸이 함께 쓴다.
 * 저장하는 동안에는 고른 날짜를 보여 주고 다시 고르지 못하게 막는다. 실패하면 원래 날짜로 돌아가고 아래에 이유를 보여 준다.
 */
import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { CalendarDays } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { formatDate, getDateAfter } from "../Library/libraryDate";
import { getBadgeDescription, getBadgeText, getDaysLeft, getFreshness, type Freshness } from "../Fridge/fridgeLayout";
import Chip, { type ChipTone } from "./Chip";

// 냉장고 재료 배지와 같게, 오늘까지와 지난 것만 채운 칩으로 두고 나머지는 앞 점 색으로 나눈다.
const freshnessTone: Record<Freshness, ChipTone> = {
  expired: "danger",
  urgent: "danger",
  soon: "warning",
  safe: "success",
};

type ExpiryDateButtonProps = {
  name: string;
  // "YYYY-MM-DD", 서버에 저장된 유통기한
  expiresAt: string;
  disabled?: boolean;
  // 저장하고 목록을 고친다. 실패하면 이 버튼이 오류를 보여 주도록 그대로 던진다.
  onSave: (date: string) => Promise<void>;
};

function getErrorMessage(error: unknown) {
  // 날짜가 오늘보다 앞서거나 비었으면 서버가 이유를 알려 준다.
  if (error instanceof ApiError && (error.code === "INVALID_INPUT" || error.code === NETWORK_ERROR)) {
    return error.message;
  }
  return "유통기한을 바꾸지 못했어요. 다시 시도해 주세요.";
}

function ExpiryDateButton({ name, expiresAt, disabled = false, onSave }: ExpiryDateButtonProps) {
  // 저장을 기다리는 동안 보여 줄 고른 날짜. null이면 서버에 저장된 날짜를 보여 준다.
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  // 상태는 다음 렌더에서야 바뀌어서, 그 사이 들어온 두 번째 선택도 막으려고 바로 바뀌는 값을 함께 둔다.
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const today = getDateAfter(0);
  const shownDate = pendingDate ?? expiresAt;
  const daysLeft = getDaysLeft(shownDate);

  const handleChange = async (next: string) => {
    // 지운 값이나 키보드로 넣은 지난 날짜는 받지 않는다. 입력은 저장된 날짜로 그대로 남는다.
    if (savingRef.current || !next || next < today || next === expiresAt) return;
    savingRef.current = true;
    setPendingDate(next);
    setError("");
    try {
      await onSave(next);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      savingRef.current = false;
      setPendingDate(null);
    }
  };

  return (
    <Wrap>
      {/* 날짜 칸을 누르거나 끌면 냉장고 화면의 음식 끌기가 시작되지 않게 막는다. */}
      <DateField onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
        <Chip size="sm" variant={daysLeft <= 0 ? "solid" : "status"} tone={freshnessTone[getFreshness(daysLeft)]}>
          {getBadgeText(daysLeft)}
        </Chip>
        <DateText>
          <CalendarDays size={13} aria-hidden="true" />
          {formatDate(shownDate)}
        </DateText>
        <DateInput
          type="date"
          aria-label={`${name} 유통기한, ${getBadgeDescription(daysLeft)}`}
          aria-busy={pendingDate !== null}
          value={shownDate}
          min={today}
          required
          disabled={disabled || pendingDate !== null}
          onChange={(event) => handleChange(event.target.value)}
        />
      </DateField>
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Wrap>
  );
}

export default ExpiryDateButton;

const Wrap = styled.div`
  min-width: 0;
  display: grid;
  justify-items: start;
  gap: 4px;
`;

// 칩과 날짜 글자 위에 투명한 날짜 칸을 덮어, 어디를 눌러도 기기의 날짜 고르기가 열린다.
const DateField = styled.label`
  position: relative;
  max-width: 100%;
  min-height: 26px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  cursor: pointer;

  &:focus-within {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
  }

  &:has(input:disabled) {
    cursor: not-allowed;
    opacity: 0.4;
  }
`;

const DateText = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);

  label:hover > & {
    color: var(--text);
  }
`;

const DateInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  border: 0;
  padding: 0;
  cursor: inherit;

  &::-webkit-calendar-picker-indicator {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    cursor: inherit;
  }
`;

const ErrorText = styled.p`
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--danger);
  word-break: keep-all;
`;
