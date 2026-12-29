/*
 * 식재료 도감의 재료 타일이다. 아이콘(이모지·사진)과 이름, 즐겨찾기, 담기·냉장고에 넣기만 보여 준다.
 * 타일을 누르면 재료 정보 모달을 열어 자세한 값을 보고 사진·수정·삭제를 한다.
 * 같은 재료를 여러 번 살 수 있어 담기는 언제든 다시 누를 수 있다. 서버에 담길 때까지만 버튼을 막고,
 * 담기면 잠깐 "담았어요"를 보여 준 뒤 "담기"로 돌아온다. 실패하면 버튼 아래에 알린다.
 * 냉장고에 넣기는 담기 옆에 같은 폭으로 두고, 화면의 모달을 열고, 넣고 나면 화면이 fridgeAddedTo로 버튼을 잠깐 "넣었어요"로 바꾸게 한다.
 * 별 버튼으로 즐겨찾기를 켜고 끈다. 서버에 반영될 때까지 버튼을 막고, 실패하면 버튼 아래에 알린다.
 */
import { useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Check, Plus, Refrigerator, Star } from "lucide-react";
import type { StorageType } from "../../api/fridge";
import type { CatalogIngredient } from "../../api/ingredientCatalog";
import { raisedCard, raisedTile } from "../Common/cardStyles";
import IngredientIcon from "../Common/IngredientIcon";
import { storageLabel } from "./libraryStorage";
import { playSound } from "../../sound/soundEffects";

type IngredientCardProps = {
  ingredient: CatalogIngredient;
  // 연결된 냉장고가 없으면 장본 음식에 담거나 냉장고에 넣을 수 없다.
  canUseFridge: boolean;
  // 방금 냉장고에 넣었으면 넣은 곳, 아니면 null
  fridgeAddedTo: StorageType | null;
  onAddToGroceries: (ingredient: CatalogIngredient) => Promise<void>;
  onOpenFridgeAdd: (ingredient: CatalogIngredient) => void;
  onOpenDetail: (ingredient: CatalogIngredient) => void;
  onToggleFavorite: (ingredient: CatalogIngredient) => Promise<void>;
};

type AddStatus = "idle" | "adding" | "added" | "error";

type FavoriteStatus = "idle" | "saving" | "error";

const ADDED_FEEDBACK_MS = 1500;

