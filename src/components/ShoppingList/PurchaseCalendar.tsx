/*
 * 장보기 목록 화면의 다음 구매 예상과 달력이다. 다음 구매 예상 패널과 달력 패널을 따로 그려 화면 격자에 나눠 놓는다.
 * 재료마다 산 날과 구매 주기로 서버가 계산한 다음 구매 날짜를 가까운 순서로 보여 주고, 아직 살 것에 없는 재료는 바로 담을 수 있다.
 * 다음 구매일이 이미 지난 재료는 목록에서 "N일 지났어요"로 알린다.
 * 같은 날 산 재료들의 구매 주기가 다시 겹치는 날은 피버타임으로 표시한다.
 * 달력에는 날짜마다 점으로 구매 예상·피버타임을 표시하고, 날짜를 누르면 그날 살 재료를 아래에 보여 준다.
 * 고른 날 살 재료는 장보기 목록에 한 번에 담을 수 있다. 이미 목록에 있는 재료는 서버가 건너뛴다.
 * 날짜는 모두 지역 날짜 "yyyy-MM-dd" 문자열로 다뤄 시간대 때문에 하루씩 어긋나지 않게 한다.
 * 부르는 쪽이 냉장고마다 key를 바꿔 새로 그리므로, 냉장고를 바꿔도 이전 냉장고 응답이 남지 않는다.
 */
import { useEffect, useId, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ChevronDown, ChevronLeft, ChevronRight, Flame, ListPlus } from "lucide-react";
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
  // 살 것(안 산 재료)의 이름. 이미 담긴 재료는 담기 버튼 대신 "담겨 있어요"를 보여 준다.
  toBuyNames: string[];
  // 실패하면 그 재료 아래에 오류를 보여 주도록 던진다.
  onAdd: (name: string) => Promise<void>;
  // 고른 날 재료를 한 번에 담는다. 장보기 목록을 가진 화면이 담고 목록을 바꾼다. 새로 담은 재료를 돌려주고, 실패하면 던진다.
  onAddToList: (names: string[]) => Promise<ShoppingListItem[]>;
};

type AddResult = { date: string; text: string; error: boolean };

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

type FeverGroup = {
  purchasedAt: string;
  items: PurchaseScheduleItem[];
};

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
    return "냉장고에서 나갔거나 내보내졌을 수 있어요. 페이지를 새로고침하면 지금 볼 수 있는 냉장고로 바꿔 보여 드려요.";
  }
  return error instanceof ApiError && error.code === NETWORK_ERROR
    ? error.message
    : "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.";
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
// 그날이 이미 지났으면 같은 간격으로 오늘 이후 처음 겹치는 날을 쓴다. 한 날에 여러 묶음이 겹칠 수 있어 날짜마다 묶음 목록으로 모은다.
function getFeverGroupsByDate(items: PurchaseScheduleItem[]) {
  const itemsByPurchase = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    if (item.cycleDays <= 0) continue;
    itemsByPurchase.set(item.lastPurchasedAt, [...(itemsByPurchase.get(item.lastPurchasedAt) ?? []), item]);
  }

  const groupsByDate = new Map<string, FeverGroup[]>();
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
    groupsByDate.set(feverDate, [...(groupsByDate.get(feverDate) ?? []), { purchasedAt, items: group }]);
  }
  return groupsByDate;
}

function getNamesText(items: PurchaseScheduleItem[]) {
  return items.map((item) => item.name).join(", ");
}

// 재료가 많으면 패널이 길어져 달력이 밀려나므로 가까운 몇 개만 먼저 보여 준다.
const PREVIEW_COUNT = 5;

