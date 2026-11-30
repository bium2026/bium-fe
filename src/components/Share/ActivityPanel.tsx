/*
 * 냉장고를 함께 쓰는 사람들이 재료를 어떻게 바꿨는지 최근 순으로 보여 주는 활동 기록이다.
 * 요리로 줄이거나 되돌린 기록은 재료마다 한 줄씩 오는데, 되돌리기는 요리 단위라서 같은 요리는 한 줄로 묶는다.
 * 재료를 줄인 줄의 되돌리기 버튼으로 그 요리에서 뺀 재료를 모두 냉장고로 되돌린다.
 * 받은 기록을 종류별로 골라 보고, 날짜별로 나눠 보여 준다.
 * 서버는 기록을 50개씩 나눠 주고, 더 보기를 누르면 더 오래된 기록을 이어 붙인다. 종류 고르기는 지금까지 받은 기록에서 한다.
 */
import { useEffect, useId, useRef, useState } from "react";
import styled from "@emotion/styled";
import {
  ArrowRightLeft,
  CookingPot,
  Crown,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Activity, ActivityAction } from "../../api/fridgeShare";
import {
  formatActivityTime,
  formatClockTime,
  getActivityDayLabel,
  getObjectParticle,
  getShareErrorMessage,
} from "./shareFormat";
import { Avatar, Feedback, OutlineButton, Panel, SmallButton, getAvatarTone } from "./shareStyles";
import { playSound } from "../../sound/soundEffects";

type ActivityPanelProps = {
  activities: Activity[];
  // 더 오래된 기록이 남아 있으면 true
  hasMore: boolean;
  onLoadMore: () => Promise<void>;
  onUndoCooking: (cookingLogId: number) => Promise<void>;
};

// 활동 기록 한 줄. 요리 기록은 같은 요리의 재료 이름을 itemNames에 모은다.
type ActivityRow = Activity & { itemNames: string[] };

type ActivityFilter = "all" | "add" | "edit" | "out" | "cook" | "member";

const MAX_SHOWN_ITEM_NAMES = 3;
const TODAY_LABEL = "오늘";

const filters: { id: ActivityFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "add", label: "넣기" },
  { id: "edit", label: "수정·이동" },
  { id: "out", label: "빼기" },
  { id: "cook", label: "요리" },
  { id: "member", label: "멤버" },
];

const actionMeta: Record<ActivityAction, { icon: LucideIcon; verb: string; filter: ActivityFilter }> = {
  ADD: { icon: Plus, verb: "넣었어요", filter: "add" },
  UPDATE: { icon: Pencil, verb: "수정했어요", filter: "edit" },
  MOVE: { icon: ArrowRightLeft, verb: "옮겼어요", filter: "edit" },
  DELETE: { icon: Trash2, verb: "뺐어요", filter: "out" },
  DEDUCT: { icon: CookingPot, verb: "요리에 썼어요", filter: "cook" },
  RESTORE: { icon: RotateCcw, verb: "요리 전으로 되돌렸어요", filter: "cook" },
  JOIN: { icon: LogIn, verb: "냉장고에 참여했어요", filter: "member" },
  LEAVE: { icon: LogOut, verb: "냉장고에서 나갔어요", filter: "member" },
  REMOVE: { icon: UserMinus, verb: "내보냈어요", filter: "member" },
  TRANSFER_OWNER: { icon: Crown, verb: "주인을 넘겼어요", filter: "member" },
};

// 같은 요리의 같은 동작을 맨 처음(가장 최근) 줄에 모은다. 서버는 재료를 넣은 반대 순서로 주므로 이름 순서를 되돌린다.
// 더 보기로 이어 붙인 기록까지 한꺼번에 묶어서, 같은 요리가 페이지 사이에서 나뉘어 와도 한 줄로 보인다.
function groupActivities(activities: Activity[]) {
  const rows: ActivityRow[] = [];
  const cookingRows = new Map<string, ActivityRow>();
  for (const activity of activities) {
    // 서버에 새 동작이 먼저 생기면 화면이 모르는 값이 온다. 보여 줄 문구가 없어 그 줄은 건너뛴다.
    if (!(activity.action in actionMeta)) continue;
    const itemNames = activity.itemName ? [activity.itemName] : [];
    if (activity.cookingLogId === null) {
      rows.push({ ...activity, itemNames });
      continue;
    }
    const key = `${activity.cookingLogId}-${activity.action}`;
    const row = cookingRows.get(key);
    if (row) {
      row.itemNames.unshift(...itemNames);
    } else {
      const newRow = { ...activity, itemNames };
      cookingRows.set(key, newRow);
      rows.push(newRow);
    }
  }
  return rows;
}

