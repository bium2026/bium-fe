/*
 * 식재료 도감의 재료 타일이다.
 * 장본 음식에 담기는 서버에 담길 때까지 버튼을 막고, 담기면 잠깐 "담았어요"로 바꾼다. 실패하면 버튼 아래에 알린다.
 * 냉장고에 넣기는 화면의 모달을 열고, 넣고 나면 화면이 fridgeAddedTo로 잠깐 체크 표시와 "냉장실에 넣었어요"를 보여 주게 한다.
 * 삭제는 타일 위에서 한 번 더 확인하고, 실패하면 확인 영역에 오류를 보여 다시 시도하게 한다.
 * 공용 도감의 기본 재료는 고치거나 지울 수 없어서 수정·삭제 버튼 대신 이름 옆에 "기본" 표시를 둔다.
 * 내가 추가한 재료는 연필 버튼으로 수정 모달을 연다.
 * 아이콘 칸을 누르면 아이콘을 이모지 대신 사진으로 바꾸는 모달을 연다. 기본 재료의 사진은 나에게만 보인다.
 * 별 버튼으로 즐겨찾기를 켜고 끈다. 서버에 반영될 때까지 버튼을 막고, 실패하면 버튼 아래에 알린다.
 */
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import styled from "@emotion/styled";
import { Check, Pencil, Plus, Refrigerator, Star, Trash2 } from "lucide-react";
import type { StorageType } from "../../api/fridge";
import type { CatalogIngredient } from "../../api/ingredientCatalog";
import IngredientIcon from "../Common/IngredientIcon";
import { categoryLabel } from "./libraryCategories";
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
  onOpenImage: (ingredient: CatalogIngredient) => void;
  onOpenEdit: (ingredient: CatalogIngredient) => void;
  onDelete: (ingredient: CatalogIngredient) => Promise<void>;
  onToggleFavorite: (ingredient: CatalogIngredient) => Promise<void>;
};

type AddStatus = "idle" | "adding" | "added" | "error";

type DeleteStatus = "idle" | "deleting" | "error";

type FavoriteStatus = "idle" | "saving" | "error";

const ADDED_FEEDBACK_MS = 1200;

