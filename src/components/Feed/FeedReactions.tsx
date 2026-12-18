/*
 * 피드 냉장고의 좋아요·저장 버튼이다.
 * 누르면 바로 바꿔 보여 주고 서버 응답으로 맞춘다. 실패하면 누르기 전으로 되돌리고 무엇이 문제인지 알려 준다.
 * 같은 버튼은 요청이 끝날 때까지 다시 보내지 않는다. 좋아요와 저장은 따로 누를 수 있다.
 * 평소에는 테두리 아이콘이고, 누른 상태면 채운다(좋아요는 위험 색 하트, 저장은 글자 색 북마크).
 * 내가 주인이나 멤버인 냉장고는 서버가 좋아요·저장을 받지 않으므로 좋아요 수만 보여 준다.
 */
import { useState } from "react";
import { keyframes } from "@emotion/react";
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
  // card: 피드 카드 아래의 작은 아이콘 버튼, detail: 구경하기 화면 머리의 글자가 있는 테두리 알약
  variant?: "card" | "detail";
};

function toggleLike(prev: FeedReaction): FeedReaction {
  return { ...prev, liked: !prev.liked, likeCount: Math.max(0, prev.likeCount + (prev.liked ? -1 : 1)) };
}

function FeedReactions({
  fridgeId,
  fridgeName,
  reaction,
  mine,
  onChange,
  onSaveSettled,
  variant = "card",
}: FeedReactionsProps) {
  const [pending, setPending] = useState<ReactionKind[]>([]);
  const [error, setError] = useState("");
  // 누를 때마다 숫자를 올려 아이콘을 새로 그리면 눌림 애니메이션이 다시 돈다. 처음 그릴 때(0)는 돌리지 않는다.
  const [pops, setPops] = useState<Record<ReactionKind, number>>({ like: 0, save: 0 });

  const handleToggle = async (kind: ReactionKind) => {
    if (pending.includes(kind)) return;
    setPending((prev) => [...prev, kind]);
    setPops((prev) => ({ ...prev, [kind]: prev[kind] + 1 }));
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

  const isDetail = variant === "detail";

  if (mine) {
    return (
      <LikeCount $detail={isDetail}>
        <Heart size={18} aria-hidden="true" />
        <span aria-hidden="true">{isDetail ? `좋아요 ${reaction.likeCount}` : reaction.likeCount}</span>
        <ScreenReaderText>좋아요 {reaction.likeCount}개</ScreenReaderText>
      </LikeCount>
    );
  }

  return (
    <Wrapper>
      <Buttons $detail={isDetail}>
        <ReactionButton
          type="button"
          aria-pressed={reaction.liked}
          aria-disabled={pending.includes("like")}
          aria-label={`${fridgeName} 좋아요, 지금 ${reaction.likeCount}개`}
          onClick={() => handleToggle("like")}
          $detail={isDetail}
          $liked={reaction.liked}
        >
          <PopIcon key={pops.like} $pop={pops.like > 0} aria-hidden="true">
            <Heart size={18} fill={reaction.liked ? "currentColor" : "none"} />
          </PopIcon>
          <span>{isDetail ? `좋아요 ${reaction.likeCount}` : reaction.likeCount}</span>
        </ReactionButton>
        <ReactionButton
          type="button"
          aria-pressed={reaction.saved}
          aria-disabled={pending.includes("save")}
          aria-label={`${fridgeName} 저장`}
          title={reaction.saved ? "저장됨" : "저장"}
          onClick={() => handleToggle("save")}
          $detail={isDetail}
          $saved={reaction.saved}
          $iconOnly={!isDetail}
        >
          <PopIcon key={pops.save} $pop={pops.save > 0} aria-hidden="true">
            <Bookmark size={18} fill={reaction.saved ? "currentColor" : "none"} />
          </PopIcon>
          {isDetail && <span>{reaction.saved ? "저장됨" : "저장"}</span>}
        </ReactionButton>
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

const Buttons = styled.div<{ $detail: boolean }>`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${(props) => (props.$detail ? "8px" : "4px")};
`;

// 카드에서는 테두리 없는 아이콘 버튼, 구경하기 화면에서는 테두리 알약이다. 누른 좋아요 하트만 위험 색으로 칠한다.
const ReactionButton = styled.button<{ $detail: boolean; $liked?: boolean; $saved?: boolean; $iconOnly?: boolean }>`
  min-width: ${(props) => (props.$iconOnly ? "36px" : "auto")};
  min-height: ${(props) => (props.$detail ? "44px" : "36px")};
  border: ${(props) => (props.$detail ? "1px solid var(--border)" : "0")};
  border-radius: 9999px;
  background: transparent;
  color: ${(props) =>
    props.$liked ? "var(--danger)" : props.$saved || props.$detail ? "var(--text)" : "var(--text-muted)"};
  padding: ${(props) => (props.$iconOnly ? "0" : props.$detail ? "0 18px" : "0 10px")};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${(props) => (props.$detail ? "8px" : "6px")};
  font-size: ${(props) => (props.$detail ? "15px" : "14px")};
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  // 아이콘 뒤의 숫자·글자만 고른다. 앞의 아이콘 칸은 버튼 색을 그대로 받는다.
  & > span + span {
    color: ${(props) => (props.$detail ? "var(--text)" : "var(--text-muted)")};
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &[aria-disabled="true"] {
    cursor: progress;
  }
`;

const press = keyframes`
  from { transform: scale(0.9); }
  to { transform: scale(1); }
`;

// 아이콘만 살짝 눌렸다 돌아온다. 움직임 줄이기를 켠 사람에게는 돌리지 않는다.
const PopIcon = styled.span<{ $pop: boolean }>`
  display: inline-flex;
  animation: ${(props) => (props.$pop ? press : "none")} 0.18s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// 내 냉장고에서는 누를 수 없는 좋아요 수다. 버튼과 같은 자리·크기로 두되 테두리를 빼서 버튼처럼 보이지 않게 한다.
const LikeCount = styled.p<{ $detail: boolean }>`
  min-height: ${(props) => (props.$detail ? "44px" : "36px")};
  color: ${(props) => (props.$detail ? "var(--text)" : "var(--text-muted)")};
  padding: ${(props) => (props.$detail ? "0 18px" : "0 10px")};
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: ${(props) => (props.$detail ? "8px" : "6px")};
  font-size: ${(props) => (props.$detail ? "15px" : "14px")};
  font-weight: 600;
  white-space: nowrap;
`;

const ReactionError = styled.p`
  border-radius: 12px;
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  color: var(--text);
  padding: 8px 12px;
  font-size: 13px;
  line-height: 1.45;
`;
