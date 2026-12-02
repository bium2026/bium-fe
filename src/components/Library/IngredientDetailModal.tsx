/*
 * 도감 재료 카드를 누르면 여는 재료 정보 모달이다.
 * 아이콘(이모지·사진)을 크게 보여 주고 카테고리, 기본 유통기한, 구매 주기를 알려 준다.
 * 여기서 즐겨찾기, 장본 음식에 담기, 냉장고에 넣기, 사진 바꾸기, 수정, 삭제를 한다.
 * 수정은 같은 모달 안에서 수정 화면으로 바꿔서 한다.
 * - 내가 추가한 재료: 이름·아이콘·카테고리·기본 유통기한·구매 주기를 고친다(IngredientForm).
 * - 기본 재료: 공용 재료라 이모지·기본 유통기한만 나에게만 바꾸고, 바꾼 값은 기본값으로 되돌릴 수 있다.
 * 삭제는 내가 추가한 재료만 할 수 있고, 모달 안에서 한 번 더 확인한다.
 * 요청 중에는 같은 버튼을 다시 누를 수 없고, 저장·삭제 중에는 모달이 닫히지 않는다.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import styled from "@emotion/styled";
import { Check, ImagePlus, Pencil, Plus, Refrigerator, Star, Trash2 } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import type {
  CatalogIngredient,
  CatalogIngredientCreateRequest,
  CatalogMySettingsRequest,
} from "../../api/ingredientCatalog";
import IngredientIcon from "../Common/IngredientIcon";
import { categoryLabel } from "./libraryCategories";
import IngredientForm from "./IngredientForm";
import LibraryModal, { ModalError, ModalField } from "./LibraryModal";
import { ModalActions, ModalButton, ModalFieldRow, ModalForm } from "./libraryModalStyles";
import { getEmojiError, getShelfLifeError, SHELF_LIFE_MAX_DAYS } from "./libraryValidation";
import { playSound } from "../../sound/soundEffects";

type IngredientDetailModalProps = {
  // null이면 닫힌다. 화면의 목록에서 찾아 넘겨서, 즐겨찾기·사진·수정 결과가 바로 보인다.
  ingredient: CatalogIngredient | null;
  // 이미 도감에 있는 이름. 이 재료의 이름은 빼고 넘긴다.
  existingNames: string[];
  // 연결된 냉장고가 없으면 장본 음식에 담거나 냉장고에 넣을 수 없다.
  canUseFridge: boolean;
  isFridgeAdded: boolean;
  onClose: () => void;
  onAddToGroceries: (ingredient: CatalogIngredient) => Promise<void>;
  onOpenFridgeAdd: (ingredient: CatalogIngredient) => void;
  onOpenImage: (ingredient: CatalogIngredient) => void;
  onToggleFavorite: (ingredient: CatalogIngredient) => Promise<void>;
  onEdit: (ingredient: CatalogIngredient, values: CatalogIngredientCreateRequest) => Promise<void>;
  onChangeSettings: (ingredient: CatalogIngredient, values: CatalogMySettingsRequest) => Promise<void>;
  onDelete: (ingredient: CatalogIngredient) => Promise<void>;
};

function IngredientDetailModal({ ingredient, ...props }: IngredientDetailModalProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // 다른 재료를 열면 정보 화면부터 보여 준다.
  const [openedId, setOpenedId] = useState(ingredient?.id);
  if (ingredient?.id !== openedId) {
    setOpenedId(ingredient?.id);
    setIsEditing(false);
  }

  const title = !isEditing ? "재료 정보" : ingredient?.basic ? "내 설정 바꾸기" : "재료 수정";

  return (
    <LibraryModal open={ingredient !== null} title={title} busy={isBusy} onClose={props.onClose}>
      {ingredient && (
        <DetailBody
          key={ingredient.id}
          ingredient={ingredient}
          isBusy={isBusy}
          onBusyChange={setIsBusy}
          isEditing={isEditing}
          onEditingChange={setIsEditing}
          {...props}
        />
      )}
    </LibraryModal>
  );
}

export default IngredientDetailModal;

type DetailBodyProps = Omit<IngredientDetailModalProps, "ingredient"> & {
  ingredient: CatalogIngredient;
  isBusy: boolean;
  onBusyChange: (isBusy: boolean) => void;
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
};

type AddStatus = "idle" | "adding" | "added" | "error";
type FavoriteStatus = "idle" | "saving" | "error";
type DeleteStatus = "idle" | "confirming" | "deleting" | "error";

const ADDED_FEEDBACK_MS = 1200;

function DetailBody({
  ingredient,
  existingNames,
  canUseFridge,
  isFridgeAdded,
  isBusy,
  onBusyChange,
  isEditing,
  onEditingChange,
  onAddToGroceries,
  onOpenFridgeAdd,
  onOpenImage,
  onToggleFavorite,
  onEdit,
  onChangeSettings,
  onDelete,
}: DetailBodyProps) {
  const [addStatus, setAddStatus] = useState<AddStatus>("idle");
  const [favoriteStatus, setFavoriteStatus] = useState<FavoriteStatus>("idle");
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>("idle");
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const editAreaRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | undefined>(undefined);
  // 수정 화면을 한 번이라도 열었는지. 처음 모달을 열 때는 포커스를 옮기지 않는다.
  const hasEditedRef = useRef(false);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // 화면이 바뀌면 사라진 버튼 대신, 수정 화면에서는 첫 입력 칸에, 정보 화면에서는 수정 버튼에 포커스를 둔다.
  useEffect(() => {
    if (isEditing) {
      hasEditedRef.current = true;
      editAreaRef.current?.querySelector("input")?.focus();
    } else if (hasEditedRef.current) {
      editButtonRef.current?.focus();
    }
  }, [isEditing]);

  const isAddBusy = addStatus === "adding" || addStatus === "added";
  const isSavingFavorite = favoriteStatus === "saving";
  const isDeleting = deleteStatus === "deleting";
  const isConfirmingDelete = deleteStatus !== "idle";

  const handleAdd = async () => {
    // 요청 중이거나 방금 담았을 때는 잘못 두 번 눌러 겹쳐 담기지 않게 막는다.
    if (isAddBusy || !canUseFridge) return;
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

  const handleToggleFavorite = async () => {
    // 켜기·끄기 요청이 겹쳐 결과가 뒤바뀌지 않게 막는다.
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

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteStatus("deleting");
    onBusyChange(true);
    try {
      // 성공하면 목록에서 빠져 모달이 닫히므로 상태를 되돌리지 않는다.
      await onDelete(ingredient);
      playSound("delete");
    } catch {
      playSound("error");
      setDeleteStatus("error");
    } finally {
      onBusyChange(false);
    }
  };

  const cancelDelete = () => {
    if (isDeleting) return;
    setDeleteStatus("idle");
    // 확인 영역이 사라지면 포커스가 갈 곳을 잃으므로 삭제 버튼으로 돌려놓는다.
    requestAnimationFrame(() => deleteButtonRef.current?.focus());
  };

  if (isEditing) {
    return (
      <div ref={editAreaRef}>
        {ingredient.basic ? (
          <BasicSettingsForm
            ingredient={ingredient}
            isBusy={isBusy}
            onBusyChange={onBusyChange}
            onDone={() => onEditingChange(false)}
            onSubmit={(values) => onChangeSettings(ingredient, values)}
          />
        ) : (
          <IngredientForm
            ingredient={ingredient}
            defaultCategory={ingredient.category}
            existingNames={existingNames}
            isBusy={isBusy}
            onBusyChange={onBusyChange}
            onClose={() => onEditingChange(false)}
            closeLabel="취소"
            onSubmit={(values) => onEdit(ingredient, values)}
          />
        )}
      </div>
    );
  }

  return (
    <Body>
      <Hero>
        <IconTile aria-hidden="true">
          <IngredientIcon emoji={ingredient.emoji} imageUrl={ingredient.imageUrl} />
        </IconTile>
        <HeroText>
          <Name>{ingredient.name}</Name>
          <Category>
            {categoryLabel[ingredient.category]}
            {ingredient.customized && <SettingBadge>내 설정</SettingBadge>}
          </Category>
        </HeroText>
        <FavoriteButton
          type="button"
          onClick={handleToggleFavorite}
          aria-disabled={isSavingFavorite || undefined}
          aria-pressed={ingredient.favorite}
          aria-label={`${ingredient.name} 즐겨찾기`}
          $active={ingredient.favorite}
        >
          <Star size={22} aria-hidden="true" fill={ingredient.favorite ? "currentColor" : "none"} />
        </FavoriteButton>
      </Hero>

      <Facts>
        <Fact>
          <dt>기본 유통기한</dt>
          <dd>{ingredient.shelfLifeDays}일</dd>
        </Fact>
        <Fact>
          <dt>구매 주기</dt>
          <dd>{ingredient.purchaseCycleDays === null ? "카테고리 기본값" : `${ingredient.purchaseCycleDays}일`}</dd>
        </Fact>
      </Facts>

      <MainActions>
        <ModalButton
          type="button"
          $primary
          onClick={handleAdd}
          disabled={!canUseFridge}
          aria-disabled={isAddBusy || undefined}
        >
          <ButtonInner>
            {addStatus === "added" ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
            {addStatus === "adding" ? "담는 중..." : addStatus === "added" ? "담았어요" : "장본 음식에 담기"}
          </ButtonInner>
        </ModalButton>
        <ModalButton type="button" onClick={() => onOpenFridgeAdd(ingredient)} disabled={!canUseFridge}>
          <ButtonInner>
            {isFridgeAdded ? <Check size={18} aria-hidden="true" /> : <Refrigerator size={18} aria-hidden="true" />}
            {isFridgeAdded ? "넣었어요" : "냉장고에 넣기"}
          </ButtonInner>
        </ModalButton>
      </MainActions>

      {!canUseFridge && <Notice>냉장고를 연결하면 담거나 넣을 수 있어요.</Notice>}
      {addStatus === "error" && <ModalError message="담지 못했어요. 다시 눌러 주세요." />}
      {favoriteStatus === "error" && <ModalError message="즐겨찾기를 바꾸지 못했어요. 다시 눌러 주세요." />}

      {isConfirmingDelete ? (
        <ConfirmBox role="group" aria-label={`${ingredient.name} 삭제 확인`}>
          {deleteStatus === "error" ? (
            <p role="alert">삭제하지 못했어요. 잠시 후 다시 시도해 주세요.</p>
          ) : (
            <p>{ingredient.name}을(를) 도감에서 삭제할까요?</p>
          )}
          <ConfirmButtons>
            {/* 실수로 지우지 않도록 취소에 먼저 포커스를 둔다. */}
            <ModalButton type="button" onClick={cancelDelete} aria-disabled={isDeleting || undefined} autoFocus>
              취소
            </ModalButton>
            <ModalButton type="button" $primary onClick={handleDelete} aria-disabled={isDeleting || undefined}>
              {isDeleting ? "삭제 중..." : "삭제"}
            </ModalButton>
          </ConfirmButtons>
        </ConfirmBox>
      ) : (
        <Tools>
          <ToolButton type="button" onClick={() => onOpenImage(ingredient)}>
            <ImagePlus size={16} aria-hidden="true" />
            사진 바꾸기
          </ToolButton>
          <ToolButton ref={editButtonRef} type="button" onClick={() => onEditingChange(true)}>
            <Pencil size={16} aria-hidden="true" />
            {ingredient.basic ? "내 설정 바꾸기" : "수정"}
          </ToolButton>
          {!ingredient.basic && (
            <ToolButton ref={deleteButtonRef} type="button" onClick={() => setDeleteStatus("confirming")}>
              <Trash2 size={16} aria-hidden="true" />
              삭제
            </ToolButton>
          )}
        </Tools>
      )}
    </Body>
  );
}