// 기록은 최근 순이라 날짜가 바뀔 때마다 새 묶음을 연다.
function groupByDay(rows: ActivityRow[]) {
  const days: { label: string; rows: ActivityRow[] }[] = [];
  for (const row of rows) {
    const label = getActivityDayLabel(row.createdAt);
    const last = days[days.length - 1];
    if (last?.label === label) last.rows.push(row);
    else days.push({ label, rows: [row] });
  }
  return days;
}

function getItemNamesText(itemNames: string[]) {
  const shown = itemNames.slice(0, MAX_SHOWN_ITEM_NAMES).join(", ");
  const hiddenCount = itemNames.length - MAX_SHOWN_ITEM_NAMES;
  return hiddenCount > 0 ? `${shown} 외 ${hiddenCount}개` : shown;
}

function ActivityText({ nickname, action, itemNames, targetNickname }: ActivityRow) {
  const { verb } = actionMeta[action];
  // 내보낸 기록과 주인을 넘긴 기록은 재료가 아니라 대상 멤버를 알려 준다.
  if (targetNickname) {
    return (
      <>
        <b>{nickname}</b> 님이 <b>{targetNickname}</b> 님{action === "TRANSFER_OWNER" ? "에게" : "을"} {verb}
      </>
    );
  }
  if (itemNames.length === 0) {
    return (
      <>
        <b>{nickname}</b> 님이 {verb}
      </>
    );
  }
  const itemsText = getItemNamesText(itemNames);
  return (
    <>
      <b>{nickname}</b> 님이 <b>{itemsText}</b>
      {getObjectParticle(itemsText)} {verb}
    </>
  );
}

