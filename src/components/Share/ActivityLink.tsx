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
  const [latest, setLatest] = useState<{ fridgeId: number; row: ActivityRow | null } | null>(null);

  useEffect(() => {
    let ignore = false;
    getActivities(fridgeId).then(
      (page) => {
        if (!ignore) setLatest({ fridgeId, row: groupActivities(page.activities)[0] ?? null });
      },
      () => undefined,
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, refreshKey]);

  const row = latest?.fridgeId === fridgeId ? latest.row : null;

  return (
    <Row to="/share/activity">
      <IconMark aria-hidden="true">
        <History size={18} />
      </IconMark>
      <Body>
        <Label>활동 기록</Label>
        {row && (
          <Preview>
            <ActivityText {...row} />
          </Preview>
        )}
      </Body>
      {row && <Time dateTime={row.createdAt}>{formatActivityTime(row.createdAt)}</Time>}
      <ChevronRight size={18} aria-hidden="true" />
    </Row>
  );
}

export default ActivityLink;

const Row = styled(Link)`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  color: var(--text-subtle);
  padding: 14px 16px 14px 14px;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  text-decoration: none;

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const IconMark = styled.span`
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  background: var(--surface-soft);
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
  color: var(--text);
  font-size: 16px;
  line-height: 24px;
  font-weight: 700;
`;

// 한 줄만 보여 주고 넘치면 말줄임표로 줄인다.
const Preview = styled.span`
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
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
`;
