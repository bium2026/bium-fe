/*
 * 냉장고 피드 화면이다. 주인이 공개한 냉장고를 최근에 만든 순서로 10개씩 보여 주고, 저장한 냉장고만 골라 볼 수 있다.
 * 오른쪽 내 냉장고 패널에서 지금 보고 있는 냉장고를 피드에 공개하거나 숨기고, 피드에 어떻게 보이는지 늘 미리 본다.
 * 그래서 전체 목록에서는 그 냉장고를 빼서 두 번 보이지 않게 한다.
 */
import { useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import KitchenMiniature from "../Common/KitchenMiniature";
import { Bookmark, ChevronDown, Refrigerator } from "lucide-react";
import { useSearchParams } from "react-router";
import { getFeed, type FeedFridge, type FeedReaction } from "../../api/feed";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";
import EmptyState from "../Common/EmptyState";
import useDelayedFlag, { SKELETON_DELAY_MS } from "../Common/useDelayedFlag";
import FeedCard from "./FeedCard";
import { getFeedErrorMessage } from "./feedFormat";
import MyFridgeCard from "./MyFridgeCard";
import { OutlineButton, PageTitle, ScreenReaderText, Skeleton, Wrapper } from "./feedStyles";
import { CHRISTMAS_STICKY_TOP } from "../Christmas/christmasSnowCap";

type FeedTab = "all" | "saved";

const tabs: { id: FeedTab; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "saved", label: "저장한 냉장고" },
];

function FeedPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: FeedTab = searchParams.get("tab") === "saved" ? "saved" : "all";
  // 공개 여부를 바꾸면 목록을 처음부터 다시 불러온다.
  const [reloadKey, setReloadKey] = useState(0);
  const list = useFridgeStore((state) => state.list);
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const myFridgeId = list.status === "success" ? (pickFridge(list.fridges, selectedFridgeId)?.id ?? null) : null;

  const changeTab = (next: FeedTab) => {
    // 탭을 바꿀 때마다 방문 기록이 쌓이면 뒤로 가기로 피드를 벗어나기 어려워서 주소를 바꿔치기한다.
    setSearchParams(next === "saved" ? { tab: "saved" } : {}, { replace: true });
  };

  return (
    <Wrapper>
      <PageTitle>
        <KitchenMiniature name="feed" />
        냉장고 피드
      </PageTitle>

      <Layout>
        <FeedArea>
          <Tabs role="group" aria-label="피드 보기">
            {tabs.map((item) => (
              <TabButton
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                $active={tab === item.id}
                onClick={() => changeTab(item.id)}
              >
                {item.label}
              </TabButton>
            ))}
          </Tabs>

          {/* 탭이나 공개 여부가 바뀌면 목록을 처음 상태로 다시 그린다. */}
          <FeedList
            key={`${tab}-${reloadKey}`}
            saved={tab === "saved"}
            hiddenFridgeId={tab === "all" ? myFridgeId : null}
            onShowAll={() => changeTab("all")}
          />
        </FeedArea>

        {/* 넓은 화면에서는 오른쪽에 붙어 따라오고, 좁은 화면에서는 피드 아래로 내려간다. */}
        <MineArea>
          <MyFridgeCard onChange={() => setReloadKey((prev) => prev + 1)} />
        </MineArea>
      </Layout>
    </Wrapper>
  );
}

export default FeedPage;

type FeedState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; fridges: FeedFridge[]; nextCursor: number | null };

type MoreState = { status: "idle" | "loading" } | { status: "error"; message: string };

type FeedListProps = {
  saved: boolean;
  // 내 냉장고 카드에서 이미 보여 주는 냉장고. 저장한 냉장고 탭에서는 직접 저장한 것이라 빼지 않는다.
  hiddenFridgeId: number | null;
  onShowAll: () => void;
};

