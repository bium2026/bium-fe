/*
 * 피드에 보이는 공개 냉장고 카드다.
 * 흰 패널에 주인과 냉장고 이름, 구역별 재료 줄을 놓고,
 * 3일 안에 먹어야 할 재료 수와 좋아요·저장 버튼, 코멘트 수, 구경하기를 둔다.
 */
import { useId } from "react";
import styled from "@emotion/styled";
import { ChevronRight, Clock3, MessageCircle } from "lucide-react";
import { Link } from "react-router";
import type { FeedFridge, FeedReaction } from "../../api/feed";
import FeedReactions from "./FeedReactions";
import FridgeShelves from "./FridgeShelves";
import { getAvatarText } from "./feedFormat";
import { Avatar, Expiring, MineBadge, ScreenReaderText } from "./feedStyles";

type FeedCardProps = {
  fridge: FeedFridge;
  onReactionChange: (fridgeId: number, update: (prev: FeedReaction) => FeedReaction) => void;
  onSaveSettled?: (fridgeId: number, saved: boolean) => void;
};

function FeedCard({ fridge, onReactionChange, onSaveSettled }: FeedCardProps) {
  const titleId = useId();
  const owner = fridge.ownerNickname ? `${fridge.ownerNickname} 님` : "주인 없음";

  return (
    <Card aria-labelledby={titleId}>
      <Owner>
        <Avatar aria-hidden="true">{getAvatarText(fridge.ownerNickname, fridge.name)}</Avatar>
        <OwnerText>
          <Title id={titleId}>{fridge.name}</Title>
          <span>
            {owner} · 멤버 {fridge.memberCount}명 · 재료 {fridge.itemCount}개
          </span>
        </OwnerText>
        {fridge.mine && <MineBadge>내 냉장고</MineBadge>}
      </Owner>

      <FridgeShelves storages={fridge.storages} label={fridge.name} />

      {fridge.expiringCount > 0 && (
        <Expiring>
          <Clock3 size={16} aria-hidden="true" />
          3일 안에 먹어야 할 재료
          <strong>{fridge.expiringCount}개</strong>
        </Expiring>
      )}

      <Footer>
        <FeedReactions
          fridgeId={fridge.fridgeId}
          fridgeName={fridge.name}
          reaction={fridge}
          mine={fridge.mine}
          onChange={(update) => onReactionChange(fridge.fridgeId, update)}
          onSaveSettled={onSaveSettled && ((saved) => onSaveSettled(fridge.fridgeId, saved))}
        />
        {/* 코멘트는 구경하기 화면에서 남기므로 카드에서는 수만 보여 준다. */}
        <CommentCount>
          <MessageCircle size={18} aria-hidden="true" />
          <span aria-hidden="true">{fridge.commentCount}</span>
          <ScreenReaderText>코멘트 {fridge.commentCount}개</ScreenReaderText>
        </CommentCount>
        <ViewLink to={`/feed/${fridge.fridgeId}`} aria-label={`${fridge.name} 구경하기`}>
          구경하기
          <ChevronRight size={16} aria-hidden="true" />
        </ViewLink>
      </Footer>
    </Card>
  );
}

export default FeedCard;

const Card = styled.article`
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;

  @media (max-width: 760px) {
    padding: 16px;
  }
`;

const Owner = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const OwnerText = styled.div`
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 2px;

  span {
    font-size: 13px;
    color: var(--text-subtle);
  }
`;

const Title = styled.h2`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.3px;
`;

// 좋아요·저장 오류 문구가 버튼 아래에 붙어 높이가 달라져도 버튼 줄은 위쪽에 맞춘다.
const Footer = styled.div`
  border-top: 1px solid var(--border);
  padding-top: 12px;
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 4px;
`;

// 좋아요 버튼과 같은 크기지만 누를 수 없는 표시다.
const CommentCount = styled.span`
  min-height: 36px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 600;
`;

const ViewLink = styled(Link)`
  min-height: 36px;
  margin-left: auto;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 0 12px 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
