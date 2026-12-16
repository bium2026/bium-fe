/*
 * 장보기 목록 화면의 구매 예상 달력이다.
 * 재료마다 산 날과 구매 주기로 서버가 계산한 다음 구매 날짜를 세어 달력 칸 날짜 숫자 오른쪽 위에 알림 배지처럼 개수를 붙인다.
 * 오늘은 날짜 숫자 위 가운데 작은 점으로, 고른 날은 칸 둘레 얇은 선으로 표시해 개수 배지와 헷갈리지 않게 한다.
 * 다음 구매일이 이미 지난 재료는 오늘 칸에 모아 개수에 넣고, 목록에서 "N일 지남"으로 알린다.
 * 같은 날 산 재료들의 구매 주기가 다시 겹치는 날은 피버타임으로 칸 오른쪽 위에 작은 불꽃을 둔다.
 * 날짜를 누르면 달력 아래에 그날 살 재료를 체크 목록으로 보여 주고, 고른 재료만 장보기 목록에 한 번에 담는다.
 * 이미 살 것에 있는 재료는 "담김"으로 보여 주고 고를 수 없다. 서버도 이미 목록에 있는 재료는 건너뛴다.
 * 날짜는 모두 지역 날짜 "yyyy-MM-dd" 문자열로 다뤄 시간대 때문에 하루씩 어긋나지 않게 한다.
 * 부르는 쪽이 냉장고마다 key를 바꿔 새로 그리므로, 냉장고를 바꿔도 이전 냉장고 응답이 남지 않는다.
 */
import { useEffect, useId, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { Check, ChevronLeft, ChevronRight, Flame, ListPlus, ShoppingCart } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { getPurchaseSchedule } from "../../api/purchaseSchedule";
import type { PurchaseScheduleItem } from "../../api/purchaseSchedule";
import type { ShoppingListItem } from "../../api/shoppingList";
import Chip from "../Common/Chip";
import EmptyState from "../Common/EmptyState";
import useDelayedFlag, { SKELETON_DELAY_MS } from "../Common/useDelayedFlag";
import { getDaysLeft } from "../Common/expiry";
import { formatDate, getDateAfter } from "../Library/libraryDate";
import { christmasSnowCap } from "../Christmas/christmasSnowCap";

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

const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];
// 주기의 최소공배수가 이보다 길면 1년 넘게 뒤라 장보기 계획에 쓸모가 없어 피버타임으로 치지 않는다.
const MAX_FEVER_PERIOD_DAYS = 365;
// 배지에는 이 수까지 적고 넘으면 "9+"로 줄인다.
const MAX_BADGE_COUNT = 9;
// 서버가 한 번에 받는 이름 수(1~30개)다. 넘으면 나눠 보낸다.
const MAX_NAMES_PER_REQUEST = 30;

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

