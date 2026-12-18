/*
 * 냉장고를 함께 쓰는 사람들이 재료를 어떻게 바꿨는지 최근 순으로 보여 주는 활동 기록이다.
 * 커밋 기록처럼 날짜마다 제목을 달고, 왼쪽 세로줄을 따라 기록을 한 줄씩 짧게 늘어놓는다.
 * 같은 일을 연달아 한 기록은 한 줄로 묶고, 펼치기 버튼을 누르면 그 아래에 각 시각을 늘어놓는다.
 * 재료를 줄인 줄의 되돌리기 버튼으로 그 요리에서 뺀 재료를 모두 냉장고로 되돌린다.
 * 서버는 기록을 50개씩 나눠 주고, 더 보기를 누르면 더 오래된 기록을 이어 붙인다. 종류 고르기는 지금까지 받은 기록에서 한다.
 */
import { useEffect, useId, useRef, useState } from "react";
import styled from "@emotion/styled";
import { ChevronDown, History } from "lucide-react";
import type { Activity } from "../../api/fridgeShare";
import EmptyState from "../Common/EmptyState";
import ActivityText from "./ActivityText";
import type { ActivityFilter, ActivityRow } from "./activityRows";
import { actionMeta, activityFilters, getItemNamesText, getMovePlaceText, getRowPlaceText, groupActivities } from "./activityRows";
import { formatActivityTime, formatClockTime, getActivityDay, getShareErrorMessage } from "./shareFormat";
import { Avatar, Feedback, OutlineButton, SmallButton, getAvatarTone } from "./shareStyles";

type ActivityTimelineProps = {
  activities: Activity[];
  // 더 오래된 기록이 남아 있으면 true
  hasMore: boolean;
  onLoadMore: () => Promise<void>;
  onUndoCooking: (cookingLogId: number) => Promise<void>;
};

// 기록은 최근 순이라 날짜가 바뀔 때마다 새 묶음을 연다.
function groupByDay(rows: ActivityRow[]) {
  const days: { title: string; isToday: boolean; rows: ActivityRow[] }[] = [];
  for (const row of rows) {
    const { title, isToday } = getActivityDay(row.createdAt);
    const last = days[days.length - 1];
    if (last?.title === title) last.rows.push(row);
    else days.push({ title, isToday, rows: [row] });
  }
  return days;
}

function ActivityTimeline({ activities, hasMore, onLoadMore, onUndoCooking }: ActivityTimelineProps) {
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
  // 펼친 묶음 줄. 묶음 줄의 id는 가장 최근 기록이라 더 보기로 묶음이 길어져도 그대로다.
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const repeatsId = useId();

  const toggleExpanded = (id: number) =>
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));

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
    } catch (error) {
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

  const moreArea = hasMore && (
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
  );

  if (rows.length === 0) {
    return (
      <Wrap>
        <EmptyState kind="first" icon={History} title="아직 기록이 없어요." />
        {moreArea}
      </Wrap>
    );
  }

  return (
    <Wrap>
      <Chips role="group" aria-label="활동 종류">
        {activityFilters.map(({ id, label }) => (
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
        // 종류 고르기는 받은 기록에서만 하므로, 더 오래된 기록이 남아 있으면 더 보기로 찾을 수 있다고 알린다.
        <EmptyState
          kind="filtered"
          title={hasMore ? "지금까지 불러온 기록에는 이 종류가 없어요." : "이 종류의 기록은 아직 없어요."}
          action={{ label: "전체 기록 보기", onClick: showAll }}
        />
      ) : (
        <Timeline>
          {days.map((day) => (
            <Day key={day.rows[0].id}>
              <DayTitle>
                <Node aria-hidden="true" />
                {day.title}
              </DayTitle>
              <List>
                {day.rows.map((row) => {
                  const { icon: Icon } = actionMeta[row.action];
                  const { cookingLogId } = row;
                  const canUndo = row.action === "DEDUCT" && cookingLogId !== null;
                  const isUndoing = cookingLogId !== null && undoingIds.includes(cookingLogId);
                  const undoError = cookingLogId !== null ? undoErrors[cookingLogId] : undefined;
                  const isRepeated = row.repeats.length > 1;
                  const isExpanded = expandedIds.includes(row.id);
                  // 묶은 기록의 위치가 서로 다르면 줄 머리 대신 각 시각 옆에 위치를 적는다.
                  const showsRepeatPlace =
                    getRowPlaceText(row) === null && row.repeats.some((repeat) => getMovePlaceText(repeat) !== null);
                  return (
                    <li key={row.id}>
                      <SmallAvatar aria-hidden="true" $tone={getAvatarTone(row.nickname)}>
                        {row.nickname.slice(0, 1)}
                      </SmallAvatar>
                      <Text>
                        <ActivityText {...row} />
                      </Text>
                      {canUndo && (
                        <UndoSlot>
                          {row.undone ? (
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
                          )}
                        </UndoSlot>
                      )}
                      {isRepeated && (
                        <UndoSlot>
                          <ToggleButton
                            type="button"
                            aria-expanded={isExpanded}
                            aria-controls={`${repeatsId}-${row.id}`}
                            aria-label={`${getItemNamesText(row.itemNames)} 기록 ${row.repeats.length}개 ${isExpanded ? "접기" : "펼치기"}`}
                            onClick={() => toggleExpanded(row.id)}
                          >
                            {isExpanded ? "접기" : "펼치기"}
                            <ChevronDown size={14} aria-hidden="true" />
                          </ToggleButton>
                        </UndoSlot>
                      )}
                      <Meta>
                        <Icon size={14} aria-hidden="true" />
                        <time dateTime={row.createdAt}>
                          {day.isToday ? formatActivityTime(row.createdAt) : formatClockTime(row.createdAt)}
                        </time>
                      </Meta>
                      {undoError && <UndoError role="alert">{undoError}</UndoError>}
                      {isRepeated && isExpanded && (
                        <RepeatList
                          id={`${repeatsId}-${row.id}`}
                          aria-label="각 기록 시각"
                          $hasPlace={showsRepeatPlace}
                        >
                          {row.repeats.map((repeat) => {
                            const placeText = showsRepeatPlace ? getMovePlaceText(repeat) : null;
                            return (
                              <li key={repeat.id}>
                                <time dateTime={repeat.createdAt}>{formatClockTime(repeat.createdAt)}</time>
                                {placeText && <span>{placeText}</span>}
                              </li>
                            );
                          })}
                        </RepeatList>
                      )}
                    </li>
                  );
                })}
              </List>
            </Day>
          ))}
        </Timeline>
      )}

      {moreArea}
    </Wrap>
  );
}

export default ActivityTimeline;

const Wrap = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
`;

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const Chip = styled.button`
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 12px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not([aria-pressed="true"]) {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &[aria-pressed="true"] {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--on-primary);
  }
`;

// 날짜 묶음을 잇는 왼쪽 세로줄. 첫 날짜 점에서 시작해 마지막 묶음 끝까지 이어진다.
const Timeline = styled.div`
  position: relative;
  display: grid;
  gap: 24px;
  padding-left: 28px;

  &::before {
    content: "";
    position: absolute;
    left: 7px;
    top: 14px;
    bottom: 0;
    width: 2px;
    border-radius: 1px;
    background: var(--border);
  }

  @media (max-width: 760px) {
    padding-left: 22px;

    &::before {
      left: 5px;
    }
  }
`;

const Day = styled.section`
  display: grid;
  gap: 10px;
`;

const DayTitle = styled.h2`
  position: relative;
  color: var(--text-muted);
  font-size: 14px;
  line-height: 28px;
  font-weight: 600;
`;

// 세로줄 위에 날짜마다 찍는 속이 빈 점
const Node = styled.span`
  position: absolute;
  left: -28px;
  top: 7px;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--text-subtle);
  border-radius: 9999px;
  background: var(--bg);

  @media (max-width: 760px) {
    left: -22px;
    width: 12px;
    height: 12px;
    top: 8px;
  }