function IngredientCard({
  ingredient,
  canUseFridge,
  fridgeAddedTo,
  onAddToGroceries,
  onOpenFridgeAdd,
  onOpenDetail,
  onToggleFavorite,
}: IngredientCardProps) {
  const [addStatus, setAddStatus] = useState<AddStatus>("idle");
  const [favoriteStatus, setFavoriteStatus] = useState<FavoriteStatus>("idle");
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const isAddBusy = addStatus === "adding";
  const isAdded = addStatus === "added";
  const isFridgeAdded = fridgeAddedTo !== null;

  const handleAdd = async () => {
    // 요청 중에 다시 누르면 같은 재료가 겹쳐 담기므로 응답이 올 때까지만 막는다.
    if (isAddBusy) return;
    window.clearTimeout(timerRef.current);
    setAddStatus("adding");
    try {
      await onAddToGroceries(ingredient);
      setAddStatus("added");
      timerRef.current = window.setTimeout(() => setAddStatus("idle"), ADDED_FEEDBACK_MS);
    } catch {
      setAddStatus("error");
    }
  };

  const isSavingFavorite = favoriteStatus === "saving";

  const handleToggleFavorite = async () => {
    // 요청 중에 다시 누르면 켜기·끄기 요청이 겹쳐 결과가 뒤바뀔 수 있어 막는다.
    if (isSavingFavorite) return;
    setFavoriteStatus("saving");
    try {
      await onToggleFavorite(ingredient);
      playSound(ingredient.favorite ? "toggleOff" : "toggleOn");
      setFavoriteStatus("idle");
    } catch {
      playSound("error");
      setFavoriteStatus("error");
    }
  };

  return (
    <Card>
      <CardTop>
        <IconTile aria-hidden="true">
          <IngredientIcon emoji={ingredient.emoji} imageUrl={ingredient.imageUrl} />
        </IconTile>
        <RoundButton
          type="button"
          onClick={handleToggleFavorite}
          // disabled 대신 aria-disabled로 막아, 요청 중에도 포커스가 버튼에서 빠져나가지 않게 한다.
          aria-disabled={isSavingFavorite || undefined}
          aria-pressed={ingredient.favorite}
          aria-label={`${ingredient.name} 즐겨찾기`}
        >
          <Star size={20} aria-hidden="true" />
        </RoundButton>
      </CardTop>

      <DetailButton type="button" onClick={() => onOpenDetail(ingredient)} aria-haspopup="dialog" title={ingredient.name}>
        <span>{ingredient.name}</span>
        <ScreenReaderOnly> 정보 보기</ScreenReaderOnly>
      </DetailButton>

      <Actions>
        <ActionRow>
          <AddButton
            type="button"
            onClick={handleAdd}
            disabled={!canUseFridge}
            aria-disabled={isAddBusy || undefined}
            aria-busy={isAddBusy || undefined}
            aria-label={
              isAdded ? `${ingredient.name} 장본 음식에 담았어요, 한 번 더 담기` : `${ingredient.name} 장본 음식에 담기`
            }
            $added={isAdded}
          >
            {isAdded ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            <span>{isAddBusy ? "담는 중..." : isAdded ? "담았어요" : "담기"}</span>
          </AddButton>
          <FridgeButton
            type="button"
            onClick={() => onOpenFridgeAdd(ingredient)}
            disabled={!canUseFridge}
            aria-label={
              fridgeAddedTo
                ? `${ingredient.name} ${storageLabel[fridgeAddedTo]}에 넣었어요, 한 번 더 넣기`
                : `${ingredient.name} 냉장고에 넣기`
            }
            title={fridgeAddedTo ? `${storageLabel[fridgeAddedTo]}에 넣었어요` : "냉장고에 넣기"}
            $added={isFridgeAdded}
          >
            {isFridgeAdded ? <Check size={16} aria-hidden="true" /> : <Refrigerator size={16} aria-hidden="true" />}
            {/* 넣은 곳은 화면 읽기 프로그램에 도감 화면이 따로 알리므로 버튼에는 짧은 글만 둔다. */}
            <span>{isFridgeAdded ? "넣었어요" : "넣기"}</span>
          </FridgeButton>
        </ActionRow>
        {addStatus === "error" && <ActionError role="alert">담지 못했어요. 다시 시도해 주세요.</ActionError>}
        {favoriteStatus === "error" && (
          <ActionError role="alert">즐겨찾기를 바꾸지 못했어요. 다시 시도해 주세요.</ActionError>
        )}
      </Actions>
    </Card>
  );
}

export default IngredientCard;

// 타일 전체를 누를 수 있도록 이름 버튼(DetailButton)이 타일을 덮고, 다른 버튼은 각자 z-index로 그 위에 올린다.
// Emotion 컴포넌트 선택자는 babel 플러그인이 있어야 해서 쓰지 않는다.
const Card = styled.article`
  position: relative;
  min-width: 0;
  min-height: 160px;
  ${raisedCard}
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  @media (max-width: 760px) {
    min-height: 148px;
    padding: 12px;
    gap: 10px;
  }
`;

const CardTop = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

// IngredientIcon의 사진은 1em이라 글자 크기로 이모지와 사진 크기를 함께 맞춘다.
const IconTile = styled.div`
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background-color: color-mix(in srgb, var(--block-mint) 62%, var(--surface-soft));
  ${raisedTile}
  display: grid;
  place-items: center;
  overflow: hidden;
  font-size: 26px;
  line-height: 1;

  @media (max-width: 760px) {
    width: 44px;
    height: 44px;
    font-size: 24px;
  }
`;

// ::after가 타일 전체를 덮어 어디를 눌러도 정보 모달이 열리고, 포커스 테두리도 타일 모양으로 그린다.
const DetailButton = styled.button`
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  padding: 0;
  text-align: left;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;

  > span:first-of-type {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &::after {
    content: "";
    position: absolute;
    inset: -1px;
    border-radius: 12px;
  }

  &:focus-visible {
    outline: none;
  }

  &:focus-visible::after {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const ScreenReaderOnly = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const RoundButton = styled.button`
  position: relative;
  z-index: 1;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-muted);
  padding: 0;
  display: grid;
  place-items: center;
  cursor: pointer;

  &[aria-pressed="true"] svg {
    color: color-mix(in srgb, var(--fridge-gold-shade) 68%, var(--text));
    fill: var(--fridge-gold);
    filter: drop-shadow(0 2px 2px var(--fridge-shadow));
  }

  &:hover:not(:disabled) {
    background: var(--surface-soft);
    color: var(--text);
  }

  &[aria-disabled="true"] {
    cursor: default;
    color: var(--disabled-text);
  }

  &:disabled {
    cursor: not-allowed;
    color: var(--disabled-text);
  }

  @media (max-width: 760px) {
    width: 32px;
    height: 32px;
  }
