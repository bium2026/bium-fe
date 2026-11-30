/*
 * 피드에서 고른 공개 냉장고를 구경하는 화면이다.
 * 재료는 내 냉장고 화면처럼 냉장고 모양(FeedFridgeBoard)으로 구역마다 넘겨 보며, 읽기만 한다.
 * 주인이 공개를 멈췄으면 멤버가 아닌 사람에게는 찾을 수 없다고 알려 준다.
 * 멤버는 공개하지 않은 냉장고도 미리 볼 수 있고, 이때는 좋아요·저장을 누르거나 코멘트를 새로 남길 수 없다.
 * 재료 아래에 다른 사람들이 남긴 코멘트와 음식 추천을 보여 준다.
 */
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { ArrowLeft, Clock3, EyeOff } from "lucide-react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../api/client";
import { getFeedFridge, type FeedFridge, type FeedReaction } from "../../api/feed";
import type { FridgeContentsResponse } from "../../api/fridge";
import FeedComments from "./FeedComments";
import FeedFridgeBoard from "./FeedFridgeBoard";
import FeedReactions from "./FeedReactions";
import { getAvatarText, getFeedErrorMessage } from "./feedFormat";
import { Avatar, Expiring, MineBadge, OutlineButton, PageTitle, ScreenReaderText, Skeleton, StatusBox, Wrapper } from "./feedStyles";

type DetailState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error"; message: string }
  | { status: "success"; fridge: FeedFridge; contents: FridgeContentsResponse };