function ActivityPanel({ activities, hasMore, onLoadMore, onUndoCooking }: ActivityPanelProps) {
  const [filter, setFilter] = useState<ActivityFilter>("all");
  // 되돌리는 중인 요리와, 되돌리지 못한 요리의 오류를 요리마다 따로 둔다.
  const [undoingIds, setUndoingIds] = useState<number[]>([]);
  const [undoErrors, setUndoErrors] = useState<Record<number, string>>({});
  const undoneLabelId = useId();
  const allChipRef = useRef<HTMLButtonElement>(null);
  // 되돌리면 버튼이 "되돌림" 글자로 바뀌며 사라져 키보드 초점을 잃는다.
  // 되돌리는 요리를 기억해 두었다가 바뀐 글자가 그려지면 그쪽으로 초점을 옮긴다.
  const focusAfterUndoRef = useRef<number | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  useEffect(() => {
    const cookingLogId = focusAfterUndoRef.current;
    if (cookingLogId === null) return;
    const label = document.getElementById(`${undoneLabelId}-${cookingLogId}`);
    if (!label) return;
    focusAfterUndoRef.current = null;
    label.focus();
  }, [activities, undoneLabelId]);

  const handleUndo = async (cookingLogId: number) => {
    if (undoingIds.includes(cookingLogId)) return;
    setUndoingIds((prev) => [...prev, cookingLogId]);
    setUndoErrors((prev) => ({ ...prev, [cookingLogId]: "" }));
    // 되돌린 결과는 기다리는 사이에 목록으로 들어올 수 있어 요청 전에 남긴다.
    focusAfterUndoRef.current = cookingLogId;
    try {
      await onUndoCooking(cookingLogId);
      playSound("delete");
    } catch (error) {
      playSound("error");
      focusAfterUndoRef.current = null;
      setUndoErrors((prev) => ({
        ...prev,
        [cookingLogId]: getShareErrorMessage(error, "되돌리지 못했어요. 잠시 후 다시 시도해 주세요."),
      }));
    } finally {
      setUndoingIds((prev) => prev.filter((id) => id !== cookingLogId));
    }
  };

  // '전체 기록 보기' 버튼이 사라지므로 포커스를 '전체' 칩으로 옮긴다.
  const showAll = () => {
    setFilter("all");
    requestAnimationFrame(() => allChipRef.current?.focus());
  };

  const handleLoadMore = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    setMoreError("");
    try {
      await onLoadMore();
    } catch (error) {
      setMoreError(getShareErrorMessage(error, "기록을 더 불러오지 못했어요. 다시 시도해 주세요."));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const rows = groupActivities(activities);
  const shownRows = filter === "all" ? rows : rows.filter((row) => actionMeta[row.action].filter === filter);
  const days = groupByDay(shownRows);

  return (
    <Panel aria-labelledby="share-activity-title">
      <Title id="share-activity-title">활동 기록</Title>

      {rows.length === 0 ? (
        <Empty>
          <p>아직 기록이 없어요. 재료를 넣거나 고치면 여기에 남아요.</p>
        </Empty>
      ) : (
        <>
          <Chips role="group" aria-label="활동 종류">
            {filters.map(({ id, label }) => (
              <Chip
                key={id}
                ref={id === "all" ? allChipRef : undefined}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </Chip>
            ))}
          </Chips>

          {days.length === 0 ? (
            <Empty>
              {/* 종류 고르기는 받은 기록에서만 하므로, 더 오래된 기록이 남아 있으면 더 보기로 찾을 수 있다고 알린다. */}
              <p>{hasMore ? "지금까지 불러온 기록에는 이 종류가 없어요." : "이 종류의 기록은 아직 없어요."}</p>
              <OutlineButton type="button" onClick={showAll}>
                전체 기록 보기
              </OutlineButton>
            </Empty>
          ) : (
            days.map((day) => (
              <Day key={day.rows[0].id}>
                <DayLabel>{day.label}</DayLabel>
                <List>
                  {day.rows.map((row) => {
                    const { icon: Icon } = actionMeta[row.action];
                    const { cookingLogId } = row;
                    const canUndo = row.action === "DEDUCT" && cookingLogId !== null;
                    const isUndoing = cookingLogId !== null && undoingIds.includes(cookingLogId);
                    const undoError = cookingLogId !== null ? undoErrors[cookingLogId] : undefined;
                    return (
                      <li key={row.id}>
                        <AvatarMark aria-hidden="true">
                          <Avatar $tone={getAvatarTone(row.nickname)}>{row.nickname.slice(0, 1)}</Avatar>
                          <ActionBadge>
                            <Icon size={11} />
                          </ActionBadge>
                        </AvatarMark>
                        <Body>
                          <Text>
                            <ActivityText {...row} />
                          </Text>
                          <Time dateTime={row.createdAt}>
                            {day.label === TODAY_LABEL ? formatActivityTime(row.createdAt) : formatClockTime(row.createdAt)}
                          </Time>
                        </Body>
                        {canUndo &&
                          (row.undone ? (
                            <UndoneLabel id={`${undoneLabelId}-${cookingLogId}`} tabIndex={-1}>
                              되돌림
                            </UndoneLabel>
                          ) : (
                            <SmallButton
                              type="button"
                              aria-disabled={isUndoing}
                              aria-label={`${getItemNamesText(row.itemNames)} 요리 되돌리기`}
                              onClick={() => handleUndo(cookingLogId)}
                            >
                              {isUndoing ? "되돌리는 중" : "되돌리기"}
                            </SmallButton>
                          ))}
                        {undoError && <UndoError role="alert">{undoError}</UndoError>}
                      </li>
                    );
                  })}
                </List>
              </Day>
            ))
          )}
        </>
      )}

      {hasMore && (
        <MoreArea>
          <OutlineButton type="button" onClick={handleLoadMore} aria-disabled={isLoadingMore || undefined}>
            {isLoadingMore ? "불러오는 중..." : moreError ? "다시 시도" : "더 보기"}
          </OutlineButton>
          {moreError && (
            <Feedback $error role="alert">
              {moreError}
            </Feedback>
          )}
        </MoreArea>
      )}
    </Panel>
  );
}

export default ActivityPanel;

const Title = styled.h2`
  font-size: 18px;
  line-height: 26px;
  font-weight: 700;
`;

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const Chip = styled.button`
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 0 14px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &[aria-pressed="true"] {
    background: var(--primary);
    color: var(--on-primary);
  }
`;

const Day = styled.section`
  display: grid;
  gap: 4px;
`;

const DayLabel = styled.h3`
  margin-top: 8px;
  color: var(--text-subtle);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
`;

const List = styled.ol`
  list-style: none;
  display: grid;

  li {
    padding: 10px 0;
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 12px;
  }
`;

const AvatarMark = styled.span`
  position: relative;
  width: 40px;
  height: 40px;
`;

// 아바타 오른쪽 아래에 어떤 동작이었는지 작은 아이콘으로 붙인다.
const ActionBadge = styled.span`
  position: absolute;
  right: -4px;
  bottom: -4px;
  box-sizing: border-box;
  width: 22px;
  height: 22px;
  border: 2px solid var(--surface);
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  display: grid;
  place-items: center;
`;

const Body = styled.div`
  min-width: 0;
  display: grid;
  gap: 2px;
`;

const Text = styled.p`
  color: var(--text);
  font-size: 16px;
  line-height: 24px;
  overflow-wrap: anywhere;

  b {
    font-weight: 700;
  }

  @media (max-width: 760px) {
    font-size: 15px;
    line-height: 22px;
  }
`;

const Time = styled.time`
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
`;

const UndoneLabel = styled.span`
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
`;

const UndoError = styled.p`
  grid-column: 2 / -1;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
`;

const Empty = styled.div`
  padding: 40px 0 32px;
  display: grid;
  justify-items: center;
  gap: 12px;
  text-align: center;

  p {
    color: var(--text-muted);
    font-size: 15px;
    line-height: 22px;
  }
`;

// 목록 맨 아래 줄. 위 기록과 옅은 선으로 나눈다.
const MoreArea = styled.div`
  border-top: 1px solid var(--border-soft);
  padding-top: 16px;
  display: grid;
  justify-items: center;
  gap: 8px;
`;
