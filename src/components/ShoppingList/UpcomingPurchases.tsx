/*
 * 장보기 목록 화면의 "다가오는 장보기" 목록이다.
 * 재료마다 산 날과 구매 주기로 서버가 계산한 다음 구매 날짜를 날짜별로 묶어, 살 게 있는 날만 가까운 순으로 보여 준다.
 * 다음 구매일이 이미 지난 재료는 오늘 묶음에 모으고 "N일 지남"으로 알린다.
 * 같은 날 산 재료들의 구매 주기가 다시 겹치는 날(피버타임)이 보이는 날짜와 같으면 그 날짜 머리에 작은 불꽃을 둔다.
 * 오늘부터 7일 안의 재료는 처음부터 체크해 두고, 여러 날짜에서 고른 재료를 맨 아래 버튼 하나로 한 번에 담는다.
 * 이미 살 것에 있는 재료는 "담김"으로 보여 주고 고를 수 없다. 서버도 이미 목록에 있는 재료는 건너뛴다.
 * 날짜는 모두 지역 날짜 "yyyy-MM-dd" 문자열로 다뤄 시간대 때문에 하루씩 어긋나지 않게 한다.
 * 부르는 쪽이 냉장고마다 key를 바꿔 새로 그리므로, 냉장고를 바꿔도 이전 냉장고 응답이 남지 않는다.
 */
import { useEffect, useId, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { CalendarClock, Check, ChevronDown, Flame, ListPlus } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { getPurchaseSchedule } from "../../api/purchaseSchedule";
import type { PurchaseScheduleItem } from "../../api/purchaseSchedule";
import type { ShoppingListItem } from "../../api/shoppingList";
import { playSound } from "../../sound/soundEffects";
import Chip from "../Common/Chip";
import EmptyState from "../Common/EmptyState";
import useDelayedFlag, { SKELETON_DELAY_MS } from "../Common/useDelayedFlag";
import { getDaysLeft } from "../Fridge/fridgeLayout";
import { getDateAfter } from "../Library/libraryDate";

type UpcomingPurchasesProps = {
  fridgeId: number;
  // 살 것(안 산 재료)의 이름. 이미 담긴 재료는 고를 수 없게 "담김"으로 보여 준다.
  toBuyNames: string[];
  // 고른 재료를 한 번에 담는다. 장보기 목록을 가진 화면이 담고 목록을 바꾼다. 새로 담은 재료를 돌려주고, 실패하면 던진다.
  onAddToList: (names: string[]) => Promise<ShoppingListItem[]>;
};

// 담은 결과 문구는 그때의 살 것 목록(listKey)일 때만 보여 준다. 목록이 바뀌면 사라진다.
type AddResult = { listKey: string; text: string; error: boolean };

type ScheduleState =
  | { status: "loading" }
  | { status: "success"; items: PurchaseScheduleItem[] }
  | { status: "error"; message: string };

type DateGroup = { date: string; items: PurchaseScheduleItem[] };

const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];
// 주기의 최소공배수가 이보다 길면 1년 넘게 뒤라 장보기 계획에 쓸모가 없어 피버타임으로 치지 않는다.
const MAX_FEVER_PERIOD_DAYS = 365;
// 오늘부터 이 날수 안에 살 재료만 처음부터 체크해 둔다.
const DEFAULT_CHECK_DAYS = 7;
// 처음에는 가까운 날짜 묶음만 이만큼 보여 주고 나머지는 "더 보기"로 편다.
const INITIAL_GROUP_COUNT = 5;
// 서버가 한 번에 받는 이름 수(1~30개)다. 넘으면 나눠 보낸다.
const MAX_NAMES_PER_REQUEST = 30;
const skeletonKeys = ["a", "b", "c"];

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
// 그날이 이미 지났으면 같은 간격으로 오늘 이후 처음 겹치는 날을 쓴다.
function getFeverDates(items: PurchaseScheduleItem[]) {
  const itemsByPurchase = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    if (item.cycleDays <= 0) continue;
    itemsByPurchase.set(item.lastPurchasedAt, [...(itemsByPurchase.get(item.lastPurchasedAt) ?? []), item]);
  }

  const dates = new Set<string>();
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
    dates.add(addDays(purchasedAt, repeat * period));
  }
  return dates;
}

// 이미 지난 재료는 지금 사야 하므로 오늘 묶음에 모은다. 서버가 다음 구매일 순으로 주지만 오늘로 옮긴 날짜 때문에 다시 정렬한다.
function groupByDate(items: PurchaseScheduleItem[], todayKey: string): DateGroup[] {
  const itemsByDate = new Map<string, PurchaseScheduleItem[]>();
  for (const item of items) {
    const date = item.nextPurchaseDate < todayKey ? todayKey : item.nextPurchaseDate;
    itemsByDate.set(date, [...(itemsByDate.get(date) ?? []), item]);
  }
  return [...itemsByDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, groupItems]) => ({ date, items: groupItems }));
}

// "2026-12-05" → "12/5 (토)"
function formatGroupDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return `${month}/${day} (${weekdayLabels[new Date(year, month - 1, day).getDay()]})`;
}