function IngredientCard({
  ingredient,
  canUseFridge,
  fridgeAddedTo,
  onAddToGroceries,
  onOpenFridgeAdd,
  onOpenImage,
  onOpenEdit,
  onDelete,
  onToggleFavorite,
}: IngredientCardProps) {
  const [addStatus, setAddStatus] = useState<AddStatus>("idle");
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>("idle");
  const [favoriteStatus, setFavoriteStatus] = useState<FavoriteStatus>("idle");
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const isAddBusy = addStatus === "adding" || addStatus === "added";
  const isFridgeAdded = fridgeAddedTo !== null;

  const handleAdd = async () => {
    // 같은 재료를 두 번 사는 경우도 있어 막지는 않지만, 요청 중이거나 방금 담았을 때는 잘못 두 번 눌러 겹쳐 담기지 않게 막는다.
    if (isAddBusy) return;
    setAddStatus("adding");
    try {
      await onAddToGroceries(ingredient);
      playSound("success");
      setAddStatus("added");
      timerRef.current = window.setTimeout(() => setAddStatus("idle"), ADDED_FEEDBACK_MS);
    } catch {
      playSound("error");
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

  const isDeleting = deleteStatus === "deleting";

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteStatus("deleting");
    try {
      // 성공하면 타일이 목록에서 빠지므로 상태를 되돌리지 않는다.
      await onDelete(ingredient);
      playSound("delete");
    } catch {
      playSound("error");
      setDeleteStatus("error");
    }
  };

  const cancelDelete = () => {
    if (isDeleting) return;
    setIsConfirmingDelete(false);
    setDeleteStatus("idle");
    // 확인 영역이 사라지면 포커스가 갈 곳을 잃으므로 삭제 버튼으로 돌려놓는다.
    requestAnimationFrame(() => deleteButtonRef.current?.focus());
  };

  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") cancelDelete();
  };

  return (
    <Card>
      <CardTop>
        <IconButton
          type="button"
          aria-label={`${ingredient.name} 아이콘을 사진으로 바꾸기`}
          title="사진으로 바꾸기"
          onClick={() => onOpenImage(ingredient)}
          disabled={isConfirmingDelete}
        >
          <IngredientIcon emoji={ingredient.emoji} imageUrl={ingredient.imageUrl} />
        </IconButton>
        <TopActions>
          {!ingredient.basic && (
            <>
              <RoundButton
                type="button"
                aria-label={`${ingredient.name} 수정`}
                title="수정"
                onClick={() => onOpenEdit(ingredient)}
                disabled={isConfirmingDelete}
              >
                <Pencil size={18} aria-hidden="true" />
              </RoundButton>
              <RoundButton
                ref={deleteButtonRef}
                type="button"
                aria-label={`${ingredient.name} 도감에서 삭제`}
                title="도감에서 삭제"
                onClick={() => setIsConfirmingDelete(true)}
                // 확인 영역은 화면만 덮으므로, 가려진 버튼에 키보드로 닿지 않게 확인하는 동안 막는다.
                disabled={isConfirmingDelete}
              >
                <Trash2 size={18} aria-hidden="true" />
              </RoundButton>
            </>
          )}
          <RoundButton
            type="button"
            onClick={handleToggleFavorite}
            disabled={isConfirmingDelete}
            // disabled 대신 aria-disabled로 막아, 요청 중에도 포커스가 버튼에서 빠져나가지 않게 한다.
            aria-disabled={isSavingFavorite || undefined}
            aria-pressed={ingredient.favorite}
            aria-label={`${ingredient.name} 즐겨찾기`}
            $active={ingredient.favorite}
          >
            <Star size={20} aria-hidden="true" fill={ingredient.favorite ? "currentColor" : "none"} />
          </RoundButton>
        </TopActions>
      </CardTop>

      <Info>
        <NameRow>
          <Name title={ingredient.name}>{ingredient.name}</Name>
          {ingredient.basic && <BasicBadge>기본</BasicBadge>}
        </NameRow>
        <Meta>
          {categoryLabel[ingredient.category]} · 기본 유통기한 {ingredient.shelfLifeDays}일
        </Meta>
      </Info>

      <Actions>
        <ActionRow>
          <AddButton
            type="button"
            onClick={handleAdd}
            disabled={isConfirmingDelete || !canUseFridge}
            aria-disabled={isAddBusy || undefined}
            aria-label={
              addStatus === "added" ? `${ingredient.name}을(를) 장본 음식에 담았어요` : `${ingredient.name} 장본 음식에 담기`
            }
            $added={addStatus === "added"}
          >
            {addStatus === "added" ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            <span>{addStatus === "adding" ? "담는 중..." : addStatus === "added" ? "담았어요" : "담기"}</span>
          </AddButton>
          <FridgeButton
            type="button"
            onClick={() => onOpenFridgeAdd(ingredient)}
            disabled={isConfirmingDelete || !canUseFridge}
            aria-label={isFridgeAdded ? `${ingredient.name}을(를) 냉장고에 넣었어요` : `${ingredient.name} 냉장고에 넣기`}
            title="냉장고에 넣기"
            $added={isFridgeAdded}
          >
            {isFridgeAdded ? <Check size={16} aria-hidden="true" /> : <Refrigerator size={16} aria-hidden="true" />}
          </FridgeButton>
        </ActionRow>
        {/* 화면 읽기 프로그램에는 도감 화면이 따로 알리므로 보이는 글만 둔다. */}
        {fridgeAddedTo && <ActionNote aria-hidden="true">{storageLabel[fridgeAddedTo]}에 넣었어요</ActionNote>}
        {addStatus === "error" && <ActionError role="alert">담지 못했어요. 다시 눌러 주세요.</ActionError>}
        {favoriteStatus === "error" && (
          <ActionError role="alert">즐겨찾기를 바꾸지 못했어요. 다시 눌러 주세요.</ActionError>
        )}
      </Actions>

      {isConfirmingDelete && (
        <ConfirmLayer role="group" aria-label={`${ingredient.name} 삭제 확인`} onKeyDown={handleConfirmKeyDown}>
          {deleteStatus === "error" ? (
            <p role="alert">
              삭제하지 못했어요.
              <br />
              잠시 후 다시 시도해 주세요.
            </p>
          ) : (
            <p>
              {ingredient.name}을(를)
              <br />
              도감에서 삭제할까요?
            </p>
          )}
          <ConfirmButtons>
            {/* 실수로 지우지 않도록 취소에 먼저 포커스를 둔다. */}
            {/* disabled 대신 aria-disabled로 막아, 요청 중에도 포커스가 버튼에서 빠져나가지 않게 한다. */}
            <ConfirmButton type="button" onClick={cancelDelete} aria-disabled={isDeleting || undefined} autoFocus>
              취소
            </ConfirmButton>
            <ConfirmButton type="button" $primary onClick={handleDelete} aria-disabled={isDeleting || undefined}>
              {isDeleting ? "삭제 중..." : "삭제"}
            </ConfirmButton>
          </ConfirmButtons>
        </ConfirmLayer>
      )}
    </Card>
  );
}

export default IngredientCard;

const Card = styled.article`
  position: relative;
  min-width: 0;
  min-height: 184px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  @media (max-width: 760px) {
    min-height: 168px;
    padding: 12px;
    gap: 10px;
  }
`;

// 수정 버튼까지 놓이면 모바일의 두 줄 타일에서 버튼 줄이 넘치므로, 좁으면 버튼 줄을 아이콘 아래로 내린다.
const CardTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

// IngredientIcon의 사진은 1em이라 글자 크기로 이모지와 사진 크기를 함께 맞춘다.
const IconButton = styled.button`
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 0;
  display: grid;
  place-items: center;
  font-size: 26px;
  line-height: 1;
  cursor: pointer;

  &:hover:not(:disabled) {
    box-shadow: inset 0 0 0 1px var(--text-subtle);
  }

  &:disabled {
    cursor: not-allowed;
  }

  @media (max-width: 760px) {
    width: 40px;
    height: 40px;
    font-size: 22px;
  }
`;

// 버튼 줄이 아이콘 아래로 내려가도 오른쪽에 붙어 있게 한다.
const TopActions = styled.div`
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
`;

const RoundButton = styled.button<{ $active?: boolean }>`
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: ${(props) => (props.$active ? "var(--text)" : "var(--text-subtle)")};
  padding: 0;
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
    color: var(--text);
  }

  &[aria-disabled="true"] {
    cursor: default;
    opacity: 0.5;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }

  @media (max-width: 760px) {
    width: 32px;
    height: 32px;
  }
`;

const Info = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const NameRow = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const Name = styled.strong`
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const BasicBadge = styled.span`
  flex-shrink: 0;
  border-radius: 6px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 2px 6px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
`;

const Meta = styled.span`
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-muted);
  overflow-wrap: anywhere;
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
`;

// 담기 전에는 회색 칸, 담은 뒤에는 테두리만 남겨 눌렀다는 것을 보여 준다.
const AddButton = styled.button<{ $added: boolean }>`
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
    opacity: 0.4;
  }

  @media (max-width: 760px) {
    padding: 0 8px;
    font-size: 13px;
  }

  /* 가장 좁은 휴대폰에서는 글자가 잘리지 않게 아이콘을 뺀다. */
  @media (max-width: 400px) {
    svg {
      display: none;
    }
  }
`;

const FridgeButton = styled.button<{ $added: boolean }>`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: ${(props) => (props.$added ? "var(--surface-soft)" : "var(--surface)")};
  color: var(--text);
  padding: 0;
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }

  @media (max-width: 760px) {
    width: 32px;
    height: 32px;
  }
`;

const ActionNote = styled.p`
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-muted);
  word-break: keep-all;
`;

const ActionError = styled.p`
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--danger);
  word-break: keep-all;
`;

const ConfirmLayer = styled.div`
  position: absolute;
  inset: -1px;
  border: 1px solid var(--text);
  border-radius: 12px;
  background: var(--surface);
  padding: 16px;
  display: grid;
  align-content: center;
  gap: 12px;
  text-align: center;

  p {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }
`;

const ConfirmButtons = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
`;

const ConfirmButton = styled.button<{ $primary?: boolean }>`
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: ${(props) => (props.$primary ? "var(--primary)" : "var(--surface-soft)")};
  color: ${(props) => (props.$primary ? "var(--on-primary)" : "var(--text)")};
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.4;
  }
`;
