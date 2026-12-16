/*
 * 피드에 보이는 공개 냉장고 카드다.
 * 흰 패널에 주인과 냉장고 이름, 구역 색 점과 구역별 재료 수를 놓고, 좋아요·저장 버튼, 코멘트 수, 구경하기를 둔다.
 * 재료 이름은 카드에 보여 주지 않고 구경하기 화면에서 보여 준다.
 * 구경하기 링크가 카드 전체를 덮어 카드 어디를 눌러도 구경하기로 가고, 좋아요·저장 버튼만 그 위에 올려 따로 눌린다.
 */
import { useId } from "react";
import styled from "@emotion/styled";
import { ChevronRight, MessageCircle } from "lucide-react";
import { Link } from "react-router";
import type { FeedFridge, FeedReaction, FeedStorages } from "../../api/feed";
import ZoneDot from "../Common/ZoneDot";
import { zoneMeta, type ZoneMeta } from "../Fridge/fridgeZones";
import FeedReactions from "./FeedReactions";
import { getAvatarText } from "./feedFormat";
import { Avatar, MineBadge, ScreenReaderText } from "./feedStyles";
import { christmasSnowCap } from "../Christmas/christmasSnowCap";

// 서버의 room(실온)은 냉장고 화면의 실온(pantry) 이름과 색으로 보여 준다.
const feedStorages: { key: keyof FeedStorages; meta: ZoneMeta }[] = [
  { key: "fridge", meta: zoneMeta.fridge },
  { key: "freezer", meta: zoneMeta.freezer },
  { key: "room", meta: zoneMeta.pantry },
];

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
          <Meta>
            <strong>{owner}</strong>
            <span aria-hidden="true">·</span>
            멤버 {fridge.memberCount}명
          </Meta>
        </OwnerText>
        {fridge.mine && <MineBadge size="sm">내 냉장고</MineBadge>}
      </Owner>

      {/* 재료 수는 구역 색 점과 함께 구역별로 나눠 보여 준다. 구역 수가 늘 같아야 카드 높이가 고르다. */}
      <Zones aria-label={`${fridge.name} 재료 ${fridge.itemCount}개`}>
        {feedStorages.map(({ key, meta }) => (
          <Zone key={key} $empty={fridge.storages[key].count === 0}>
            <ZoneDot aria-hidden="true" $tone={meta.tone} $glow />
            {meta.title}
            <strong>{fridge.storages[key].count}</strong>
          </Zone>
        ))}
      </Zones>

      <Footer>
        <Actions>
          <FeedReactions
            fridgeId={fridge.fridgeId}
            fridgeName={fridge.name}
            reaction={fridge}
            mine={fridge.mine}
            onChange={(update) => onReactionChange(fridge.fridgeId, update)}
            onSaveSettled={onSaveSettled && ((saved) => onSaveSettled(fridge.fridgeId, saved))}
          />
        </Actions>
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

// 카드 전체가 구경하기 링크로 눌리므로, 올려 두면 테두리를 진하게 하고 살짝 띄워 눌린다는 걸 알린다.
const Card = styled.article`
  ${christmasSnowCap()}
  position: relative;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;

  &:hover {
    border-color: var(--text-subtle);
    box-shadow: var(--shadow-sm);
  }

  &:hover a {
    border-color: var(--text-subtle);
  }

  &:hover h2 {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  @media (max-width: 760px) {
    padding: 16px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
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
  gap: 4px;
`;

const Title = styled.h2`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 17px;
  line-height: 1.35;
  font-weight: 700;
  letter-spacing: -0.3px;
`;

// 주인 닉네임만 본문 색으로 두고, 멤버·재료 수는 보조 글자로 이어 쓴다. 가운뎃점만 옅게 둔다.
const Meta = styled.p`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-muted);

  strong {
    color: var(--text);
    font-weight: 600;
  }

  span {
    margin: 0 4px;
    color: var(--text-subtle);
  }
`;

const Zones = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
`;

// 바탕·테두리 없이 구역 색 점과 글자만 한 줄에 둔다. 빈 구역은 글자를 옅게 해 재료가 있는 구역이 먼저 보이게 한다.
const Zone = styled.li<{ $empty: boolean }>`
  min-height: 24px;
  color: ${(props) => (props.$empty ? "var(--text-muted)" : "var(--text)")};
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;

  strong {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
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

// 카드를 덮는 구경하기 링크 위에 올려, 좋아요·저장 버튼은 따로 눌리게 한다.
const Actions = styled.div`
  position: relative;
  z-index: 1;
  min-width: 0;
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

// 카드가 여럿 놓이는 화면이라 채운 버튼 대신 테두리 알약으로 둔다. ::after가 카드 전체를 덮어 카드 어디를 눌러도 이 링크로 간다.
const ViewLink = styled(Link)`
  min-height: 36px;
  margin-left: auto;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 12px 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  text-decoration: none;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 16px;
  }

  &:focus-visible {
    outline: none;
  }

  /* 초점 테두리는 버튼 대신 카드 전체에 그려 어디로 가는 링크인지 보여 준다. */
  &:focus-visible::after {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
