/*
 * 장보기 목록 제목 줄 오른쪽에 붙는 장보는 날 설정이다. 냉장고마다 장보는 요일을 정해 두면 다음 장보는 날까지 며칠 남았는지 보여 준다.
 * 알약 버튼을 누르면 요일 칩이 든 작은 창이 열리고, 요일을 고르면 바로 저장한다.
 * 장보기는 멤버가 함께 하므로 멤버 누구나 바꿀 수 있다.
 */
import { useEffect, useId, useRef, useState } from "react";
import styled from "@emotion/styled";
import { CalendarDays, ChevronDown } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { changeShoppingDay, type DayOfWeek } from "../../api/fridge";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";
import { playSound } from "../../sound/soundEffects";

// jsDay는 Date.getDay() 값(일요일 0)
const days: { id: DayOfWeek; label: string; short: string; jsDay: number }[] = [
  { id: "MONDAY", label: "월요일", short: "월", jsDay: 1 },
  { id: "TUESDAY", label: "화요일", short: "화", jsDay: 2 },
  { id: "WEDNESDAY", label: "수요일", short: "수", jsDay: 3 },
  { id: "THURSDAY", label: "목요일", short: "목", jsDay: 4 },
  { id: "FRIDAY", label: "금요일", short: "금", jsDay: 5 },
  { id: "SATURDAY", label: "토요일", short: "토", jsDay: 6 },
  { id: "SUNDAY", label: "일요일", short: "일", jsDay: 0 },
];

function getNextShoppingText(shoppingDay: DayOfWeek) {
  const day = days.find((item) => item.id === shoppingDay);
  if (!day) return "";
  const daysLeft = (day.jsDay - new Date().getDay() + 7) % 7;
  if (daysLeft === 0) return "오늘이 장보는 날이에요";
  if (daysLeft === 1) return `다음 장보는 날은 ${day.label}, 내일이에요`;
  return `다음 장보는 날은 ${day.label}, ${daysLeft}일 남았어요`;
}

function ShoppingDayCard() {
  const pickerId = useId();
  const pickerTitleId = useId();
  const list = useFridgeStore((state) => state.list);
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const updateFridge = useFridgeStore((state) => state.updateFridge);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);

  // 창 밖을 누르거나 포커스가 밖으로 나가면 닫고, Esc로 닫으면 알약 버튼으로 포커스를 돌려놓는다.
  useEffect(() => {
    if (!isOpen) return;
    const closeIfOutside = (event: Event) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      pillRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("focusin", closeIfOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("focusin", closeIfOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const fridge = list.status === "success" ? pickFridge(list.fridges, selectedFridgeId) : null;
  if (!fridge) return null;

  const currentDay = days.find((day) => day.id === fridge.shoppingDay);

  const handlePick = async (shoppingDay: DayOfWeek | null) => {
    if (isSaving) return;
    setIsOpen(false);
    pillRef.current?.focus();
    if (shoppingDay === fridge.shoppingDay) return;
    setIsSaving(true);
    setError("");
    try {
      updateFridge(await changeShoppingDay(fridge.id, shoppingDay));
      playSound("success");
    } catch (changeError) {
      playSound("error");
      setError(
        changeError instanceof ApiError && changeError.code === NETWORK_ERROR
          ? changeError.message
          : "요일을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Root ref={rootRef}>
      <StatusText role="status">
        {fridge.shoppingDay ? getNextShoppingText(fridge.shoppingDay) : "요일을 정하면 남은 날을 알려 드려요"}
      </StatusText>
      <Pill
        ref={pillRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={pickerId}
        // 저장 중에도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 막는다.
        aria-disabled={isSaving || undefined}
        onClick={() => {
          if (!isSaving) setIsOpen((prev) => !prev);
        }}
      >
        <CalendarDays size={16} aria-hidden="true" />
        <ScreenReaderOnly>장보는 날 </ScreenReaderOnly>
        <span>{isSaving ? "바꾸는 중..." : currentDay ? `매주 ${currentDay.label}` : "장보는 날 정하기"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </Pill>

      {isOpen && (
        <Picker id={pickerId} role="group" aria-labelledby={pickerTitleId}>
          <p id={pickerTitleId}>장보는 요일</p>
          <DayChips>
            {days.map((day) => {
              const isPicked = day.id === fridge.shoppingDay;
              return (
                <DayChip
                  key={day.id}
                  type="button"
                  aria-label={`매주 ${day.label}`}
                  aria-pressed={isPicked}
                  $picked={isPicked}
                  onClick={() => handlePick(day.id)}
                >
                  {day.short}
                </DayChip>
              );
            })}
          </DayChips>
          <NoneChip
            type="button"
            aria-pressed={!fridge.shoppingDay}
            $picked={!fridge.shoppingDay}
            onClick={() => handlePick(null)}
          >
            정하지 않음
          </NoneChip>
        </Picker>
      )}

      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Root>
  );
}

export default ShoppingDayCard;

const Root = styled.div`
  position: relative;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 12px;

  @media (max-width: 760px) {
    justify-content: flex-start;
  }
`;

const StatusText = styled.p`
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);
  word-break: keep-all;
`;

const Pill = styled.button`
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }

  &[aria-disabled="true"] {
    cursor: wait;
    opacity: 0.45;
  }
`;

const Picker = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 10;
  width: 296px;
  max-width: calc(100vw - 24px);
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
  padding: 16px;
  display: grid;
  gap: 12px;

  p {
    font-size: 14px;
    font-weight: 700;
  }

  /* 좁은 화면에서는 제목 아래 왼쪽 줄에 놓이므로 왼쪽에 맞춰 화면 밖으로 나가지 않게 한다. */
  @media (max-width: 760px) {
    right: auto;
    left: 0;
  }
`;

const DayChips = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 36px);
  justify-content: space-between;
`;

const DayChip = styled.button<{ $picked: boolean }>`
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: ${(props) => (props.$picked ? "var(--primary)" : "var(--surface-soft)")};
  color: ${(props) => (props.$picked ? "var(--on-primary)" : "var(--text)")};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

const NoneChip = styled.button<{ $picked: boolean }>`
  justify-self: start;
  height: 36px;
  border: 1px solid ${(props) => (props.$picked ? "var(--primary)" : "var(--border)")};
  border-radius: 9999px;
  background: ${(props) => (props.$picked ? "var(--primary)" : "transparent")};
  color: ${(props) => (props.$picked ? "var(--on-primary)" : "var(--text)")};
  padding: 0 14px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

const ErrorText = styled.p`
  flex-basis: 100%;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  text-align: right;
  word-break: keep-all;

  @media (max-width: 760px) {
    text-align: left;
  }
`;

const ScreenReaderOnly = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
