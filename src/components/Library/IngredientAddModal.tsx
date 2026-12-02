/*
 * 식재료 도감에 새 재료를 추가하는 모달이다. 입력과 검사는 IngredientForm이 맡는다.
 * 요청 중에는 모달이 닫히지 않는다. 내가 추가한 재료를 고치는 화면은 재료 정보 모달(IngredientDetailModal)에 있다.
 */
import { useState } from "react";
import type { CatalogIngredientCreateRequest, IngredientCategory } from "../../api/ingredientCatalog";
import IngredientForm from "./IngredientForm";
import LibraryModal from "./LibraryModal";

type IngredientAddModalProps = {
  open: boolean;
  defaultCategory: IngredientCategory;
  // 이미 도감에 있는 이름
  existingNames: string[];
  onClose: () => void;
  onSubmit: (values: CatalogIngredientCreateRequest) => Promise<void>;
};

function IngredientAddModal({ open, defaultCategory, existingNames, onClose, onSubmit }: IngredientAddModalProps) {
  const [isBusy, setIsBusy] = useState(false);

  return (
    <LibraryModal open={open} title="새 재료 추가" busy={isBusy} onClose={onClose}>
      <IngredientForm
        ingredient={null}
        defaultCategory={defaultCategory}
        existingNames={existingNames}
        isBusy={isBusy}
        onBusyChange={setIsBusy}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </LibraryModal>
  );
}

export default IngredientAddModal;