function getWeekday(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

// 한 번에 담기는 이름 수(1~30개) 같은 입력 오류도 서버 문구가 이유를 알려 주므로 그대로 보여 준다.
function getAddErrorMessage(error: unknown) {
  if (error instanceof ApiError && (error.status === 400 || error.code === NETWORK_ERROR)) return error.message;
  return "담지 못했어요. 다시 시도해 주세요.";
}

function getAddResultText(addedCount: number, total: number) {
  if (addedCount === 0) return "이미 모두 담겨 있어요.";
  if (addedCount === total) return `${addedCount}개를 담았어요.`;
  return `${addedCount}개를 담았어요. ${total - addedCount}개는 이미 있어요.`;
}

// 서버는 같은 이름인지 볼 때 공백을 무시하므로 화면에서도 공백을 빼고 비교한다.
function toNameKey(name: string) {
  return name.replace(/\s+/g, "");
}

function getListKey(names: string[]) {
  return [...new Set(names.map(toNameKey))].sort().join("\n");
}

function PurchaseCalendar({ fridgeId, toBuyNames, onAddToList }: PurchaseCalendarProps) {
  const baseId = useId();
  const [schedule, setSchedule] = useState<ScheduleState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [viewMonth, setViewMonth] = useState<Month>(() => getMonthOf(getDateAfter(0)));
  // null이거나 보고 있는 달 밖이면 그 달의 가장 가까운 예정일을 보여 준다.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  // 고른 날 목록에서 체크를 푼 재료. 처음에는 담을 수 있는 재료를 모두 고른 상태로 두므로 푼 것만 적는다.
  const [unchecked, setUnchecked] = useState<{ date: string; names: string[] }>({ date: "", names: [] });
  const [isAdding, setIsAdding] = useState(false);
  const [addResult, setAddResult] = useState<AddResult | null>(null);
  const showSkeleton = useDelayedFlag(schedule.status === "loading", SKELETON_DELAY_MS);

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
        <Skeleton aria-hidden="true" $hidden={!showSkeleton} />
      </CalendarPanel>
    );
  }

  if (schedule.status === "error") {
    return (
      <CalendarPanel>
        <EmptyState
          kind="error"
          title="구매 예상 달력을 불러오지 못했어요."
          description={schedule.message}
          action={{ label: "다시 시도", onClick: handleRetry }}
        />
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
  const inListKeys = new Set(toBuyNames.map(toNameKey));
  const isInList = (item: PurchaseScheduleItem) => inListKeys.has(toNameKey(item.name));
  const selectableItems = selectedItems.filter((item) => !isInList(item));
  const namesToAdd = selectableItems.filter((item) => !uncheckedNames.includes(item.name)).map((item) => item.name);
  const listKey = getListKey(toBuyNames);
  const visibleResult = addResult?.date === selectedDate && addResult.listKey === listKey ? addResult : null;

  const firstWeekday = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const dayCount = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();

  const pickDate = (dateKey: string) => {
    setPickedDate(dateKey);
    setAddResult(null);
  };

  const moveMonth = (offset: number) => {
    const moved = new Date(viewMonth.year, viewMonth.month + offset, 1);
    setViewMonth({ year: moved.getFullYear(), month: moved.getMonth() });
    setAddResult(null);
  };

  const toggleItem = (name: string, checked: boolean) => {
    setUnchecked({
      date: selectedDate,
      names: checked ? uncheckedNames.filter((uncheckedName) => uncheckedName !== name) : [...uncheckedNames, name],
    });
  };

  // 서버가 한 번에 30개까지 받으므로 나눠 보낸다. 중간에 실패하면 앞서 담긴 재료는 "담김"이 되고 나머지 체크는 그대로 둔다.
  const handleAdd = async () => {
    if (isAdding || namesToAdd.length === 0) return;
    const date = selectedDate;
    const names = namesToAdd;
    setIsAdding(true);
    setAddResult(null);
    const added: ShoppingListItem[] = [];
    try {
      for (let start = 0; start < names.length; start += MAX_NAMES_PER_REQUEST) {
        added.push(...(await onAddToList(names.slice(start, start + MAX_NAMES_PER_REQUEST))));
      }
      // 새로 담은 재료가 살 것에 더해진 목록일 때 결과를 보여 준다.
      const nextKey = getListKey([...toBuyNames, ...added.map((item) => item.name)]);
      setAddResult({ date, listKey: nextKey, text: getAddResultText(added.length, names.length), error: false });
    } catch (error) {
      const nextKey = getListKey([...toBuyNames, ...added.map((item) => item.name)]);
      const prefix = added.length > 0 ? `${added.length}개는 담았어요. ` : "";
      setAddResult({ date, listKey: nextKey, text: `${prefix}${getAddErrorMessage(error)}`, error: true });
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
          <NavButton type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </NavButton>
          <NavButton type="button" aria-label="다음 달" onClick={() => moveMonth(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </NavButton>
        </MonthNav>
      </MonthBar>

      <Weekdays aria-hidden="true">
        {weekdayLabels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </Weekdays>
      <Days>
        {cells.map(({ key, day }) => {
          if (day === null) return <DayCell key={key} />;
          const dateKey = toDateKey(viewMonth, day);
          const dayItems = itemsByDate.get(dateKey) ?? [];
          const isFever = feverItemsByDate.has(dateKey);
          const isToday = dateKey === todayKey;
          const count = dayItems.length;
          const label = `${viewMonth.month + 1}월 ${day}일${count > 0 ? `, 살 재료 ${count}개` : ""}${isFever ? ", 피버타임" : ""}${isToday ? ", 오늘" : ""}`;
          return (
            <DayCell key={key}>
              <DayButton
                type="button"
                aria-label={label}
                aria-pressed={dateKey === selectedDate}
                onClick={() => pickDate(dateKey)}
              >
                {isToday && <TodayDot aria-hidden="true" />}
                <DayNumber aria-hidden="true" $isToday={isToday} $isPast={dateKey < todayKey}>
                  {day}
                </DayNumber>
                {count > 0 && (
                  <CountBadge aria-hidden="true">
                    <ShoppingCart />
                    {count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : count}
                  </CountBadge>
                )}
                {isFever && (
                  <FeverMark aria-hidden="true">
                    <Flame size={13} />
                  </FeverMark>
                )}
              </DayButton>
            </DayCell>
          );
        })}
      </Days>

      <Detail aria-labelledby={`${baseId}-day`}>
        <DetailHead>
          <h3 id={`${baseId}-day`}>
            {formatDate(selectedDate)} {weekdayLabels[getWeekday(selectedDate)]}요일
          </h3>
          {isSelectedFever && (
            <Chip size="sm" tone="warning" variant="status">
              피버타임
            </Chip>
          )}
        </DetailHead>

        {selectedItems.length === 0 ? (
          <EmptyLine>{items.length === 0 ? "아직 구매 예상이 없어요." : "이 날 살 재료는 없어요."}</EmptyLine>
        ) : (
          <>
            <DetailList>
              {selectedItems.map((item, index) => {
                const inList = isInList(item);
                const isChecked = !inList && !uncheckedNames.includes(item.name);
                const overdueDays = item.nextPurchaseDate < todayKey ? -getDaysLeft(item.nextPurchaseDate) : 0;
                const checkId = `${baseId}-item-${index}`;
                const inListId = `${checkId}-in-list`;
                return (
                  <DetailItem key={item.name} $disabled={inList}>
                    <CheckInput
                      id={checkId}
                      type="checkbox"
                      checked={isChecked}
                      disabled={inList}
                      aria-describedby={inList ? inListId : undefined}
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
                    {overdueDays > 0 && (
                      <DetailChip size="sm" tone="danger" variant="solid">
                        {overdueDays}일 지남
                      </DetailChip>
                    )}
                    {inList && (
                      <DetailChip size="sm" id={inListId}>
                        담김
                      </DetailChip>
                    )}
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
                <AddMessage role={visibleResult.error ? "alert" : "status"} $error={visibleResult.error}>
                  {visibleResult.text}
                </AddMessage>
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
  ${christmasSnowCap()}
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
  border-bottom: 1px solid var(--border-soft);
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;

  span {
    padding: 4px 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--text-muted);
  }
`;

const Days = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
`;

// 주마다 옅은 가로선, 칸 사이에는 더 옅은 세로선을 긋는다. 선은 칸 바깥에 두어 안쪽 날짜 버튼의 선택선·배지를 가리지 않는다.
const DayCell = styled.div`
  min-width: 0;
  border-bottom: 1px solid var(--border-soft);
  padding: 3px;

  &:not(:nth-of-type(7n)) {
    border-right: 1px solid color-mix(in srgb, var(--border-soft) 55%, transparent);
  }

  @media (max-width: 760px) {
    padding: 2px;
  }
`;

// 칸에는 날짜 숫자와 그 아래 개수 배지, 오른쪽 위 피버타임 불꽃, 오늘이면 숫자 위 점만 둔다. 재료 이름은 날짜를 눌러 아래 목록에서 본다.
const DayButton = styled.button`
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: 60px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  padding: 10px 2px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }

  /* 고른 날은 칸 둘레에 얇은 선만 긋는다. 채운 표시는 개수 배지 하나뿐이라 서로 헷갈리지 않는다. */
  &[aria-pressed="true"] {
    box-shadow: inset 0 0 0 1.5px var(--text);
  }

  &:focus-visible {
    outline-offset: 2px;
  }

  @media (max-width: 760px) {
    min-height: 48px;
    border-radius: 10px;
    padding: 8px 1px 4px;
  }
`;

// 오늘은 숫자를 굵게 하고 위에 점을 찍는다. 개수 배지는 이 숫자 바로 아래 가운데에 붙는다.
const DayNumber = styled.span<{ $isToday: boolean; $isPast: boolean }>`
  min-width: 22px;
  height: 22px;
  color: ${(props) => (props.$isToday ? "var(--primary)" : props.$isPast ? "var(--text-muted)" : "var(--text)")};
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: ${(props) => (props.$isToday ? 800 : 500)};
  font-variant-numeric: tabular-nums;
`;

// 앱 알림 배지처럼 작은 색 알약에 장바구니 아이콘과 개수를 적는다. 날짜 숫자와 헷갈리지 않게 아이콘을 붙인다.
// 칸 바탕색 테두리로 둘러 떠 보이게 한다.
const CountBadge = styled.span`
  margin-top: 3px;
  min-width: 18px;
  height: 18px;
  border: 1.5px solid var(--surface);
  border-radius: 9999px;
  background: var(--badge);
  color: var(--on-badge);
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;

  svg {
    width: 11px;
    height: 11px;
    flex-shrink: 0;
  }

  @media (max-width: 760px) {
    padding: 0 4px;
    gap: 1px;

    svg {
      width: 9px;
      height: 9px;
    }
  }
`;

// 오늘 점은 숫자 위 칸 여백에 둔다. 아래에는 개수 배지, 오른쪽 위에는 불꽃이 있어 가운데 위가 비어 있다.
// 고른 날 테두리(선)와 모양이 달라 둘을 헷갈리지 않는다.
const TodayDot = styled.span`
  position: absolute;
  top: 3px;
  left: 50%;
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: var(--primary);
  transform: translateX(-50%);

  @media (max-width: 760px) {
    top: 3px;
    width: 4px;
    height: 4px;
  }
`;

// 개수 배지가 숫자 아래 가운데에 오므로, 불꽃은 겹치지 않게 칸 오른쪽 위 모서리에 둔다.
const FeverMark = styled.span`
  position: absolute;
  top: 5px;
  right: 6px;
  display: grid;
  color: color-mix(in srgb, var(--warning) 70%, var(--text));

  @media (max-width: 760px) {
    top: 3px;
    right: 3px;
  }
`;

const Detail = styled.section`
  margin-top: 16px;
  border-top: 1px solid var(--border-soft);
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

// 줄 끝에 붙는 상태 칩이다. 줄 전체가 눌리는 체크 칸이라 칩은 눌림을 가로채지 않는다.
const DetailChip = styled(Chip)`
  flex-shrink: 0;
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
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }

  &[aria-busy="true"] {
    cursor: wait;
  }
`;

const AddMessage = styled.p<{ $error: boolean }>`
  color: ${(props) => (props.$error ? "color-mix(in srgb, var(--danger) 70%, var(--text))" : "var(--text)")};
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

const Skeleton = styled.div<{ $hidden: boolean }>`
  height: 520px;
  visibility: ${(props) => (props.$hidden ? "hidden" : "visible")};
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
