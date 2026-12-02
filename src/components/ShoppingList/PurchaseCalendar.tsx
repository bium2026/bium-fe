/*
 * 장보기 목록 화면의 구매 예상 달력이다.
 * 재료마다 산 날과 구매 주기로 서버가 계산한 다음 구매 날짜를 달력 칸에 재료 이름(작은 화면은 그림)으로 적는다.
 * 다음 구매일이 이미 지난 재료는 오늘 칸에 모아 "N일 지남"으로 알린다.
 * 같은 날 산 재료들의 구매 주기가 다시 겹치는 날은 피버타임으로 칸 바탕과 불꽃으로 표시한다.
 * 날짜를 누르면 달력 아래에 그날 살 재료를 체크 목록으로 보여 주고, 고른 재료만 장보기 목록에 한 번에 담는다.
 * 이미 살 것에 있는 재료는 "담김"으로 보여 주고 고를 수 없다. 서버도 이미 목록에 있는 재료는 건너뛴다.
 * 날짜는 모두 지역 날짜 "yyyy-MM-dd" 문자열로 다뤄 시간대 때문에 하루씩 어긋나지 않게 한다.
 * 부르는 쪽이 냉장고마다 key를 바꿔 새로 그리므로, 냉장고를 바꿔도 이전 냉장고 응답이 남지 않는다.
 */
import { useEffect, useId, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { Check, ChevronLeft, ChevronRight, Flame, ListPlus } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import type { DayOfWeek } from "../../api/fridge";
import { getPurchaseSchedule } from "../../api/purchaseSchedule";
import type { PurchaseScheduleItem } from "../../api/purchaseSchedule";
import type { ShoppingListItem } from "../../api/shoppingList";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";
import { playSound } from "../../sound/soundEffects";
import { getDaysLeft } from "../Fridge/fridgeLayout";
import { formatDate, getDateAfter } from "../Library/libraryDate";

type PurchaseCalendarProps = {
  fridgeId: number;
  // 살 것(안 산 재료)의 이름. 이미 담긴 재료는 고를 수 없게 "담김"으로 보여 준다.
  toBuyNames: string[];
  // 고른 재료를 한 번에 담는다. 장보기 목록을 가진 화면이 담고 목록을 바꾼다. 새로 담은 재료를 돌려주고, 실패하면 던진다.
  onAddToList: (names: string[]) => Promise<ShoppingListItem[]>;
};

// 담은 결과 문구는 그 날짜와 그때의 살 것 목록(listKey)일 때만 보여 준다. 날짜나 목록이 바뀌면 사라진다.
type AddResult = { date: string; listKey: string; text: string; error: boolean };

type ScheduleState =
  | { status: "loading" }
  | { status: "success"; items: PurchaseScheduleItem[] }
  | { status: "error"; message: string };

type Month = { year: number; month: number };

// Date.getDay() 값(일요일 0)
const shoppingDayIndex: Record<DayOfWeek, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};
const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];
// 주기의 최소공배수가 이보다 길면 1년 넘게 뒤라 장보기 계획에 쓸모가 없어 피버타임으로 치지 않는다.
const MAX_FEVER_PERIOD_DAYS = 365;
// 달력 칸에 이름으로 적는 재료 수. 나머지는 "+N"으로 줄인다.
const CELL_LABEL_COUNT = 2;

