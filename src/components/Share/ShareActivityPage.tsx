/*
 * 냉장고 공유 화면에서 '활동 기록'을 누르면 오는 화면이다.
 * 헤더에서 고른 냉장고의 활동 기록을 서버에서 불러와 날짜별로 보여 주고, 요리로 뺀 재료를 되돌릴 수 있다.
 */
import { useEffect, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-router";
import { ApiError } from "../../api/client";
import { undoCooking } from "../../api/cooking";
import { getActivities } from "../../api/fridgeShare";
import type { Activity, ActivityPage } from "../../api/fridgeShare";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";
import ActivityTimeline from "./ActivityTimeline";
import { getShareErrorMessage } from "./shareFormat";
import { OutlineButton, ScreenReaderText } from "./shareStyles";

type ActivityData = {
  activities: Activity[];
  // 더 오래된 활동 기록을 받을 cursor. 다 받았으면 null
  cursor: number | null;
};

type ActivityState =
  | { status: "loading" }
  | { status: "error"; code: string; message: string }
  | { status: "success"; data: ActivityData };

// 다시 받은 첫 페이지로 앞쪽 기록을 바꾸고, 더 보기로 받아 둔 기록은 첫 페이지 마지막 기록 다음부터 그대로 둔다.
// 그 기록을 지금 목록에서 찾지 못하면(그사이 기록이 한 페이지보다 많이 쌓임) 사이가 비지 않게 첫 페이지만 남긴다.
function mergeFirstPage(prev: ActivityData, page: ActivityPage): ActivityData {
  const last = page.activities.at(-1);
  const index = last ? prev.activities.findIndex((activity) => activity.id === last.id) : -1;
  if (page.nextCursor === null || index === -1) return { activities: page.activities, cursor: page.nextCursor };
  return { activities: [...page.activities, ...prev.activities.slice(index + 1)], cursor: prev.cursor };
}

function ShareActivityPage() {
  const list = useFridgeStore((state) => state.list);
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const currentFridge = list.status === "success" ? pickFridge(list.fridges, selectedFridgeId) : null;

  return (
    <Wrapper>
      <BackLink to="/share">
        <ChevronLeft size={16} aria-hidden="true" />
        냉장고 공유
      </BackLink>
      <Title>활동 기록</Title>

      {list.status === "error" && (
        <Status role="alert">
          <strong>활동 기록을 불러오지 못했어요.</strong>
          <OutlineButton type="button" onClick={() => loadFridges()}>
            다시 시도
          </OutlineButton>
        </Status>
      )}

      {(list.status === "idle" || list.status === "loading") && <TimelineSkeleton />}

      {list.status === "success" && !currentFridge && (
        <Status>
          <strong>아직 속한 냉장고가 없어요.</strong>
        </Status>
      )}

      {/* 헤더에서 다른 냉장고를 고르면 그 냉장고의 기록을 처음부터 다시 불러온다. */}
      {currentFridge && <ActivityContent key={currentFridge.id} fridgeId={currentFridge.id} />}
    </Wrapper>
  );
}

export default ShareActivityPage;

function ActivityContent({ fridgeId }: { fridgeId: number }) {
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const [state, setState] = useState<ActivityState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    getActivities(fridgeId).then(
      (page) => {
        if (!ignore) setState({ status: "success", data: { activities: page.activities, cursor: page.nextCursor } });
      },
      (error: unknown) => {
        if (ignore) return;
        setState({
          status: "error",
          code: error instanceof ApiError ? error.code : "UNKNOWN_ERROR",
          message: getShareErrorMessage(error, "잠시 후 다시 시도해 주세요."),
        });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, loadAttempt]);

  const updateData = (update: (prev: ActivityData) => ActivityData) => {
    setState((prev) => (prev.status === "success" ? { status: "success", data: update(prev.data) } : prev));
  };

  // 되돌리기를 이어서 하면 활동 기록 요청이 겹친다.
  // 먼저 보낸 요청이 늦게 와서 새 기록을 덮지 않게 마지막 요청의 응답만 반영하고, 못 받으면 지금 기록을 그대로 둔다.
  const refreshRequestRef = useRef(0);
  const refreshActivities = () => {
    const requestId = ++refreshRequestRef.current;
    getActivities(fridgeId).then(
      (page) => {
        if (requestId === refreshRequestRef.current) updateData((prev) => mergeFirstPage(prev, page));
      },
      () => undefined,
    );
  };

  // 실패하면 활동 기록이 오류를 보여 주도록 그대로 던진다.
  const handleLoadMore = async () => {
    if (state.status !== "success" || state.data.cursor === null) return;
    const cursor = state.data.cursor;
    const page = await getActivities(fridgeId, cursor);
    updateData((prev) => {
      // 기다리는 사이 기록을 다시 받아 이어 붙일 자리가 바뀌었으면 받은 페이지를 버린다. 버튼은 바뀐 자리부터 다시 받는다.
      if (prev.cursor !== cursor) return prev;
      return { activities: [...prev.activities, ...page.activities], cursor: page.nextCursor };
    });
  };

  // 실패하면 활동 기록이 오류를 보여 주도록 그대로 던진다.
  const handleUndoCooking = async (cookingLogId: number) => {
    try {
      await undoCooking(cookingLogId);
    } catch (error) {
      // 다른 멤버가 먼저 되돌렸으면 되돌리려던 결과와 같으므로 그대로 넘어간다.
      if (!(error instanceof ApiError && error.code === "ALREADY_UNDONE")) throw error;
    }
    updateData((prev) => ({
      ...prev,
      activities: prev.activities.map((activity) =>
        activity.cookingLogId === cookingLogId ? { ...activity, undone: true } : activity,
      ),
    }));
    // 되돌리면 서버가 재료마다 되돌림 기록을 남기므로 다시 받는다.
    refreshActivities();
  };

  if (state.status === "loading") return <TimelineSkeleton />;

  if (state.status === "error") {
    return (
      <Status role="alert">
        <strong>활동 기록을 불러오지 못했어요.</strong>
        <p>{state.message}</p>
        {state.code === "FRIDGE_NOT_FOUND" ? (
          // 화면을 연 뒤 주인이 나를 내보냈으면 같은 냉장고로는 계속 실패해서, 냉장고 목록을 다시 받아 내가 속한 냉장고로 옮긴다.
          <OutlineButton type="button" onClick={() => loadFridges()}>
            냉장고 목록 다시 불러오기
          </OutlineButton>
        ) : (
          <OutlineButton
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              setLoadAttempt((prev) => prev + 1);
            }}
          >
            다시 시도
          </OutlineButton>
        )}
      </Status>
    );
  }

  return (
    <ActivityTimeline
      activities={state.data.activities}
      hasMore={state.data.cursor !== null}
      onLoadMore={handleLoadMore}
      onUndoCooking={handleUndoCooking}
    />
  );
}

