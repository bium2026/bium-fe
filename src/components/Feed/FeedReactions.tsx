/*
 * 피드 냉장고의 좋아요·저장 버튼이다.
 * 누르면 바로 바꿔 보여 주고 서버 응답으로 맞춘다. 실패하면 누르기 전으로 되돌리고 무엇이 문제인지 알려 준다.
 * 같은 버튼은 요청이 끝날 때까지 다시 보내지 않는다. 좋아요와 저장은 따로 누를 수 있다.
 * 내가 주인이나 멤버인 냉장고는 서버가 좋아요·저장을 받지 않으므로 좋아요 수만 보여 준다.
 */
import { useState } from "react";
import styled from "@emotion/styled";
import { Bookmark, Heart } from "lucide-react";
import { setFeedLike, setFeedSave, type FeedReaction } from "../../api/feed";
import { getFeedErrorMessage } from "./feedFormat";
import { ScreenReaderText } from "./feedStyles";
import { playSound } from "../../sound/soundEffects";

type ReactionKind = "like" | "save";

type FeedReactionsProps = {
  fridgeId: number;
  fridgeName: string;
  reaction: FeedReaction;
  mine: boolean;
  // 좋아요와 저장 요청이 겹칠 수 있어, 바꿀 값 대신 지금 값을 받아 고치는 함수를 넘긴다.
  onChange: (update: (prev: FeedReaction) => FeedReaction) => void;
  // 저장·저장 취소가 서버에 반영된 뒤에 부른다. 저장한 냉장고 목록에서 취소한 카드를 뺄 때 쓴다.
  onSaveSettled?: (saved: boolean) => void;
};

function toggleLike(prev: FeedReaction): FeedReaction {
  return { ...prev, liked: !prev.liked, likeCount: Math.max(0, prev.likeCount + (prev.liked ? -1 : 1)) };
}

function FeedReactions({ fridgeId, fridgeName, reaction, mine, onChange, onSaveSettled }: FeedReactionsProps) {
  const [pending, setPending] = useState<ReactionKind[]>([]);
  const [error, setError] = useState("");

  const handleToggle = async (kind: ReactionKind) => {
    if (pending.includes(kind)) return;
    setPending((prev) => [...prev, kind]);
    setError("");
    // 화면은 누르자마자 바꿔 보여 주므로 소리도 바로 내고, 실패해서 되돌리면 오류 소리를 낸다.
    const turningOn = kind === "like" ? !reaction.liked : !reaction.saved;
    playSound(turningOn ? "toggleOn" : "toggleOff");
    try {
      if (kind === "like") {
        onChange(toggleLike);
        const result = await setFeedLike(fridgeId, !reaction.liked);
        // 기다리는 사이 저장이 바뀌었을 수 있어 좋아요 값만 서버 응답으로 맞춘다.
        onChange((prev) => ({ ...prev, liked: result.liked, likeCount: result.likeCount }));
      } else {
        onChange((prev) => ({ ...prev, saved: !prev.saved }));
        const result = await setFeedSave(fridgeId, !reaction.saved);
        onChange((prev) => ({ ...prev, saved: result.saved }));
        onSaveSettled?.(result.saved);
      }
    } catch (toggleError) {
      playSound("error");
      onChange(kind === "like" ? toggleLike : (prev) => ({ ...prev, saved: !prev.saved }));
      const action = kind === "like" ? "좋아요를" : "저장을";
      setError(getFeedErrorMessage(toggleError, `${action} 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.`));
    } finally {
      setPending((prev) => prev.filter((item) => item !== kind));
    }
  };

  if (mine) {
    return (
      <LikeCount>
        <Heart size={20} aria-hidden="true" />
        <span aria-hidden="true">{reaction.likeCount}</span>
        <ScreenReaderText>좋아요 {reaction.likeCount}개</ScreenReaderText>
      </LikeCount>
    );
  }

  return (
    <Wrapper>
      <Buttons>
        <LikeButton
          type="button"
          aria-pressed={reaction.liked}
          aria-disabled={pending.includes("like")}
          aria-label={`${fridgeName} 좋아요, 지금 ${reaction.likeCount}개`}
          onClick={() => handleToggle("like")}
          $active={reaction.liked}
        >
          <Heart size={20} aria-hidden="true" fill={reaction.liked ? "currentColor" : "none"} />
          {reaction.likeCount}
        </LikeButton>
        <SaveButton
          type="button"
          aria-pressed={reaction.saved}
          aria-disabled={pending.includes("save")}
          aria-label={`${fridgeName} 저장`}
          title={reaction.saved ? "저장됨" : "저장"}
          onClick={() => handleToggle("save")}
          $active={reaction.saved}
        >
          <Bookmark size={20} aria-hidden="true" fill={reaction.saved ? "currentColor" : "none"} />
        </SaveButton>
      </Buttons>
      {error && <ReactionError role="alert">{error}</ReactionError>}
    </Wrapper>
  );
}

export default FeedReactions;

const Wrapper = styled.div`
  display: grid;
  gap: 8px;
`;

const Buttons = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

// 색 블록 위에 놓이는 흰 버튼이다. 좋아요는 수를 함께 보여 주는 알약, 저장은 동그란 아이콘 버튼이다.
const buttonBase = `
  min-height: 42px;
  border: 0;
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.94);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &[aria-disabled="true"] {
    cursor: progress;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

// 누른 좋아요 하트만 강조색으로 칠한다.
const LikeButton = styled.button<{ $active: boolean }>`
  ${buttonBase}
  min-width: 64px;
  padding: 8px 14px 8px 12px;
  gap: 6px;
  font-size: 16px;
  font-weight: 540;

  svg {
    color: ${(props) => (props.$active ? "var(--accent-magenta)" : "var(--text)")};
  }
`;

// 내 냉장고에서는 누를 수 없는 좋아요 수다. 버튼과 같은 자리·크기로 보여 준다.
const LikeCount = styled.p`
  min-height: 42px;
  min-width: 64px;
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  justify-self: start;
  padding: 8px 14px 8px 12px;
  gap: 6px;
  font-size: 16px;
  font-weight: 540;
`;

const SaveButton = styled.button<{ $active: boolean }>`
  ${buttonBase}
  width: 42px;
  background: ${(props) => (props.$active ? "var(--text)" : "var(--surface)")};
  color: ${(props) => (props.$active ? "var(--surface)" : "var(--text)")};
`;

const ReactionError = styled.p`
  border-radius: 8px;
  background: var(--block-pink);
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 480;
  line-height: 1.45;
`;
