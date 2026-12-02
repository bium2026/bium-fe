/*
 * 피드에서 구경하는 냉장고의 재료 카드다. 누를 수 없고 읽기만 한다.
 * 이모지가 없는 재료는 공통 대체 이모지를 보여 주고, 남은 유통기한은 공용 상태 칩(D-n)으로 보여 준다.
 */
import styled from "@emotion/styled";
import Chip, { type ChipTone } from "../Common/Chip";
import IngredientIcon from "../Common/IngredientIcon";
import { getDaysLeft } from "../Fridge/fridgeLayout";
import type { FridgeIngredient } from "../Fridge/fridgeTypes";
import { ScreenReaderText } from "./feedStyles";

type FeedIngredientTileProps = {
  ingredient: FridgeIngredient;
  variant: "shelf" | "door";
};

// 도감에서 아이콘을 고르지 않은 재료의 기본 아이콘(기타)과 같다.
const FALLBACK_EMOJI = "🍽️";

// 내 냉장고 카드와 같은 기준이다: 3일 이내는 급함, 6일 이내는 곧.
function getTone(daysLeft: number): ChipTone {
  if (daysLeft <= 3) return "danger";
  if (daysLeft <= 6) return "warning";
  return "success";
}

function getDdayText(daysLeft: number) {
  return daysLeft < 0 ? `D+${Math.abs(daysLeft)}` : `D-${daysLeft}`;
}

function getDdayDescription(daysLeft: number) {
  if (daysLeft < 0) return `유통기한 ${Math.abs(daysLeft)}일 지남`;
  if (daysLeft === 0) return "오늘까지";
  return `유통기한 ${daysLeft}일 남음`;
}

function FeedIngredientTile({ ingredient, variant }: FeedIngredientTileProps) {
  const daysLeft = ingredient.expiresAt ? getDaysLeft(ingredient.expiresAt) : null;
  const expired = daysLeft !== null && daysLeft < 0;

  return (
    <Card $variant={variant} $expired={expired}>
      <Icon aria-hidden="true" $variant={variant} $expired={expired}>
        <IngredientIcon emoji={ingredient.emoji || FALLBACK_EMOJI} imageUrl={ingredient.imageUrl} />
      </Icon>
      <Name $variant={variant}>{ingredient.name}</Name>
      {daysLeft !== null && (
        <DdayChip
          size="sm"
          variant={daysLeft <= 0 ? "solid" : "status"}
          tone={getTone(daysLeft)}
          $variant={variant}
        >
          <span aria-hidden="true">{getDdayText(daysLeft)}</span>
          <ScreenReaderText>{getDdayDescription(daysLeft)}</ScreenReaderText>
        </DdayChip>
      )}
    </Card>
  );
}

export default FeedIngredientTile;

type VariantProps = { $variant: FeedIngredientTileProps["variant"] };

// 크기와 모양은 내 냉장고 화면의 재료 카드(Fridge/IngredientItem)에 맞춘다. 지난 재료는 바탕과 아이콘을 흐리게 둔다.
const Card = styled.div<VariantProps & { $expired: boolean }>`
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: ${(props) => (props.$variant === "shelf" ? "16px" : "12px")};
  background: ${(props) => (props.$expired ? "var(--surface-soft)" : "var(--surface)")};
  box-shadow: var(--fridge-item-shadow);
  color: var(--text);
  display: grid;

  ${(props) =>
    props.$variant === "shelf"
      ? `
        grid-template-rows: 1fr auto;
        justify-items: center;
        align-items: center;
        padding: 24px 8px 10px;

        @media (max-width: 760px) {
          padding: 22px 6px 8px;
        }
      `
      : `
        grid-template-columns: 32px minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        padding: 0 6px;

        @media (max-width: 760px) {
          grid-template-columns: 1fr;
          justify-items: center;
          align-content: center;
          gap: 2px;
          padding: 3px 2px;
        }
      `}
`;

const Icon = styled.span<VariantProps & { $expired: boolean }>`
  display: inline-grid;
  place-items: center;
  font-size: ${(props) => (props.$variant === "shelf" ? "34px" : "24px")};
  line-height: 1;
  filter: ${(props) => (props.$expired ? "grayscale(1)" : "none")};

  @media (max-width: 760px) {
    font-size: ${(props) => (props.$variant === "shelf" ? "24px" : "18px")};
  }
`;

// 모바일 문칸은 폭이 좁아 이름 대신 아이콘과 칩만 보여 주고, 이름은 화면 읽기 프로그램용으로 남긴다.
const Name = styled.strong<VariantProps>`
  width: 100%;
  font-size: ${(props) => (props.$variant === "shelf" ? "14px" : "13px")};
  font-weight: 540;
  line-height: 1.2;
  text-align: ${(props) => (props.$variant === "shelf" ? "center" : "left")};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  @media (max-width: 760px) {
    font-size: 13px;
    ${(props) =>
      props.$variant === "door"
        ? `
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
        `
        : ""}
  }
`;

// 선반 카드에서는 오른쪽 위 구석에 붙인다. 카드가 작아 칩 높이와 여백을 조금 줄인다.
const DdayChip = styled(Chip)<VariantProps>`
  height: 20px;
  padding: 0 6px;
  font-size: 11px;
  ${(props) =>
    props.$variant === "shelf"
      ? `
        position: absolute;
        top: 5px;
        right: 5px;
      `
      : ""}

  @media (max-width: 760px) {
    height: 18px;
    padding: 0 5px;
    gap: 3px;
    font-size: 10px;
  }
`;