function toDateKey({ year, month }: Month, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getMonthOf(dateKey: string): Month {
  const [year, month] = dateKey.split("-").map(Number);
  return { year, month: month - 1 };
}

function getErrorMessage(error: unknown) {
  // 요청 함수가 냉장고 목록을 낡은 것으로 표시해 두므로, 화면을 새로고침하면 지금 볼 수 있는 냉장고로 바뀐다.
  if (error instanceof ApiError && error.code === "FRIDGE_NOT_FOUND") {
    return "냉장고에서 나갔거나 내보내졌을 수 있어요. 페이지를 새로고침해 주세요.";
  }
  return error instanceof ApiError && error.code === NETWORK_ERROR ? error.message : "잠시 후 다시 시도해 주세요.";
}

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getGcd(a: number, b: number): number {
  return b === 0 ? a : getGcd(b, a % b);
}

// 같은 날 산 재료가 둘 이상이면 산 날 + 그 재료들 구매 주기의 최소공배수가 다시 같이 사는 날(피버타임)이다.
// 그날이 이미 지났으면 같은 간격으로 오늘 이후 처음 겹치는 날을 쓴다. 한 날에 여러 묶음이 겹칠 수 있어 날짜마다 재료를 모은다.
function getFeverItemsByDate(items: PurchaseScheduleItem[]) {
  const itemsByPurchase = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    if (item.cycleDays <= 0) continue;
    itemsByPurchase.set(item.lastPurchasedAt, [...(itemsByPurchase.get(item.lastPurchasedAt) ?? []), item]);
  }

  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const [purchasedAt, group] of itemsByPurchase) {
    if (group.length < 2) continue;
    let period = 1;
    for (const item of group) {
      period = (period / getGcd(period, item.cycleDays)) * item.cycleDays;
      if (period > MAX_FEVER_PERIOD_DAYS) break;
    }
    if (period > MAX_FEVER_PERIOD_DAYS) continue;
    const daysSincePurchase = -getDaysLeft(purchasedAt);
    const repeat = Math.max(1, Math.ceil(daysSincePurchase / period));
    const feverDate = addDays(purchasedAt, repeat * period);
    itemsByDate.set(feverDate, [...(itemsByDate.get(feverDate) ?? []), ...group]);
  }
  return itemsByDate;
}

function getNamesText(items: PurchaseScheduleItem[]) {
  return items.map((item) => item.name).join(", ");
}