`;

const List = styled.ol`
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  overflow: hidden;

  li {
    padding: 10px 16px;
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 6px 12px;
  }

  li + li {
    border-top: 1px solid var(--border);
  }

  @media (max-width: 760px) {
    li {
      padding: 10px 12px;
      grid-template-columns: 28px minmax(0, 1fr) auto;
      gap: 6px 10px;
    }
  }
`;

const SmallAvatar = styled(Avatar)`
  width: 28px;
  height: 28px;
  font-size: 12px;

  @media (max-width: 760px) {
    grid-column: 1;
    grid-row: 1;
  }
`;

const Text = styled.p`
  min-width: 0;
  color: var(--text);
  font-size: 15px;
  line-height: 22px;
  overflow-wrap: anywhere;

  .actor {
    font-weight: 600;
  }

  b {
    font-weight: 700;
  }

  .place {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 13px;
    line-height: 18px;
  }

  @media (max-width: 760px) {
    grid-column: 2;
    grid-row: 1;
    font-size: 14px;
    line-height: 20px;
  }
`;

// 좁은 화면에서는 되돌리기 버튼을 문장 아래 줄로 내려 문장이 너무 좁아지지 않게 한다.
const UndoSlot = styled.div`
  display: flex;

  @media (max-width: 760px) {
    grid-column: 2 / -1;
    grid-row: 2;
  }
`;

// 되돌리기 칸이 없는 줄도 시간이 같은 오른쪽 끝에 오도록 마지막 칸에 둔다.
const Meta = styled.span`
  grid-column: 4;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  @media (max-width: 760px) {
    grid-column: 3;
    grid-row: 1;
  }
`;

const UndoneLabel = styled.span`
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
`;

const ToggleButton = styled(SmallButton)`
  display: inline-flex;
  align-items: center;
  gap: 4px;

  svg {
    transition: transform 0.15s ease;
  }

  &[aria-expanded="true"] svg {
    transform: rotate(180deg);
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }
`;

// 묶음을 펼치면 문장 아래에 각 기록의 시각을 최근 순으로 늘어놓는다. 시각마다 위치가 붙으면 한 줄에 하나씩 둔다.
const RepeatList = styled.ol<{ $hasPlace: boolean }>`
  grid-column: 2 / -1;
  list-style: none;
  display: flex;
  flex-direction: ${({ $hasPlace }) => ($hasPlace ? "column" : "row")};
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;

  && li {
    padding: 0;
    display: flex;
    gap: 8px;
    border-top: none;
  }
`;

const UndoError = styled.p`
  grid-column: 2 / -1;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
`;


const MoreArea = styled.div`
  display: grid;
  justify-items: center;
  gap: 8px;
`;