function FeedList({ saved, hiddenFridgeId, onShowAll }: FeedListProps) {
  const [feed, setFeed] = useState<FeedState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState<MoreState>({ status: "idle" });
  // 다음 페이지를 기다리는 사이 탭을 바꿔 목록이 사라지면 늦게 온 결과를 버린다.
  const mountedRef = useRef(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const showSkeleton = useDelayedFlag(feed.status === "loading", SKELETON_DELAY_MS);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    getFeed({ cursor: null, saved }).then(
      (page) => {
        if (!ignore) setFeed({ status: "success", fridges: page.fridges, nextCursor: page.nextCursor });
      },
      (error: unknown) => {
        if (!ignore) {
          setFeed({
            status: "error",
            message: getFeedErrorMessage(error, "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요."),
          });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [saved, attempt]);

  const handleRetry = () => {
    setFeed({ status: "loading" });
    setMore({ status: "idle" });
    setAttempt((prev) => prev + 1);
  };

  const handleLoadMore = async () => {
    if (feed.status !== "success" || feed.nextCursor === null || more.status === "loading") return;
    setMore({ status: "loading" });
    try {
      const page = await getFeed({ cursor: feed.nextCursor, saved });
      if (!mountedRef.current) return;
      setFeed((prev) => {
        if (prev.status !== "success") return prev;
        // 그사이 새로 공개된 냉장고 때문에 같은 냉장고가 두 번 오지 않게 이미 있는 냉장고는 뺀다.
        const shown = new Set(prev.fridges.map((fridge) => fridge.fridgeId));
        return {
          status: "success",
          fridges: [...prev.fridges, ...page.fridges.filter((fridge) => !shown.has(fridge.fridgeId))],
          nextCursor: page.nextCursor,
        };
      });
      setMore({ status: "idle" });
    } catch (error) {
      if (!mountedRef.current) return;
      setMore({
        status: "error",
        message: getFeedErrorMessage(error, "냉장고를 더 불러오지 못했어요. 다시 시도해 주세요."),
      });
    }
  };

  const handleReactionChange = (fridgeId: number, update: (prev: FeedReaction) => FeedReaction) => {
    setFeed((prev) =>
      prev.status === "success"
        ? {
            ...prev,
            fridges: prev.fridges.map((fridge) => (fridge.fridgeId === fridgeId ? { ...fridge, ...update(fridge) } : fridge)),
          }
        : prev,
    );
  };

  if (feed.status === "loading") {
    return (
      <CardGrid aria-busy="true">
        <ScreenReaderText role="status">냉장고 피드를 불러오는 중이에요.</ScreenReaderText>
        <Skeleton aria-hidden="true" $height={192} $hidden={!showSkeleton} />
        <Skeleton aria-hidden="true" $height={192} $hidden={!showSkeleton} />
      </CardGrid>
    );
  }

  if (feed.status === "error") {
    return (
      <EmptyState
        kind="error"
        title="냉장고 피드를 불러오지 못했어요."
        description={feed.message}
        action={{ label: "다시 시도", onClick: handleRetry }}
      />
    );
  }

  const shownFridges = feed.fridges.filter((fridge) => fridge.fridgeId !== hiddenFridgeId);

  // 저장한 냉장고 탭에서 저장을 취소하면 서버의 저장 목록과 맞게 그 카드를 뺀다.
  // 누른 버튼이 카드와 함께 사라지므로 초점은 목록으로 옮기고, 무엇이 바뀌었는지 읽어 준다.
  const handleSaveSettled = (fridgeId: number, isSaved: boolean) => {
    if (!saved || isSaved) return;
    setFeed((prev) =>
      prev.status === "success" ? { ...prev, fridges: prev.fridges.filter((fridge) => fridge.fridgeId !== fridgeId) } : prev,
    );
    setAnnouncement("저장한 냉장고에서 뺐어요.");
    regionRef.current?.focus();
  };

  const isEmpty = shownFridges.length === 0 && feed.nextCursor === null;

  return (
    <ListRegion ref={regionRef} tabIndex={-1} aria-label={saved ? "저장한 냉장고 목록" : "냉장고 목록"}>
      <ScreenReaderText role="status">{announcement}</ScreenReaderText>
      {isEmpty && saved && (
        <EmptyState
          kind="filtered"
          icon={Bookmark}
          title="저장한 냉장고가 없어요."
          action={{ label: "전체 피드 보기", onClick: onShowAll }}
        />
      )}
      {isEmpty && !saved && (
        <EmptyState kind="first" icon={Refrigerator} title="아직 다른 사람이 공개한 냉장고가 없어요." />
      )}
      {!isEmpty && (
        <CardGrid>
          {shownFridges.map((fridge) => (
            <FeedCard
              key={fridge.fridgeId}
              fridge={fridge}
              onReactionChange={handleReactionChange}
              onSaveSettled={handleSaveSettled}
            />
          ))}
        </CardGrid>
      )}
      {more.status === "error" && <MoreError role="alert">{more.message}</MoreError>}
      {feed.nextCursor !== null && (
        <MoreRow>
          <OutlineButton type="button" aria-disabled={more.status === "loading"} onClick={handleLoadMore}>
            {more.status === "loading" ? "불러오는 중" : more.status === "error" ? "다시 시도" : "더 보기"}
            {more.status === "idle" && <ChevronDown size={16} aria-hidden="true" />}
          </OutlineButton>
        </MoreRow>
      )}
    </ListRegion>
  );
}

// 카드가 빠져 누른 버튼이 사라질 때 초점을 받는 목록 영역이다. 코드로만 초점을 옮겨 테두리는 그리지 않는다.
const ListRegion = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;

  &:focus {
    outline: none;
  }
`;

// 헤더가 두 줄이 되는 폭(1210px 이하)부터는 붙어 따라오는 패널이 헤더 밑으로 들어가지 않게 피드 아래로 내린다.
// 넓은 화면에서 내 냉장고는 좁은 옆 칸으로 두고, 남는 폭은 피드 카드가 모두 쓴다.
const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  grid-template-areas: "feed mine";
  align-items: start;
  gap: 32px;

  @media (max-width: 1210px) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "feed"
      "mine";
    gap: 24px;
  }
`;

const MineArea = styled.aside`
  grid-area: mine;
  position: sticky;
  top: 80px;

  /* 크리스마스에는 헤더 아래 전구 줄에 가리지 않게 더 내려 붙인다 */
  html[data-christmas] & {
    top: ${CHRISTMAS_STICKY_TOP};
  }

  @media (max-width: 1210px) {
    position: static;
  }
`;

const FeedArea = styled.div`
  grid-area: feed;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
`;

const Tabs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

// 고른 탭만 주요 색으로 채운 알약이다.
const TabButton = styled.button<{ $active: boolean }>`
  min-height: 36px;
  border: 1px solid ${(props) => (props.$active ? "var(--primary)" : "var(--border)")};
  border-radius: 9999px;
  background: ${(props) => (props.$active ? "var(--primary)" : "transparent")};
  color: ${(props) => (props.$active ? "var(--on-primary)" : "var(--text)")};
  padding: 0 16px;
  font-size: 14px;
  font-weight: ${(props) => (props.$active ? 700 : 500)};
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

// 카드가 320px보다 좁아지면 한 줄에 하나씩 놓는다.
// 옆에 내 냉장고 칸이 있는 넓은 화면에서는 카드가 적어도 빈 칸을 남기지 않고 피드 폭을 채운다(auto-fit).
// 내 냉장고가 아래로 내려가는 폭에서는 피드가 화면 폭을 다 써서, 카드 하나가 너무 길게 늘어나지 않게 칸을 남긴다(auto-fill).
const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  align-items: start;
  gap: 16px;

  @media (max-width: 1210px) {
    grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  }
`;

const MoreRow = styled.div`
  padding-top: 8px;
  display: flex;
  justify-content: center;
`;

const MoreError = styled.p`
  justify-self: center;
  border-radius: 12px;
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  padding: 10px 14px;
  font-size: 14px;
`;