function TimelineSkeleton() {
  return (
    <SkeletonWrap aria-busy="true">
      <Skeleton aria-hidden="true" $height={32} $width="60%" />
      <Skeleton aria-hidden="true" $height={220} />
      <Skeleton aria-hidden="true" $height={160} />
      <ScreenReaderText role="status">활동 기록을 불러오는 중이에요.</ScreenReaderText>
    </SkeletonWrap>
  );
}

const pulse = keyframes`
  from { opacity: 1; }
  to { opacity: 0.5; }
`;

const Wrapper = styled.section`
  width: min(880px, 100%);
  word-break: keep-all;
  overflow-wrap: break-word;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
`;

const BackLink = styled(Link)`
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const Title = styled.h1`
  margin-bottom: 4px;
  font-size: 28px;
  line-height: 36px;
  font-weight: 700;
  letter-spacing: -0.6px;
`;

const Status = styled.div`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 48px 24px 40px;
  display: grid;
  justify-items: center;
  gap: 12px;
  text-align: center;

  strong {
    font-size: 18px;
    line-height: 26px;
    font-weight: 700;
  }

  p {
    max-width: 480px;
    color: var(--text-muted);
    font-size: 15px;
    line-height: 22px;
  }
`;

const SkeletonWrap = styled.div`
  display: grid;
  gap: 16px;
`;

const Skeleton = styled.div<{ $height: number; $width?: string }>`
  width: ${(props) => props.$width ?? "100%"};
  height: ${(props) => props.$height}px;
  border: 1px solid var(--border);
  border-radius: ${(props) => (props.$height <= 32 ? "9999px" : "12px")};
  background: var(--surface);
  animation: ${pulse} 1s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