function parseFridgeId(value: string | undefined) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function FeedFridgePage() {
  const fridgeId = parseFridgeId(useParams().fridgeId);
  const [result, setResult] = useState<{ fridgeId: number; state: DetailState } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (fridgeId === null) return;
    let ignore = false;
    getFeedFridge(fridgeId).then(
      ({ fridge, contents }) => {
        if (!ignore) setResult({ fridgeId, state: { status: "success", fridge, contents } });
      },
      (error: unknown) => {
        if (ignore) return;
        const state: DetailState =
          error instanceof ApiError && error.code === "FRIDGE_NOT_FOUND"
            ? { status: "notFound" }
            : {
                status: "error",
                message: getFeedErrorMessage(error, "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요."),
              };
        setResult({ fridgeId, state });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, attempt]);

  // 주소의 냉장고가 바뀌면 이전 냉장고의 결과를 보여 주지 않고 다시 불러오는 중으로 둔다.
  const state: DetailState =
    fridgeId === null ? { status: "notFound" } : result?.fridgeId === fridgeId ? result.state : { status: "loading" };

  const handleRetry = () => {
    setResult(null);
    setAttempt((prev) => prev + 1);
  };

  // 좋아요를 기다리는 사이 주소가 다른 냉장고로 바뀌면, 늦게 온 결과가 바뀐 냉장고의 좋아요·저장을 고치지 않게 한다.
  const handleReactionChange = (targetFridgeId: number, update: (prev: FeedReaction) => FeedReaction) => {
    setResult((prev) =>
      prev?.fridgeId === targetFridgeId && prev.state.status === "success"
        ? { ...prev, state: { ...prev.state, fridge: { ...prev.state.fridge, ...update(prev.state.fridge) } } }
        : prev,
    );
  };

  const handleCommentCountChange = (targetFridgeId: number, delta: number) => {
    setResult((prev) =>
      prev?.fridgeId === targetFridgeId && prev.state.status === "success"
        ? {
            ...prev,
            state: {
              ...prev.state,
              fridge: { ...prev.state.fridge, commentCount: Math.max(0, prev.state.fridge.commentCount + delta) },
            },
          }
        : prev,
    );
  };

  const backLink = (
    <BackLink to="/feed">
      <ArrowLeft size={18} aria-hidden="true" />
      냉장고 피드
    </BackLink>
  );

  if (state.status === "loading") {
    return (
      <DetailWrapper aria-busy="true">
        {backLink}
        <ScreenReaderText role="status">냉장고를 불러오는 중이에요.</ScreenReaderText>
        <Skeleton aria-hidden="true" $height={160} />
        <Skeleton aria-hidden="true" $height={320} />
      </DetailWrapper>
    );
  }

  if (state.status === "notFound") {
    return (
      <DetailWrapper>
        {backLink}
        <StatusBox role="alert">
          <strong>냉장고를 찾을 수 없어요.</strong>
          <p>주인이 피드 공개를 멈췄거나 없는 냉장고예요. 피드에서 다른 냉장고를 골라 주세요.</p>
        </StatusBox>
      </DetailWrapper>
    );
  }

  if (state.status === "error") {
    return (
      <DetailWrapper>
        {backLink}
        <StatusBox role="alert">
          <strong>냉장고를 불러오지 못했어요.</strong>
          <p>{state.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            다시 시도
          </OutlineButton>
        </StatusBox>
      </DetailWrapper>
    );
  }

  const { fridge, contents } = state;

  return (
    <DetailWrapper>
      {backLink}
      <Head>
        <HeadText>
          <Owner>
            <Avatar aria-hidden="true">{getAvatarText(fridge.ownerNickname, fridge.name)}</Avatar>
            <p>
              <strong>{fridge.ownerNickname ? `${fridge.ownerNickname} 님` : "주인 없음"}</strong>
              <span>
                멤버 {fridge.memberCount}명 · 재료 {fridge.itemCount}개
              </span>
            </p>
            {fridge.mine && <MineBadge>내 냉장고</MineBadge>}
          </Owner>
          <PageTitle>{fridge.name}</PageTitle>
          {fridge.expiringCount > 0 && (
            <Expiring>
              <Clock3 size={16} aria-hidden="true" />
              3일 안에 먹어야 할 재료
              <strong>{fridge.expiringCount}개</strong>
            </Expiring>
          )}
        </HeadText>
        {fridge.isPublic ? (
          <FeedReactions
            fridgeId={fridge.fridgeId}
            fridgeName={fridge.name}
            reaction={fridge}
            mine={fridge.mine}
            onChange={(update) => handleReactionChange(fridge.fridgeId, update)}
            variant="detail"
          />
        ) : (
          <PrivateNote>
            <EyeOff size={16} aria-hidden="true" />
            공개하지 않은 냉장고예요. 지금은 멤버만 볼 수 있어요.
          </PrivateNote>
        )}
      </Head>

      {/* 냉장고가 바뀌면 처음 보여 줄 구역을 다시 고르게 새로 그린다. 옆의 코멘트와 key가 겹치지 않게 앞에 이름을 붙인다. */}
      <FeedFridgeBoard key={`board-${fridge.fridgeId}`} contents={contents} />

      {/* 냉장고가 바뀌면 이전 냉장고의 코멘트와 쓰던 글을 남기지 않게 새로 그린다. */}
      <FeedComments
        key={fridge.fridgeId}
        fridgeId={fridge.fridgeId}
        count={fridge.commentCount}
        canWrite={fridge.isPublic}
        onCountChange={(delta) => handleCommentCountChange(fridge.fridgeId, delta)}
      />
    </DetailWrapper>
  );
}

export default FeedFridgePage;

// 구경하기 화면은 피드보다 좁게 둔다.
const DetailWrapper = styled(Wrapper)`
  width: min(1080px, 100%);
`;

const BackLink = styled(Link)`
  width: fit-content;
  min-height: 36px;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

// 넓은 화면에서는 좋아요·저장 버튼을 제목 줄 오른쪽 끝에 두고, 좁으면 아래로 내린다.
const Head = styled.header`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
`;

const HeadText = styled.div`
  min-width: 0;
  display: grid;
  gap: 12px;
`;

const Owner = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;

  p {
    display: grid;
    gap: 2px;
  }

  p strong {
    font-size: 15px;
    font-weight: 600;
  }

  p span {
    font-size: 13px;
    color: var(--text-subtle);
  }
`;

const PrivateNote = styled.p`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-muted);
`;