`;

const Actions = styled.div`
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const ActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  @media (max-width: 400px) {
    gap: 6px;
  }
`;

// 평소에는 회색 칸이고, 방금 담았을 때만 잠깐 테두리만 남겨 담겼다는 것을 보여 준다.
const AddButton = styled.button<{ $added: boolean }>`
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  height: 36px;
  border: 1px solid ${(props) => (props.$added ? "var(--border)" : "var(--surface-soft)")};
  border-radius: 9999px;
  background: ${(props) => (props.$added ? "var(--surface)" : "var(--surface-soft)")};
  color: ${(props) => (props.$added ? "var(--text-muted)" : "var(--text)")};
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  svg {
    flex-shrink: 0;
  }

  &:hover:not(:disabled):not([aria-disabled]) {
    border-color: var(--border);
  }

  &[aria-disabled="true"] {
    cursor: default;
  }

  &:disabled {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }

  @media (max-width: 760px) {
    padding: 0 8px;
    font-size: 13px;
  }

  /* 가장 좁은 휴대폰에서는 넣기와 반씩 나눠도 글자가 잘리지 않게 안쪽 여백을 줄이고, 긴 "담았어요"일 때만 체크를 뺀다.
     담았다는 것은 글자와 테두리로 바뀐 모양이 알린다. */
  @media (max-width: 400px) {
    padding: 0 4px;

    svg {
      display: ${(props) => (props.$added ? "none" : "block")};
    }
  }
`;

// 담기와 같은 폭의 테두리 알약이고, 방금 넣었을 때만 잠깐 회색 칸으로 바뀌어 "넣었어요"를 보여 준다.
const FridgeButton = styled.button<{ $added: boolean }>`
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: ${(props) => (props.$added ? "var(--surface-soft)" : "var(--surface)")};
  color: var(--text);
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  svg {
    flex-shrink: 0;
  }

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &:disabled {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }

  @media (max-width: 760px) {
    padding: 0 8px;
    font-size: 13px;
  }

  /* 담기와 같이 가장 좁은 휴대폰에서는 안쪽 여백을 줄이고, 긴 "넣었어요"일 때만 체크를 뺀다. */
  @media (max-width: 400px) {
    padding: 0 4px;

    svg {
      display: ${(props) => (props.$added ? "none" : "block")};
    }
  }
`;

const ActionError = styled.p`
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--danger);
  word-break: keep-all;
`;