// 받침이 있으면 '을', 없으면 '를'을 붙인다. 한글로 끝나지 않으면 둘 다 적는다.
function withObjectParticle(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${word}을(를)`;
  return `${word}${(code - 0xac00) % 28 === 0 ? "를" : "을"}`;
}

function getWeekday(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

function getBadgeText(daysLeft: number) {
  if (daysLeft < 0) return `${-daysLeft}일 지났어요`;
  if (daysLeft === 0) return "오늘";
  if (daysLeft === 1) return "내일";
  return `${daysLeft}일 뒤`;
}

function getAddErrorMessage(error: unknown) {
  return error instanceof ApiError && error.code === NETWORK_ERROR ? error.message : "담지 못했어요. 다시 눌러 주세요.";
}

// 한 번에 담기는 이름 수(1~30개) 같은 입력 오류도 서버 문구가 이유를 알려 주므로 그대로 보여 준다.
function getAddAllErrorMessage(error: unknown) {
  if (error instanceof ApiError && (error.status === 400 || error.code === NETWORK_ERROR)) return error.message;
  return "장보기 목록에 담지 못했어요. 다시 눌러 주세요.";
}

function getAddResultText(addedCount: number, total: number) {
  if (addedCount === 0) return "이미 장보기 목록에 모두 있어요.";
  if (addedCount === total) return `${addedCount}개를 장보기 목록에 담았어요.`;
  return `${addedCount}개를 장보기 목록에 담았어요. ${total - addedCount}개는 이미 목록에 있어요.`;
}

function PurchaseCalendar({ fridgeId, toBuyNames, onAdd, onAddToList }: PurchaseCalendarProps) {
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
  const [showAll, setShowAll] = useState(false);
  // 여러 재료를 이어서 담을 수 있게 담는 중인 재료와 실패한 재료의 오류를 이름마다 따로 둔다.
  const [addingNames, setAddingNames] = useState<string[]>([]);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  // 고른 날 재료 한 번에 담기. 담은 결과는 그 날짜를 보고 있을 때만 보여 준다.
  const [isAddingAll, setIsAddingAll] = useState(false);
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

  const setAddError = (name: string, message: string) => {
    setAddErrors((prev) => {
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const handleAdd = async (name: string, addedTextId: string) => {
    if (addingNames.includes(name)) return;
    setAddingNames((prev) => [...prev, name]);
    setAddError(name, "");
    try {
      await onAdd(name);
      playSound("success");
      // 담기 버튼이 "담겨 있어요"로 바뀌며 사라져 포커스를 잃으므로 그 글자로 옮긴다.
      requestAnimationFrame(() => document.getElementById(addedTextId)?.focus());
    } catch (error) {
      playSound("error");
      setAddError(name, getAddErrorMessage(error));
    } finally {
      setAddingNames((prev) => prev.filter((addingName) => addingName !== name));
    }
  };

  if (schedule.status === "loading") {
    return (
      <NextPanel aria-busy="true">
        <ScreenReaderOnly role="status">다음 구매 날짜를 불러오는 중이에요.</ScreenReaderOnly>
        <Skeleton aria-hidden="true" />
      </NextPanel>
    );
  }

  if (schedule.status === "error") {
    return (
      <NextPanel>
        <StatusArea role="alert">
          <strong>다음 구매 날짜를 불러오지 못했어요.</strong>
          <p>{schedule.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            다시 시도
          </OutlineButton>
        </StatusArea>
      </NextPanel>
    );
  }

  const { items } = schedule;
  if (items.length === 0) {
    return (
      <NextPanel aria-labelledby={`${baseId}-next`}>
        <PanelTitle id={`${baseId}-next`}>다음에 살 때</PanelTitle>
        <EmptyText>서로 다른 날 두 번 이상 산 재료가 생기면 다음 구매 날짜를 알려 드려요.</EmptyText>
      </NextPanel>
    );
  }

  const todayKey = getDateAfter(0);
  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    if (item.nextPurchaseDate < todayKey) continue;
    itemsByDate.set(item.nextPurchaseDate, [...(itemsByDate.get(item.nextPurchaseDate) ?? []), item]);
  }
  const feverGroupsByDate = getFeverGroupsByDate(items);
  const nextFeverDate = [...feverGroupsByDate.keys()].sort()[0];
  const nextFeverGroups = nextFeverDate ? (feverGroupsByDate.get(nextFeverDate) ?? []) : [];
  // 피버타임 날에는 같이 사는 재료도 그날 살 재료다. 다음 구매일이 같은 날이라 이미 들어 있는 재료는 한 번만 넣는다.
  for (const [dateKey, groups] of feverGroupsByDate) {
    const dayItems = itemsByDate.get(dateKey) ?? [];
    const names = new Set(dayItems.map((item) => item.name));
    const feverItems = groups.flatMap((group) => group.items).filter((item) => !names.has(item.name));
    itemsByDate.set(dateKey, [...dayItems, ...feverItems]);
  }

  // 고른 날짜는 보고 있는 달 안에서만 쓴다. 다른 달로 넘기면 그 달 목록을 보여 줘야 해서다.
  // 고른 날이 없으면 빈 목록보다 곧 사야 할 재료가 보이는 게 쓸모 있어, 그 달의 가장 가까운 예정일을 먼저 고른다.
  // 예정일이 없으면 이번 달은 오늘, 다른 달은 1일을 보여 준다.
  const viewPrefix = toDateKey(viewMonth, 1).slice(0, 7);
  const nearestDate = [...itemsByDate.keys()].filter((date) => date.startsWith(viewPrefix)).sort()[0];
  const fallbackDate = todayKey.startsWith(viewPrefix) ? todayKey : toDateKey(viewMonth, 1);
  const selectedDate = pickedDate?.startsWith(viewPrefix) ? pickedDate : (nearestDate ?? fallbackDate);
  const selectedItems = itemsByDate.get(selectedDate) ?? [];
  const selectedFeverGroups = feverGroupsByDate.get(selectedDate) ?? [];

  const firstWeekday = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const dayCount = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const shoppingWeekday = shoppingDay ? shoppingDayIndex[shoppingDay] : null;
  // 서버가 다음 구매일 순서로 주므로 지난 재료가 먼저 온다.
  const visibleItems = showAll ? items : items.slice(0, PREVIEW_COUNT);

  const moveMonth = (offset: number) => {
    const moved = new Date(viewMonth.year, viewMonth.month + offset, 1);
    setViewMonth({ year: moved.getFullYear(), month: moved.getMonth() });
  };

  const handleAddAll = async () => {
    if (isAddingAll || selectedItems.length === 0) return;
    const date = selectedDate;
    const names = selectedItems.map((item) => item.name);
    setIsAddingAll(true);
    setAddResult(null);
    try {
      const added = await onAddToList(names);
      playSound(added.length > 0 ? "success" : "toggleOff");
      setAddResult({ date, text: getAddResultText(added.length, names.length), error: false });
    } catch (error) {
      playSound("error");
      setAddResult({ date, text: getAddAllErrorMessage(error), error: true });
    } finally {
      setIsAddingAll(false);
    }
  };

  const showFeverDate = (dateKey: string) => {
    setViewMonth(getMonthOf(dateKey));
    setPickedDate(dateKey);
  };

  const cells = [
    ...Array.from({ length: firstWeekday }, (_, index) => ({ key: `blank-${index}`, day: null })),
    ...Array.from({ length: dayCount }, (_, index) => ({ key: `day-${index + 1}`, day: index + 1 })),
  ];

  return (
    <>
      <NextPanel aria-labelledby={`${baseId}-next`}>
        <PanelTitle id={`${baseId}-next`}>다음에 살 때</PanelTitle>
        <Predictions>
          {visibleItems.map((item, index) => {
            const daysLeft = getDaysLeft(item.nextPurchaseDate);
            const isInList = toBuyNames.includes(item.name);
            const isAdding = addingNames.includes(item.name);
            const addError = addErrors[item.name];
            const addedTextId = `${baseId}-added-${index}`;
            return (
              <li key={item.name}>
                {/* 재료 그림 자리. 이모지가 없으면 이름 첫 글자를 넣는다. */}
                <ItemTile aria-hidden="true">{item.emoji ?? item.name.slice(0, 1)}</ItemTile>
                <PredictionBody>
                  <PredictionName>
                    <b>{item.name}</b>
                    <Badge $overdue={daysLeft < 0}>{getBadgeText(daysLeft)}</Badge>
                  </PredictionName>
                  <small>
                    보통 {item.cycleDays}일마다 사요 · <span>다음 구매 예상 {formatDate(item.nextPurchaseDate)}</span>
                  </small>
                  {addError && <AddError role="alert">{addError}</AddError>}
                </PredictionBody>
                {isInList ? (
                  <InListText id={addedTextId} tabIndex={-1}>
                    담겨 있어요
                  </InListText>
                ) : (
                  <SmallButton
                    type="button"
                    aria-label={`${item.name} 장보기 목록에 담기`}
                    // 요청 중에도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 막는다.
                    aria-disabled={isAdding || undefined}
                    onClick={() => handleAdd(item.name, addedTextId)}
                  >
                    {isAdding ? "담는 중..." : "담기"}
                  </SmallButton>
                )}
              </li>
            );
          })}
        </Predictions>

        {items.length > PREVIEW_COUNT && (
          <MoreButton type="button" aria-expanded={showAll} $open={showAll} onClick={() => setShowAll((prev) => !prev)}>
            {showAll ? "접기" : `${items.length - PREVIEW_COUNT}개 더 보기`}
            <ChevronDown size={16} aria-hidden="true" />
          </MoreButton>
        )}
      </NextPanel>

      <CalendarPanel aria-labelledby={`${baseId}-month`}>
        {nextFeverDate && (
          <FeverArea>
            <FeverButton type="button" onClick={() => showFeverDate(nextFeverDate)}>
              <FeverTile aria-hidden="true">
                <Flame size={20} />
              </FeverTile>
              <FeverText>
                <b>다음 피버타임 {formatDate(nextFeverDate)}</b>
                <small>
                  {nextFeverGroups.length === 1
                    ? `${formatDate(nextFeverGroups[0].purchasedAt)}에 같이 산 ${withObjectParticle(
                        getNamesText(nextFeverGroups[0].items),
                      )} 다시 같이 사요`
                    : "같은 날 산 재료를 다시 같이 사는 날이에요"}
                </small>
              </FeverText>
              <ChevronRight size={18} aria-hidden="true" />
            </FeverButton>
          </FeverArea>
        )}
        <CalendarBody>
          <CalendarArea>
            <MonthBar>
              <h2 id={`${baseId}-month`} aria-live="polite">
                <ScreenReaderOnly>다음 구매 날짜, </ScreenReaderOnly>
                {viewMonth.year}년 {viewMonth.month + 1}월
              </h2>
              <div>
                <NavButton type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
                  <ChevronLeft size={20} aria-hidden="true" />
                </NavButton>
                <NavButton type="button" aria-label="다음 달" onClick={() => moveMonth(1)}>
                  <ChevronRight size={20} aria-hidden="true" />
                </NavButton>
              </div>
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
                const isFever = feverGroupsByDate.has(dateKey);
                const isToday = dateKey === todayKey;
                const isShoppingDay = (firstWeekday + day - 1) % 7 === shoppingWeekday;
                const label = `${viewMonth.month + 1}월 ${day}일${isToday ? ", 오늘" : ""}${
                  isShoppingDay ? ", 장보는 날" : ""
                }${isFever ? ", 피버타임" : ""}${dayItems.length > 0 ? `, ${getNamesText(dayItems)} 구매 예상` : ""}`;
                return (
                  <DayButton
                    key={key}
                    type="button"
                    aria-label={label}
                    aria-pressed={dateKey === selectedDate}
                    onClick={() => setPickedDate(dateKey)}
                  >
                    <DayNumber $isToday={isToday} $isPast={dateKey < todayKey} $isBold={isToday || isShoppingDay}>
                      {day}
                    </DayNumber>
                    <Dot aria-hidden="true" $kind={isFever ? "fever" : dayItems.length > 0 ? "buy" : "none"} />
                  </DayButton>
                );
              })}
            </Days>

            <Legend>
              <span>
                <Dot aria-hidden="true" $kind="buy" $large />
                구매 예상
              </span>
              <span>
                <Dot aria-hidden="true" $kind="fever" $large />
                피버타임
              </span>
              {shoppingWeekday !== null && (
                <span>
                  <b>{weekdayLabels[shoppingWeekday]}</b>장보는 날
                </span>
              )}
            </Legend>
          </CalendarArea>

          <Selected aria-live="polite">
            <strong>
              {formatDate(selectedDate)} {weekdayLabels[getWeekday(selectedDate)]}요일에 살 재료
            </strong>
            {selectedFeverGroups.map((group) => (
              <FeverLine key={group.purchasedAt}>
                <Flame size={14} aria-hidden="true" />
                <span>
                  피버타임 · {formatDate(group.purchasedAt)}에 같이 산 {withObjectParticle(getNamesText(group.items))} 이날
                  다시 같이 사요
                </span>
              </FeverLine>
            ))}
            {selectedItems.length === 0 ? (
              selectedFeverGroups.length === 0 && <EmptyLine>이 날 살 재료는 없어요.</EmptyLine>
            ) : (
              <ul>
                {selectedItems.map((item) => (
                  <li key={item.name}>
                    <b>{item.name}</b>
                    <span>
                      보통 {item.cycleDays}일마다 · 마지막 구매 {formatDate(item.lastPurchasedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {selectedItems.length > 0 && (
              <AddAllButton
                type="button"
                // 요청 중에도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 막는다.
                aria-disabled={isAddingAll || undefined}
                onClick={handleAddAll}
              >
                <ListPlus size={16} aria-hidden="true" />
                {isAddingAll ? "담는 중..." : "장보기 목록에 담기"}
              </AddAllButton>
            )}
            {addResult?.date === selectedDate && (
              <AddMessage role={addResult.error ? "alert" : "status"}>{addResult.text}</AddMessage>
            )}
          </Selected>
        </CalendarBody>
      </CalendarPanel>
    </>
  );
}

export default PurchaseCalendar;

const pulse = keyframes`
  from { opacity: 1; }
  to { opacity: 0.5; }
`;

const panelStyle = `
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
`;

// 다음 구매 예상은 장보기 목록 옆 칸에 둔다. 불러오는 중·오류·빈 상태도 같은 자리에 같은 패널로 그린다.
const NextPanel = styled.section`
  ${panelStyle}
  padding: 8px 0 12px;
`;

// 옆 살 것 패널 제목과 같은 크기·여백으로 맞춘다.
const PanelTitle = styled.h2`
  padding: 16px 24px 8px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.3px;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

const EmptyText = styled.p`
  padding: 0 24px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-subtle);
  word-break: keep-all;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

// 당근 목록처럼 그림 자리 + 이름·배지 + 부가 정보 + 오른쪽 버튼으로 한 줄을 만든다.
const Predictions = styled.ul`
  list-style: none;
  display: grid;

  li {
    padding: 10px 24px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  @media (max-width: 760px) {
    li {
      padding-inline: 16px;
    }
  }
`;

const ItemTile = styled.span`
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text-muted);
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
`;

const PredictionBody = styled.div`
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;

  small {
    font-size: 13px;
    line-height: 1.45;
    color: var(--text-subtle);
    word-break: keep-all;
  }

  /* 좁은 화면에서 날짜가 "12월 / 5일"로 갈라지지 않게 다음 구매 예상은 한 덩어리로 줄을 바꾼다. */
  small span {
    white-space: nowrap;
  }
`;

const PredictionName = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;

  b {
    min-width: 0;
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
`;

// 지난 재료만 핑크로 눈에 띄게 하고, 나머지는 회색 칸 바탕으로 둔다.
const Badge = styled.span<{ $overdue: boolean }>`
  border-radius: 9999px;
  background: ${(props) => (props.$overdue ? "var(--block-pink)" : "var(--surface-soft)")};
  color: ${(props) => (props.$overdue ? "var(--text)" : "var(--text-muted)")};
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
`;

const AddError = styled.span`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  word-break: keep-all;
`;

const SmallButton = styled.button`
  flex-shrink: 0;
  height: 32px;
  border: 0;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 0 12px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &[aria-disabled="true"] {
    cursor: wait;
    opacity: 0.45;
  }
`;

const InListText = styled.span`
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-subtle);
  white-space: nowrap;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const MoreButton = styled.button<{ $open: boolean }>`
  margin: 0 12px;
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text-muted);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  svg {
    transform: rotate(${(props) => (props.$open ? "180deg" : "0deg")});
  }

  &:hover {
    background: var(--surface-soft);
  }