// 서버는 같은 이름인지 볼 때 공백을 무시하므로 화면에서도 공백을 빼고 비교한다.
function toNameKey(name: string) {
  return name.replace(/\s+/g, "");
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

function getListKey(names: string[]) {
  return [...new Set(names.map(toNameKey))].sort().join("\n");
}

function UpcomingPurchases({ fridgeId, toBuyNames, onAddToList }: UpcomingPurchasesProps) {
  const baseId = useId();
  const [schedule, setSchedule] = useState<ScheduleState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  // 기본 체크(오늘~7일 안은 체크, 나머지는 해제)에서 사용자가 바꾼 재료 이름만 적는다.
  const [toggledNames, setToggledNames] = useState<string[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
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

  const renderBody = () => {
    if (schedule.status === "loading") {
      return (
        <SkeletonList aria-busy="true">
          <ScreenReaderOnly role="status">다가오는 장보기를 불러오는 중이에요.</ScreenReaderOnly>
          {skeletonKeys.map((key) => (
            <SkeletonRow key={key} aria-hidden="true" $hidden={!showSkeleton} />
          ))}
        </SkeletonList>
      );
    }

    if (schedule.status === "error") {
      return (
        <EmptyState
          kind="error"
          title="다가오는 장보기를 불러오지 못했어요."
          description={schedule.message}
          action={{ label: "다시 시도", onClick: handleRetry }}
        />
      );
    }

    if (schedule.items.length === 0) {
      return (
        <EmptyState
          kind="first"
          icon={CalendarClock}
          title="아직 다가오는 장보기가 없어요."
          description="장 본 기록이 쌓이면 다음에 살 날을 알려 드려요."
        />
      );
    }

    const todayKey = getDateAfter(0);
    const checkUntilKey = getDateAfter(DEFAULT_CHECK_DAYS);
    const groups = groupByDate(schedule.items, todayKey);
    const visibleGroups = isExpanded ? groups : groups.slice(0, INITIAL_GROUP_COUNT);
    const feverDates = getFeverDates(schedule.items);
    const inListKeys = new Set(toBuyNames.map(toNameKey));

    const isInList = (item: PurchaseScheduleItem) => inListKeys.has(toNameKey(item.name));
    const isChecked = (item: PurchaseScheduleItem, date: string) =>
      !isInList(item) && (date <= checkUntilKey) !== toggledNames.includes(item.name);
    // 보이는 날짜 묶음에서 고른 재료만 담는다. 접어 둔 날짜의 재료는 사용자가 보지 못했으므로 넣지 않는다.
    const namesToAdd = visibleGroups.flatMap(({ date, items }) =>
      items.filter((item) => isChecked(item, date)).map((item) => item.name),
    );
    const listKey = getListKey(toBuyNames);
    const visibleResult = addResult?.listKey === listKey ? addResult : null;

    const toggleItem = (name: string) => {
      setToggledNames((prev) => (prev.includes(name) ? prev.filter((prevName) => prevName !== name) : [...prev, name]));
      setAddResult(null);
    };

    // 서버가 한 번에 30개까지 받으므로 나눠 보낸다. 중간에 실패하면 앞서 담긴 재료는 "담김"이 되고 나머지 체크는 그대로 둔다.
    const handleAdd = async () => {
      if (isAdding || namesToAdd.length === 0) return;
      const names = namesToAdd;
      setIsAdding(true);
      setAddResult(null);
      const added: ShoppingListItem[] = [];
      try {
        for (let start = 0; start < names.length; start += MAX_NAMES_PER_REQUEST) {
          added.push(...(await onAddToList(names.slice(start, start + MAX_NAMES_PER_REQUEST))));
        }
        playSound(added.length > 0 ? "success" : "toggleOff");
        // 새로 담은 재료가 살 것에 더해진 목록일 때 결과를 보여 준다.
        const nextKey = getListKey([...toBuyNames, ...added.map((item) => item.name)]);
        setAddResult({ listKey: nextKey, text: getAddResultText(added.length, names.length), error: false });
      } catch (error) {
        playSound("error");
        const nextKey = getListKey([...toBuyNames, ...added.map((item) => item.name)]);
        const prefix = added.length > 0 ? `${added.length}개는 담았어요. ` : "";
        setAddResult({ listKey: nextKey, text: `${prefix}${getAddErrorMessage(error)}`, error: true });
      } finally {
        setIsAdding(false);
      }
    };

    return (
      <>
        <Groups>
          {visibleGroups.map(({ date, items }, groupIndex) => {
            const daysLeft = getDaysLeft(date);
            const headId = `${baseId}-group-${groupIndex}`;
            return (
              <Group key={date} aria-labelledby={headId}>
                <GroupHead id={headId}>
                  <span>{formatGroupDate(date)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{daysLeft === 0 ? "오늘" : `${daysLeft}일 뒤`}</span>
                  {feverDates.has(date) && (
                    <FeverMark role="img" aria-label="피버타임">
                      <Flame size={16} aria-hidden="true" />
                    </FeverMark>
                  )}
                </GroupHead>
                <ItemList>
                  {items.map((item, itemIndex) => {
                    const inList = isInList(item);
                    const checked = isChecked(item, date);
                    const overdueDays = item.nextPurchaseDate < todayKey ? -getDaysLeft(item.nextPurchaseDate) : 0;
                    const checkId = `${headId}-item-${itemIndex}`;
                    const inListId = `${checkId}-in-list`;
                    return (
                      <Item key={item.name} $disabled={inList}>
                        <CheckInput
                          id={checkId}
                          type="checkbox"
                          checked={checked}
                          disabled={inList}
                          aria-describedby={inList ? inListId : undefined}
                          onChange={() => toggleItem(item.name)}
                        />
                        <CheckBox aria-hidden="true" $checked={checked}>
                          {checked && <Check size={14} strokeWidth={3} />}
                        </CheckBox>
                        <ItemTile aria-hidden="true">{item.emoji ?? item.name.slice(0, 1)}</ItemTile>
                        <ItemName htmlFor={checkId}>{item.name}</ItemName>
                        {overdueDays > 0 && (
                          <ItemChip size="sm" tone="danger" variant="solid">
                            {overdueDays}일 지남
                          </ItemChip>
                        )}
                        {inList && (
                          <ItemChip size="sm" id={inListId}>
                            담김
                          </ItemChip>
                        )}
                        <Cycle>{item.cycleDays}일마다</Cycle>
                      </Item>
                    );
                  })}
                </ItemList>
              </Group>
            );
          })}
        </Groups>

        {groups.length > INITIAL_GROUP_COUNT && !isExpanded && (
          <MoreButton type="button" onClick={() => setIsExpanded(true)}>
            더 보기
            <ChevronDown size={16} aria-hidden="true" />
          </MoreButton>
        )}

        <AddRow>
          <AddButton
            type="button"
            // 요청 중이나 담을 재료가 없을 때도 포커스가 빠지지 않게 disabled 대신 aria-disabled로 막는다.
            aria-disabled={isAdding || namesToAdd.length === 0 || undefined}
            aria-busy={isAdding || undefined}
            onClick={handleAdd}
          >
            <ListPlus size={18} aria-hidden="true" />
            {isAdding ? "담는 중..." : `선택한 ${namesToAdd.length}개 담기`}
          </AddButton>
          {visibleResult && (
            <AddMessage role={visibleResult.error ? "alert" : "status"} $error={visibleResult.error}>
              {visibleResult.text}
            </AddMessage>
          )}
        </AddRow>
      </>
    );
  };

  return (
    <Panel aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`}>다가오는 장보기</h2>
      {renderBody()}
    </Panel>
  );
}

export default UpcomingPurchases;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

// 살 것 패널 옆 칸을 쓰는 흰 패널이다.
const Panel = styled.section`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px 20px 24px;

  h2 {
    padding: 4px 4px 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }

  @media (max-width: 760px) {
    padding: 16px 12px 20px;
  }
`;

const Groups = styled.div`
  margin-top: 8px;
  display: grid;
`;

// 날짜 묶음 사이는 구분선으로만 나눈다.
const Group = styled.section`
  padding: 12px 4px 4px;

  & + & {
    border-top: 1px solid var(--border-soft);
  }
`;

const GroupHead = styled.h3`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
`;

const FeverMark = styled.span`
  flex-shrink: 0;
  display: inline-grid;
  color: color-mix(in srgb, var(--warning) 70%, var(--text));
`;

const ItemList = styled.ul`
  list-style: none;
  display: grid;
`;

const Item = styled.li<{ $disabled: boolean }>`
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
  color: var(--text);
  display: grid;
  place-items: center;
  font-size: 17px;
  font-weight: 700;
  pointer-events: none;
`;

const ItemName = styled.label`
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
  pointer-events: none;
`;

// 줄 끝에 붙는 상태 칩이다. 줄 전체가 눌리는 체크 칸이라 칩은 눌림을 가로채지 않는다.
const ItemChip = styled(Chip)`
  flex-shrink: 0;
  pointer-events: none;
`;

const Cycle = styled.span`
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  pointer-events: none;
`;

const MoreButton = styled.button`
  width: 100%;
  height: 40px;
  margin-top: 8px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }
`;

const AddRow = styled.div`
  margin-top: 16px;
  border-top: 1px solid var(--border);
  padding: 16px 4px 0;
  display: grid;
  gap: 8px;
`;

// 화면의 주요 버튼은 살 것 담기이므로 이 버튼은 테두리 알약으로 둔다.
const AddButton = styled.button`
  width: 100%;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 15px;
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

const AddMessage = styled.p<{ $error: boolean }>`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
  color: ${(props) => (props.$error ? "color-mix(in srgb, var(--danger) 70%, var(--text))" : "var(--text)")};
  word-break: keep-all;
`;

const SkeletonList = styled.div`
  margin-top: 12px;
  display: grid;
  gap: 12px;
`;

const SkeletonRow = styled.div<{ $hidden: boolean }>`
  height: 120px;
  visibility: ${(props) => (props.$hidden ? "hidden" : "visible")};
  border-radius: 12px;
  background: var(--surface-soft);
  animation: ${pulse} 1.4s ease-in-out infinite;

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
