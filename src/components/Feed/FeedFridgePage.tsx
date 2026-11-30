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
import { getAvatarText, getCardTone, getFeedErrorMessage } from "./feedFormat";
import { Avatar, MineBadge, OutlineButton, ScreenReaderText, Skeleton, StatusBox, Wrapper } from "./feedStyles";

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
      <Wrapper aria-busy="true">
        {backLink}
        <ScreenReaderText role="status">냉장고를 불러오는 중이에요.</ScreenReaderText>
        <Skeleton aria-hidden="true" $height={160} />
        <Skeleton aria-hidden="true" $height={320} />
      </Wrapper>
    );
  }

  if (state.status === "notFound") {
    return (
      <Wrapper>
        {backLink}
        <StatusBox role="alert">
          <strong>냉장고를 찾을 수 없어요.</strong>
          <p>주인이 피드 공개를 멈췄거나 없는 냉장고예요. 피드에서 다른 냉장고를 골라 주세요.</p>
        </StatusBox>
      </Wrapper>
    );
  }

  if (state.status === "error") {
    return (
      <Wrapper>
        {backLink}
        <StatusBox role="alert">
          <strong>냉장고를 불러오지 못했어요.</strong>
          <p>{state.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            다시 시도
          </OutlineButton>
        </StatusBox>
      </Wrapper>
    );
  }

  const { fridge, contents } = state;

  return (
    <Wrapper>
      {backLink}
      {/* 피드에서 누른 카드와 같은 색으로 칠해 어느 냉장고를 보고 있는지 이어지게 한다. */}
      <DetailHero $tone={getCardTone(fridge.fridgeId)}>
        <Owner>
          <Avatar aria-hidden="true">{getAvatarText(fridge.ownerNickname, fridge.name)}</Avatar>
          <p>
            <strong>{fridge.ownerNickname ? `${fridge.ownerNickname} 님` : "주인 없음"}</strong>
            멤버 {fridge.memberCount}명 · 재료 {fridge.itemCount}개
          </p>
          {fridge.mine && <MineBadge>내 냉장고</MineBadge>}
        </Owner>
        <h1>{fridge.name}</h1>
        {fridge.expiringCount > 0 && (
          <Expiring>
            <Clock3 size={16} aria-hidden="true" />
            3일 안에 먹어야 할 재료 {fridge.expiringCount}개
          </Expiring>
        )}
        {fridge.isPublic ? (
          <FeedReactions
            fridgeId={fridge.fridgeId}
            fridgeName={fridge.name}
            reaction={fridge}
            mine={fridge.mine}
            onChange={(update) => handleReactionChange(fridge.fridgeId, update)}
          />
        ) : (
          <PrivateNote>
            <EyeOff size={16} aria-hidden="true" />
            공개하지 않은 냉장고예요. 지금은 멤버만 볼 수 있어요.
          </PrivateNote>
        )}
      </DetailHero>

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
    </Wrapper>
  );
}

export default FeedFridgePage;

const BackLink = styled(Link)`
  width: fit-content;
  min-height: 42px;
  border: 1px solid var(--border);
  border-radius: 50px;
  background: var(--surface);
  color: var(--text);
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const DetailHero = styled.header<{ $tone: string }>`
  border-radius: 24px;
  background: ${(props) => props.$tone};
  padding: 28px;
  display: grid;
  justify-items: start;
  gap: 14px;

  h1 {
    font-size: clamp(28px, 4.4vw, 44px);
    line-height: 1.12;
    font-weight: 540;
    letter-spacing: -0.6px;
    overflow-wrap: anywhere;
  }

  @media (max-width: 760px) {
    border-radius: 0;
    margin-inline: -12px;
    padding: 22px 20px;
  }
`;

const Owner = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;

  p {
    display: grid;
    font-size: 13px;
    font-weight: 330;
  }

  strong {
    font-size: 15px;
    font-weight: 540;
  }
`;

const Expiring = styled.p`
  border-radius: 999px;
  background: var(--text);
  color: var(--surface);
  padding: 6px 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 480;
`;

const PrivateNote = styled.p`
  border-radius: 8px;
  background: var(--surface);
  padding: 6px 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 480;
`;