type BasicSettingsFormProps = {
  ingredient: CatalogIngredient;
  isBusy: boolean;
  onBusyChange: (isBusy: boolean) => void;
  onDone: () => void;
  onSubmit: (values: CatalogMySettingsRequest) => Promise<void>;
};

type SettingsField = "icon" | "shelfLifeDays";

// INVALID_INPUT은 서버가 검증에 실패한 항목의 안내 문구를, CATALOG_NOT_FOUND는 없어진 재료라고 알려 준다.
const settingsMessageCodes = ["INVALID_INPUT", "CATALOG_NOT_FOUND", "CATALOG_NOT_BASIC", NETWORK_ERROR];

function getSettingsErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && settingsMessageCodes.includes(error.code)) return error.message;
  return fallback;
}

// 기본 재료의 이모지·기본 유통기한을 나에게만 바꾼다. 칸을 비우면 그 값은 기본값으로 돌아간다.
function BasicSettingsForm({ ingredient, isBusy, onBusyChange, onDone, onSubmit }: BasicSettingsFormProps) {
  const id = useId();
  const [icon, setIcon] = useState(ingredient.emoji);
  const [shelfLifeDays, setShelfLifeDays] = useState(String(ingredient.shelfLifeDays));
  const [touched, setTouched] = useState<Partial<Record<SettingsField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const trimmedIcon = icon.trim();
  const trimmedDays = shelfLifeDays.trim();

  const errors: Record<SettingsField, string> = {
    icon: trimmedIcon ? getEmojiError(trimmedIcon) : "",
    shelfLifeDays: trimmedDays ? getShelfLifeError(trimmedDays) : "",
  };

  const visibleError = (field: SettingsField) => (submitted || touched[field] ? errors[field] : "");
  const touchField = (field: SettingsField) => () => setTouched((prev) => ({ ...prev, [field]: true }));

  const save = async (values: CatalogMySettingsRequest, fallback: string) => {
    if (isBusy) return;
    onBusyChange(true);
    setErrorMessage("");
    try {
      await onSubmit(values);
      playSound("success");
      onBusyChange(false);
      onDone();
    } catch (error) {
      playSound("error");
      onBusyChange(false);
      setErrorMessage(getSettingsErrorMessage(error, fallback));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) return;

    // 서버는 두 값을 한꺼번에 바꾼다. 아직 내 설정이 없는 재료에서 손대지 않은 값은 기본값을 따라가도록 비워 보낸다.
    const keepDefault = !ingredient.customized;
    const emoji = !trimmedIcon || (keepDefault && trimmedIcon === ingredient.emoji) ? null : trimmedIcon;
    const days =
      !trimmedDays || (keepDefault && Number(trimmedDays) === ingredient.shelfLifeDays) ? null : Number(trimmedDays);

    if (keepDefault && emoji === null && days === null) {
      onDone();
      return;
    }
    save({ emoji, shelfLifeDays: days }, "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
  };

  const handleReset = () => {
    save({ emoji: null, shelfLifeDays: null }, "기본값으로 되돌리지 못했어요. 잠시 후 다시 시도해 주세요.");
  };

  return (
    <ModalForm onSubmit={handleSubmit} noValidate>
      <EditHeading>
        <span aria-hidden="true">
          <IngredientIcon emoji={trimmedIcon || ingredient.emoji} imageUrl={ingredient.imageUrl} />
        </span>
        {ingredient.name}
      </EditHeading>

      <ModalFieldRow>
        <ModalField
          id={`${id}-icon`}
          label="아이콘"
          value={icon}
          onChange={setIcon}
          onBlur={touchField("icon")}
          placeholder="비우면 기본값"
          disabled={isBusy}
          error={visibleError("icon")}
        />
        <ModalField
          id={`${id}-days`}
          label="기본 유통기한(일)"
          type="number"
          value={shelfLifeDays}
          onChange={setShelfLifeDays}
          onBlur={touchField("shelfLifeDays")}
          placeholder="비우면 기본값"
          min={1}
          max={SHELF_LIFE_MAX_DAYS}
          disabled={isBusy}
          error={visibleError("shelfLifeDays")}
        />
      </ModalFieldRow>

      {errorMessage && <ModalError message={errorMessage} />}

      <SettingsActions>
        {ingredient.customized && (
          <ResetButton type="button" onClick={handleReset} aria-disabled={isBusy || undefined}>
            기본값으로 되돌리기
          </ResetButton>
        )}
        <ModalButton type="button" onClick={onDone} disabled={isBusy}>
          취소
        </ModalButton>
        <ModalButton type="submit" $primary aria-disabled={isBusy || undefined}>
          {isBusy ? "저장하는 중..." : "저장"}
        </ModalButton>
      </SettingsActions>
    </ModalForm>
  );
}

const Body = styled.div`
  margin-top: 16px;
  display: grid;
  gap: 16px;
`;

const Hero = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

// IngredientIcon의 사진은 1em이라 글자 크기로 이모지와 사진 크기를 함께 맞춘다.
const IconTile = styled.div`
  flex-shrink: 0;
  width: 96px;
  height: 96px;
  border-radius: 24px;
  background: var(--surface-soft);
  display: grid;
  place-items: center;
  overflow: hidden;
  font-size: 56px;
  line-height: 1;

  @media (max-width: 760px) {
    width: 80px;
    height: 80px;
    border-radius: 20px;
    font-size: 46px;
  }
`;

const HeroText = styled.div`
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 4px;
`;

const Name = styled.p`
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.3px;
  overflow-wrap: anywhere;
`;

const Category = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  color: var(--text-muted);
`;

const SettingBadge = styled.span`
  border-radius: 6px;
  background: var(--block-lime);
  color: var(--text);
  padding: 2px 6px;
  font-size: 12px;
  font-weight: 600;
`;

const FavoriteButton = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  align-self: flex-start;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: ${(props) => (props.$active ? "var(--text)" : "var(--text-muted)")};
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &[aria-disabled="true"] {
    cursor: default;
    opacity: 0.5;
  }
`;

const Facts = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const Fact = styled.div`
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 12px 14px;
  display: grid;
  gap: 2px;

  dt {
    font-size: 13px;
    font-weight: 540;
    color: var(--text-muted);
  }

  dd {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
`;

const MainActions = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;

  button {
    padding: 10px 12px;
  }

  button[aria-disabled="true"] {
    cursor: default;
  }
`;

const ButtonInner = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  svg {
    flex-shrink: 0;
  }
`;

const Notice = styled.p`
  font-size: 14px;
  color: var(--text-muted);
  word-break: keep-all;
`;

const Tools = styled.div`
  border-top: 1px solid var(--border);
  padding-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`;

const ToolButton = styled.button`
  min-height: 40px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }
`;

const ConfirmBox = styled.div`
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 14px;
  display: grid;
  gap: 12px;

  p {
    font-size: 15px;
    font-weight: 600;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }
`;

const ConfirmButtons = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;

  button[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

const EditHeading = styled.p`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;

  span {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border-radius: 12px;
    background: var(--surface-soft);
    display: grid;
    place-items: center;
    font-size: 28px;
    line-height: 1;
    overflow: hidden;
  }
`;

const SettingsActions = styled(ModalActions)`
  flex-wrap: wrap;

  button[aria-disabled="true"] {
    cursor: progress;
    opacity: 0.5;
  }
`;

// 되돌리기는 저장과 성격이 달라 왼쪽 끝에 떼어 둔다.
const ResetButton = styled(ModalButton)`
  margin-right: auto;
  background: transparent;
  border: 1px solid var(--border);
`;