function getWeekday(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

// 한 번에 담기는 이름 수(1~30개) 같은 입력 오류도 서버 문구가 이유를 알려 주므로 그대로 보여 준다.
function getAddErrorMessage(error: unknown) {
  if (error instanceof ApiError && (error.status === 400 || error.code === NETWORK_ERROR)) return error.message;
  return "담지 못했어요. 다시 눌러 주세요.";
}

function getAddResultText(addedCount: number, total: number) {
  if (addedCount === 0) return "이미 모두 담겨 있어요.";
  if (addedCount === total) return `${addedCount}개를 담았어요.`;
  return `${addedCount}개를 담았어요. ${total - addedCount}개는 이미 있어요.`;
}

function getListKey(names: string[]) {
  return [...new Set(names)].sort().join("\n");
}

function PurchaseCalendar({ fridgeId, toBuyNames, onAddToList }: PurchaseCalendarProps) {
  const baseId = useId();
  // 장보는 요일은 제목 줄의 장보는 날 버튼이 바꾸므로 그 버튼과 같이 스토어에서 읽어야 바로 따라 바뀐다.
  const shoppingDay = useFridgeStore((state) =>
    state.list.status === "success" ? (pickFridge(state.list.fridges, state.selectedFridgeId)?.shoppingDay ?? null) : null,
  );
  const [schedule, setSchedule] = useState<ScheduleState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [viewMonth, setViewMonth] = useState<Month>(() => getMonthOf(getDateAfter(0)));
  // null이거나 보고 있는 달 밖이면 그 달의 가장 가까운 예정일을 보여 준다.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  // 고른 날 목록에서 체크를 푼 재료. 처음에는 담을 수 있는 재료를 모두 고른 상태로 두므로 푼 것만 적는다.
  const [unchecked, setUnchecked] = useState<{ date: string; names: string[] }>({ date: "", names: [] });
  const [isAdding, setIsAdding] = useState(false);
  const [addResult, setAddResult] = useState<AddResult | null>(null);

  useEffect(() => {
    let ignore = false;
    getPurchaseSchedule(fridgeId).then(
      (items) => {
        if (!ignore) setSchedule({ status: "success", items });
      },
      (error: unknown) => {
        if (!ignore) setSchedule({ status: "error", message: getErrorMessage(error) });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, loadAttempt]);

  const handleRetry = () => {
    setSchedule({ status: "loading" });
    setLoadAttempt((prev) => prev + 1);
  };

  if (schedule.status === "loading") {
    return (
      <CalendarPanel aria-busy="true">
        <ScreenReaderOnly role="status">구매 예상 달력을 불러오는 중이에요.</ScreenReaderOnly>
        <Skeleton aria-hidden="true" />
      </CalendarPanel>
    );
  }

  if (schedule.status === "error") {
    return (
      <CalendarPanel>
        <StatusArea role="alert">
          <strong>구매 예상 달력을 불러오지 못했어요.</strong>
          <p>{schedule.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            다시 시도
          </OutlineButton>
        </StatusArea>
      </CalendarPanel>
    );
  }

  const { items } = schedule;
  const todayKey = getDateAfter(0);
  // 이미 지난 재료는 지금 사야 하므로 오늘 칸에 모은다.
  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    const dateKey = item.nextPurchaseDate < todayKey ? todayKey : item.nextPurchaseDate;
    itemsByDate.set(dateKey, [...(itemsByDate.get(dateKey) ?? []), item]);
  }
  const feverItemsByDate = getFeverItemsByDate(items);
  const nextFeverDate = [...feverItemsByDate.keys()].sort()[0];
  // 피버타임 날에는 같이 사는 재료도 그날 살 재료다. 다음 구매일이 같은 날이라 이미 들어 있는 재료는 한 번만 넣는다.
  for (const [dateKey, feverItems] of feverItemsByDate) {
    const dayItems = itemsByDate.get(dateKey) ?? [];
    const names = new Set(dayItems.map((item) => item.name));
    const extraItems = feverItems.filter((item) => {
      if (names.has(item.name)) return false;
      names.add(item.name);
      return true;
    });
    itemsByDate.set(dateKey, [...dayItems, ...extraItems]);
  }

  // 고른 날짜는 보고 있는 달 안에서만 쓴다. 다른 달로 넘기면 그 달 목록을 보여 줘야 해서다.
  // 고른 날이 없으면 빈 목록보다 곧 사야 할 재료가 보이는 게 쓸모 있어, 그 달의 가장 가까운 예정일을 먼저 고른다.
  // 예정일이 없으면 이번 달은 오늘, 다른 달은 1일을 보여 준다.
  const viewPrefix = toDateKey(viewMonth, 1).slice(0, 7);
  const nearestDate = [...itemsByDate.keys()].filter((date) => date.startsWith(viewPrefix)).sort()[0];
  const fallbackDate = todayKey.startsWith(viewPrefix) ? todayKey : toDateKey(viewMonth, 1);
  const selectedDate = pickedDate?.startsWith(viewPrefix) ? pickedDate : (nearestDate ?? fallbackDate);
  const selectedItems = itemsByDate.get(selectedDate) ?? [];
  const isSelectedFever = feverItemsByDate.has(selectedDate);

  const uncheckedNames = unchecked.date === selectedDate ? unchecked.names : [];
  const selectableItems = selectedItems.filter((item) => !toBuyNames.includes(item.name));
  const namesToAdd = selectableItems.filter((item) => !uncheckedNames.includes(item.name)).map((item) => item.name);
  const listKey = getListKey(toBuyNames);
  const visibleResult = addResult?.date === selectedDate && addResult.listKey === listKey ? addResult : null;

  const firstWeekday = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const dayCount = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const shoppingWeekday = shoppingDay ? shoppingDayIndex[shoppingDay] : null;

  const pickDate = (dateKey: string) => {
    setPickedDate(dateKey);
    setAddResult(null);
  };

  const moveMonth = (offset: number) => {
    const moved = new Date(viewMonth.year, viewMonth.month + offset, 1);
    setViewMonth({ year: moved.getFullYear(), month: moved.getMonth() });
    setAddResult(null);
  };

  const showFeverDate = (dateKey: string) => {
    setViewMonth(getMonthOf(dateKey));
    pickDate(dateKey);
  };

  const toggleItem = (name: string, checked: boolean) => {
    setUnchecked({
      date: selectedDate,
      names: checked ? uncheckedNames.filter((uncheckedName) => uncheckedName !== name) : [...uncheckedNames, name],
    });
  };

  const handleAdd = async () => {
    if (isAdding || namesToAdd.length === 0) return;
    const date = selectedDate;
    const names = namesToAdd;
    setIsAdding(true);
    setAddResult(null);
    try {
      const added = await onAddToList(names);
      playSound(added.length > 0 ? "success" : "toggleOff");
      // 새로 담은 재료가 살 것에 더해진 목록일 때 결과를 보여 준다.
      const nextKey = getListKey([...toBuyNames, ...added.map((item) => item.name)]);
      setAddResult({ date, listKey: nextKey, text: getAddResultText(added.length, names.length), error: false });
    } catch (error) {
      playSound("error");
      setAddResult({ date, listKey, text: getAddErrorMessage(error), error: true });
    } finally {
      setIsAdding(false);
    }
  };

  const cells = [
    ...Array.from({ length: firstWeekday }, (_, index) => ({ key: `blank-${index}`, day: null })),
    ...Array.from({ length: dayCount }, (_, index) => ({ key: `day-${index + 1}`, day: index + 1 })),
  ];

  return (
    <CalendarPanel aria-labelledby={`${baseId}-month`}>
      <MonthBar>
        <h2 id={`${baseId}-month`} aria-live="polite">
          <ScreenReaderOnly>구매 예상 달력, </ScreenReaderOnly>
          {viewMonth.year}년 {viewMonth.month + 1}월
        </h2>
        <MonthNav>
          {nextFeverDate && (
            <FeverButton type="button" onClick={() => showFeverDate(nextFeverDate)}>
              <Flame size={15} aria-hidden="true" />
              피버타임 {formatDate(nextFeverDate)}
            </FeverButton>
          )}
          <NavButton type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </NavButton>
          <NavButton type="button" aria-label="다음 달" onClick={() => moveMonth(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </NavButton>
        </MonthNav>
      </MonthBar>

      <Weekdays aria-hidden="true">
        {weekdayLabels.map((label, index) => (
          <span key={label} className={index === shoppingWeekday ? "shopping-day" : undefined}>
            {label}
          </span>
        ))}
      </Weekdays>
      <Days>
        {cells.map(({ key, day }) => {
          if (day === null) return <span key={key} />;
          const dateKey = toDateKey(viewMonth, day);
          const dayItems = itemsByDate.get(dateKey) ?? [];
          const isFever = feverItemsByDate.has(dateKey);
          const isToday = dateKey === todayKey;
          const isShoppingDay = (firstWeekday + day - 1) % 7 === shoppingWeekday;
          const label = `${viewMonth.month + 1}월 ${day}일${isToday ? ", 오늘" : ""}${
            isShoppingDay ? ", 장보는 날" : ""
          }${isFever ? ", 피버타임" : ""}${dayItems.length > 0 ? `, ${getNamesText(dayItems)} 구매 예상` : ""}`;
          const moreCount = dayItems.length - CELL_LABEL_COUNT;
          return (
            <DayButton
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={dateKey === selectedDate}
              $isFever={isFever}
              onClick={() => pickDate(dateKey)}
            >
              <DayTop aria-hidden="true">
                <DayNumber $isToday={isToday} $isPast={dateKey < todayKey} $isBold={isToday || isShoppingDay}>
                  {day}
                </DayNumber>
                {isFever && <Flame size={14} />}
              </DayTop>
              {dayItems.length > 0 && (
                <CellLabels aria-hidden="true">
                  {dayItems.slice(0, CELL_LABEL_COUNT).map((item) => (
                    <CellLabel key={item.name} $hasEmoji={Boolean(item.emoji)}>
                      {item.emoji && <i>{item.emoji}</i>}
                      <span>{item.name}</span>
                    </CellLabel>
                  ))}
                  {moreCount > 0 && <MoreLabel>+{moreCount}</MoreLabel>}
                </CellLabels>
              )}
            </DayButton>
          );
        })}
      </Days>

      <Detail aria-labelledby={`${baseId}-day`}>
        <DetailHead>
          <h3 id={`${baseId}-day`}>
            {formatDate(selectedDate)} {weekdayLabels[getWeekday(selectedDate)]}요일
          </h3>
          {isSelectedFever && (
            <FeverBadge>
              <Flame size={13} aria-hidden="true" />
              피버타임
            </FeverBadge>
          )}
        </DetailHead>

        {selectedItems.length === 0 ? (
          <EmptyLine>{items.length === 0 ? "아직 구매 예상이 없어요." : "이 날 살 재료는 없어요."}</EmptyLine>
        ) : (
          <>
            <DetailList>
              {selectedItems.map((item, index) => {
                const isInList = toBuyNames.includes(item.name);
                const isChecked = !isInList && !uncheckedNames.includes(item.name);
                const overdueDays = item.nextPurchaseDate < todayKey ? -getDaysLeft(item.nextPurchaseDate) : 0;
                const checkId = `${baseId}-item-${index}`;
                const inListId = `${checkId}-in-list`;
                return (
                  <DetailItem key={item.name} $disabled={isInList}>
                    <CheckInput
                      id={checkId}
                      type="checkbox"
                      checked={isChecked}
                      disabled={isInList}
                      aria-describedby={isInList ? inListId : undefined}
                      onChange={(event) => toggleItem(item.name, event.target.checked)}
                    />
                    <CheckBox aria-hidden="true" $checked={isChecked}>
                      {isChecked && <Check size={14} strokeWidth={3} />}
                    </CheckBox>
                    <ItemTile aria-hidden="true">{item.emoji ?? item.name.slice(0, 1)}</ItemTile>
                    <ItemText htmlFor={checkId}>
                      <b>{item.name}</b>
                      <span>{item.cycleDays}일마다</span>
                    </ItemText>
                    {overdueDays > 0 && <OverdueBadge>{overdueDays}일 지남</OverdueBadge>}
                    {isInList && <InListTag id={inListId}>담김</InListTag>}
                  </DetailItem>
                );
              })}
            </DetailList>
            <AddRow>
              <AddButton
                type="button"
                // 요청 중이나 담을 재료가 없을 때도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 막는다.
                aria-disabled={isAdding || namesToAdd.length === 0 || undefined}
                aria-busy={isAdding || undefined}
                onClick={handleAdd}
              >
                <ListPlus size={16} aria-hidden="true" />
                {isAdding ? "담는 중..." : `선택한 ${namesToAdd.length}개 담기`}
              </AddButton>
              {visibleResult && (
                <AddMessage role={visibleResult.error ? "alert" : "status"}>{visibleResult.text}</AddMessage>
              )}
            </AddRow>
          </>
        )}
      </Detail>
    </CalendarPanel>
  );
}

export default PurchaseCalendar;

const pulse = keyframes`
  from { opacity: 1; }
  to { opacity: 0.5; }
`;

// 살 것 패널 옆 칸을 달력 하나가 다 쓴다. 고른 날 재료는 달력 바로 아래에 구분선으로 나눠 둔다.
const CalendarPanel = styled.section`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px 20px 24px;

  @media (max-width: 760px) {
    padding: 16px 12px 20px;
  }
`;

const MonthBar = styled.div`
  padding: 4px 4px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  h2 {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }
`;

const MonthNav = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

// 다음 피버타임으로 가는 작은 알약이다. 피버타임 칸과 같은 크림색을 써서 무엇을 뜻하는지 따로 설명하지 않는다.
const FeverButton = styled.button`
  margin-right: 4px;
  height: 32px;
  border: 0;
  border-radius: 9999px;
  background: var(--block-cream);
  color: var(--text);
  padding: 0 12px 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  svg {
    flex-shrink: 0;
    color: var(--warning);
  }

  &:hover {
    box-shadow: inset 0 0 0 1px var(--border);
  }
`;

const NavButton = styled.button`
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }
`;

const Weekdays = styled.div`
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;

  span {
    padding: 4px 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--text-muted);
  }

  /* 장보는 요일은 요일 이름을 굵고 진하게 해 어느 줄인지 알 수 있게 한다. */
  .shopping-day {
    font-weight: 700;
    color: var(--text);
  }
`;

const Days = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;

  @media (max-width: 760px) {
    gap: 2px;
  }
`;

// 칸 위에 날짜 숫자, 아래에 그날 살 재료를 적는다. 피버타임 칸만 크림 바탕으로 칠한다.
const DayButton = styled.button<{ $isFever: boolean }>`
  min-width: 0;
  min-height: 84px;
  border: 0;
  border-radius: 12px;
  background: ${(props) => (props.$isFever ? "var(--block-cream)" : "transparent")};
  color: var(--text);
  padding: 6px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  text-align: left;
  cursor: pointer;

  &:hover {
    box-shadow: inset 0 0 0 1px var(--border);
  }

  /* 고른 날은 칸 둘레에 진한 선을 그어 오늘(채운 원)과 겹쳐도 구분되게 한다. */
  &[aria-pressed="true"] {
    box-shadow: inset 0 0 0 2px var(--text);
  }

  &:focus-visible {
    outline-offset: 2px;
  }

  @media (max-width: 760px) {
    min-height: 64px;
    border-radius: 10px;
    padding: 4px 2px;
    align-items: center;
    text-align: center;
  }
`;

const DayTop = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;

  svg {
    flex-shrink: 0;
    color: var(--warning);
  }

  @media (max-width: 760px) {
    justify-content: center;

    svg {
      display: none;
    }
  }
`;

const DayNumber = styled.span<{ $isToday: boolean; $isPast: boolean; $isBold: boolean }>`
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  background: ${(props) => (props.$isToday ? "var(--primary)" : "transparent")};
  color: ${(props) =>
    props.$isToday ? "var(--on-primary)" : props.$isPast ? "var(--text-muted)" : "var(--text)"};
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: ${(props) => (props.$isBold ? 700 : 500)};
`;

const CellLabels = styled.span`
  min-width: 0;
  display: grid;
  gap: 2px;

  @media (max-width: 760px) {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 1px;
  }
`;

// 넓은 화면은 그림 + 이름 한 줄, 좁은 화면은 그림만 적는다. 그림이 없는 재료는 좁은 화면에서도 이름 앞 글자를 남긴다.
const CellLabel = styled.span<{ $hasEmoji: boolean }>`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;

  i {
    flex-shrink: 0;
    font-style: normal;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 760px) {
    max-width: 100%;
    font-size: 13px;

    span {
      display: ${(props) => (props.$hasEmoji ? "none" : "block")};
      max-width: 2em;
      font-size: 11px;
      text-overflow: clip;
    }
  }
`;

const MoreLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-muted);

  @media (max-width: 760px) {
    flex-basis: 100%;
    font-size: 11px;
  }
`;

const Detail = styled.section`
  margin-top: 16px;
  border-top: 1px solid var(--border);
  padding: 16px 4px 0;
  display: grid;
  gap: 8px;
`;

const DetailHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  h3 {
    font-size: 17px;
    font-weight: 700;
  }
`;

const FeverBadge = styled.span`
  border-radius: 9999px;
  background: var(--block-cream);
  color: var(--text);
  padding: 2px 8px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 600;

  svg {
    color: var(--warning);
  }
`;

const DetailList = styled.ul`
  list-style: none;
  display: grid;
`;

const DetailItem = styled.li<{ $disabled: boolean }>`
  position: relative;
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: 10px;

  /* 이미 담긴 재료는 고를 수 없으므로 체크 네모와 그림을 옅게 한다. 글자는 읽히도록 그대로 둔다. */
  > span:first-of-type,
  > span:nth-of-type(2) {
    opacity: ${(props) => (props.$disabled ? 0.4 : 1)};
  }
`;

// 브라우저 기본 체크 상자 대신 옆의 네모를 보여 주고, 실제 입력은 키보드·스크린 리더용으로 남긴다.
// 입력을 줄 전체 위에 깔아 어디를 눌러도 체크되게 한다.
const CheckInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:focus-visible + span {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const CheckBox = styled.span<{ $checked: boolean }>`
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: 2px solid ${(props) => (props.$checked ? "var(--primary)" : "var(--text-subtle)")};
  border-radius: 7px;
  background: ${(props) => (props.$checked ? "var(--primary)" : "var(--surface)")};
  color: var(--on-primary);
  display: grid;
  place-items: center;
  pointer-events: none;
`;

const ItemTile = styled.span`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--surface-soft);
  color: var(--text-muted);
  display: grid;
  place-items: center;
  font-size: 17px;
  font-weight: 700;
  pointer-events: none;
`;

const ItemText = styled.label`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  pointer-events: none;

  b {
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  span {
    font-size: 13px;
    color: var(--text-muted);
    white-space: nowrap;
  }
`;

const OverdueBadge = styled.span`
  flex-shrink: 0;
  border-radius: 9999px;
  background: var(--block-pink);
  color: var(--text);
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
`;

const InListTag = styled.span`
  flex-shrink: 0;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
`;

const AddRow = styled.div`
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
`;

// 화면의 주요 버튼은 살 것 담기이므로 이 버튼은 테두리 알약으로 둔다.
const AddButton = styled.button`
  height: 40px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not([aria-disabled="true"]) {
    background: var(--surface-soft);
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.45;
  }

  &[aria-busy="true"] {
    cursor: wait;
  }
`;

const AddMessage = styled.p`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  word-break: keep-all;
`;

const EmptyLine = styled.p`
  padding: 4px 0;
  font-size: 14px;
  color: var(--text-muted);
`;

const StatusArea = styled.div`
  padding: 4px;
  display: grid;
  justify-items: start;
  gap: 8px;

  strong {
    font-size: 18px;
    font-weight: 700;
    word-break: keep-all;
  }

  p {
    font-size: 14px;
    line-height: 1.55;
    color: var(--text-muted);
    word-break: keep-all;
  }
`;

const OutlineButton = styled.button`
  margin-top: 4px;
  height: 40px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

const Skeleton = styled.div`
  height: 520px;
  border-radius: 12px;
  background: var(--surface-soft);
  animation: ${pulse} 0.9s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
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