`;

// 피버타임은 달력 패널 맨 위에 한 줄 띠로 둔다. 넓은 화면에서는 날짜와 설명이 한 줄에 이어진다.
const FeverArea = styled.div`
  margin-bottom: 20px;
`;

const FeverButton = styled.button`
  width: 100%;
  border: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 8px 12px 8px 8px;
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
  cursor: pointer;

  b {
    font-size: 15px;
    font-weight: 600;
  }

  small {
    font-size: 13px;
    line-height: 1.45;
    color: var(--text-subtle);
    word-break: keep-all;
  }

  > svg {
    flex-shrink: 0;
    color: var(--text-subtle);
  }

  &:hover {
    background: var(--border);
  }
`;

const FeverText = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
`;

// 피버타임 표시는 작은 크림 칸 하나로만 색을 쓴다.
const FeverTile = styled.span`
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--block-cream);
  color: var(--text);
  display: grid;
  place-items: center;
`;

// 달력은 화면 폭을 다 쓰는 패널로 두고, 넓은 화면에서는 달력과 고른 날 재료를 나란히 놓는다.
const CalendarPanel = styled.section`
  ${panelStyle}
  grid-column: 1 / -1;
  padding: 20px 24px 24px;

  @media (max-width: 760px) {
    padding: 16px 16px 20px;
  }
`;

