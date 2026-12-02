/*
 * 냉장고 공유 화면에서 활동 기록 화면으로 가는 줄이다. 가장 최근 기록 한 줄을 미리 보여 준다.
 * 미리 보기를 받지 못해도 활동 기록 화면으로는 갈 수 있어야 하므로, 실패하면 미리 보기만 비운다.
 */
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { ChevronRight, History } from "lucide-react";
import { Link } from "react-router";
import { getActivities } from "../../api/fridgeShare";
import ActivityText from "./ActivityText";
import type { ActivityRow } from "./activityRows";
import { groupActivities } from "./activityRows";
import { formatActivityTime } from "./shareFormat";

type ActivityLinkProps = {
  fridgeId: number;
  // 멤버를 내보내는 등 기록이 새로 생기면 올려서 미리 보기를 다시 받는다.
  refreshKey: number;
};

function ActivityLink({ fridgeId, refreshKey }: ActivityLinkProps) {
  // 받은 냉장고와 함께 둬서, 다른 냉장고로 바뀐 직후에 이전 냉장고의 기록이 보이지 않게 한다.
  // row가 undefined면 미리 보기를 받지 못한 것이고, null이면 기록이 없는 것이다.
  const [latest, setLatest] = useState<{ fridgeId: number; row: ActivityRow | null | undefined } | null>(null);

  useEffect(() => {
    let ignore = false;
    getActivities(fridgeId).then(
      (page) => {
        if (!ignore) setLatest({ fridgeId, row: groupActivities(page.activities)[0] ?? null });
      },
      () => {
        if (!ignore) setLatest({ fridgeId, row: undefined });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, refreshKey]);

  const current = latest?.fridgeId === fridgeId ? latest : null;
  const row = current?.row;

  return (
    <Row to="/share/activity">
      <IconMark aria-hidden="true">
        <History size={20} />
      </IconMark>
      <Body>
        <Label>활동 기록</Label>
        {/* 받는 동안에도 줄 높이를 잡아 두어, 미리 보기가 들어올 때 카드가 늘어나지 않게 한다. */}
        <PreviewLine>
          {row ? (
            <>
              <Preview>
                <ActivityText {...row} />
              </Preview>
              <Time dateTime={row.createdAt}>{formatActivityTime(row.createdAt)}</Time>
            </>
          ) : (
            <Preview>
              {current === null ? "\u00a0" : row === null ? "아직 기록이 없어요" : "최근 기록을 불러오지 못했어요"}
            </Preview>
          )}
        </PreviewLine>
      </Body>
      <Action>
        전체 보기
        <ChevronRight size={16} aria-hidden="true" />
      </Action>
    </Row>
  );
}

export default ActivityLink;

// 같은 화면의 테두리 알약 버튼(OutlineButton)처럼 hover에 --surface-soft를 깔고, 테두리를 한 단계 짙게 해 눌리는 줄로 보이게 한다.
const Row = styled(Link)`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  color: var(--text);
  padding: 16px 16px 16px 20px;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: color-mix(in srgb, var(--text) 24%, var(--border));
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  @media (max-width: 760px) {
    padding: 14px 14px 14px 16px;
    gap: 12px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

// 레시피 화면 행동 카드의 아이콘 타일(44px, 모서리 12, 작은 파스텔)과 맞춘다.
const IconMark = styled.span`
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--block-mint);
  color: var(--text);
  display: grid;
  place-items: center;
`;

const Body = styled.span`
  min-width: 0;
  display: grid;
  gap: 2px;
`;

const Label = styled.span`
  font-size: 16px;
  line-height: 24px;
  font-weight: 700;
`;

// 미리 보기 문장만 줄이고 시간은 끝까지 보이게 한다.
const PreviewLine = styled.span`
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
`;

// 한 줄만 보여 주고 넘치면 말줄임표로 줄인다.
const Preview = styled.span`
  min-width: 0;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;

  .actor,
  b {
    color: var(--text);
    font-weight: 600;
  }
`;

const Time = styled.time`
  flex: none;
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
`;

const Action = styled.span`
  color: var(--text);
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;

  svg {
    color: var(--text-subtle);
  }
`;