const CalendarBody = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const CalendarArea = styled.div`
  min-width: 0;
  padding-right: 32px;

  @media (max-width: 760px) {
    padding-right: 0;
  }
`;

const MonthBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  h2 {
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.2px;
  }

  div {
    display: flex;
    gap: 4px;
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
    font-size: 12px;
    font-weight: 500;
    color: var(--text-subtle);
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
  row-gap: 2px;
`;

const DayButton = styled.button`
  min-width: 0;
  height: 44px;
  border: 0;
  background: transparent;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  cursor: pointer;

  /* 고른 날은 숫자 원 둘레에 선을 그어 오늘(채운 원)과 겹쳐도 구분되게 한다. */
  &[aria-pressed="true"] > span:first-of-type {
    outline: 2px solid var(--text);
    outline-offset: 1px;
  }

  &:focus-visible {
    outline-offset: -2px;
  }
`;

const DayNumber = styled.span<{ $isToday: boolean; $isPast: boolean; $isBold: boolean }>`
  width: 30px;
  height: 30px;
  border-radius: 9999px;
  background: ${(props) => (props.$isToday ? "var(--primary)" : "transparent")};
  color: ${(props) =>
    props.$isToday ? "var(--on-primary)" : props.$isPast ? "var(--text-subtle)" : "var(--text)"};
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: ${(props) => (props.$isBold ? 700 : 500)};
`;

const Dot = styled.span<{ $kind: "buy" | "fever" | "none"; $large?: boolean }>`
  flex-shrink: 0;
  width: ${(props) => (props.$large ? "6px" : "4px")};
  height: ${(props) => (props.$large ? "6px" : "4px")};
  border-radius: 9999px;
  background: ${(props) =>
    props.$kind === "fever" ? "var(--warning)" : props.$kind === "buy" ? "var(--success)" : "transparent"};
`;

const Legend = styled.p`
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 13px;
  color: var(--text-subtle);

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  b {
    color: var(--text);
    font-weight: 700;
  }
`;

// 고른 날의 재료는 상자 대신 구분선으로 나눈다. 넓은 화면은 달력 오른쪽 세로선, 좁은 화면은 달력 아래 가로선이다.
const Selected = styled.div`
  min-width: 0;
  border-left: 1px solid var(--border);
  padding-left: 32px;
  display: grid;
  align-content: start;
  gap: 12px;

  @media (max-width: 760px) {
    margin-top: 16px;
    border-left: 0;
    border-top: 1px solid var(--border);
    padding: 16px 0 0;
  }

  strong {
    font-size: 15px;
    font-weight: 700;
  }

  ul {
    list-style: none;
    display: grid;
    gap: 8px;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 8px;
  }

  li b {
    font-size: 15px;
    font-weight: 600;
  }

  li span {
    font-size: 13px;
    color: var(--text-subtle);
  }
`;

const FeverLine = styled.p`
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--text-muted);
  word-break: keep-all;

  svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--warning);
  }
`;

const EmptyLine = styled.p`
  font-size: 14px;
  color: var(--text-subtle);
`;

// 보조 버튼이라 테두리 알약으로 둔다.
const AddAllButton = styled.button`
  justify-self: start;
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

  &:hover {
    background: var(--surface-soft);
  }

  &[aria-disabled="true"] {
    cursor: wait;
    opacity: 0.45;
  }
`;

const AddMessage = styled.p`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  word-break: keep-all;
`;

const StatusArea = styled.div`
  padding: 16px 24px 0;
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

  @media (max-width: 760px) {
    padding-inline: 16px;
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
  margin: 12px 24px 4px;
  height: 360px;
  border-radius: 12px;
  background: var(--surface-soft);
  animation: ${pulse} 0.9s ease-in-out infinite alternate;

  @media (max-width: 760px) {
    margin-inline: 16px;
  }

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
