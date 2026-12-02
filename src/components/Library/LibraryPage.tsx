/*
 * 식재료 도감 화면이다.
 * 카테고리 탭과 검색으로 재료를 고르고, 재료를 추가하거나 장본 음식에 담는다.
 * 재료 타일을 누르면 재료 정보 모달에서 자세한 값을 보고 사진·수정·삭제를 한다.
 * 전체 탭에서는 카테고리별로 묶어 보여 주고, 고른 탭은 주소(?category=)에 남겨 새로고침해도 유지한다.
 * 도감과 내 냉장고·장본 음식을 따로 불러와, 냉장고나 장본 음식을 못 받아도 도감은 보여 준다.
 * 장본 음식에 담거나 뺀 결과는 서버에 반영된 뒤 패널에 보인다.
 * 도감 재료를 고른 보관 위치에 바로 넣을 수도 있다.
 * 즐겨찾기한 재료는 전체 탭에서는 맨 위 즐겨찾기 묶음에 모이고, 카테고리 탭에서는 서버 순서대로 맨 앞에 온다.
 */
import { useEffect, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { Plus, Search } from "lucide-react";
import { useSearchParams } from "react-router";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { addFridgeItem, getMyFridge } from "../../api/fridge";
import type { StorageType } from "../../api/fridge";
import {
  addCatalogFavorite,
  createCatalogIngredient,
  deleteCatalogIngredient,
  getMyCatalog,
  removeCatalogFavorite,
  updateCatalogIngredient,
  updateCatalogMySettings,
} from "../../api/ingredientCatalog";
import type {
  CatalogIngredient,
  CatalogIngredientCreateRequest,
  CatalogMySettingsRequest,
} from "../../api/ingredientCatalog";
import {
  addPurchasedItem,
  getPurchasedItems,
  removePurchasedItem,
  updatePurchasedItemExpiry,
} from "../../api/purchasedItem";
import type { PurchasedItem } from "../../api/purchasedItem";
import FridgeAddModal from "./FridgeAddModal";
import type { FridgeAddValues } from "./FridgeAddModal";
import GroceryBag from "./GroceryBag";
import IngredientAddModal from "./IngredientAddModal";
import IngredientCard from "./IngredientCard";
import IngredientDetailModal from "./IngredientDetailModal";
import IngredientImageModal from "./IngredientImageModal";
import { categoryLabel, categoryOrder, isCategoryFilter } from "./libraryCategories";
import type { CategoryFilter } from "./libraryCategories";
import { storageLabel } from "./libraryStorage";

type CatalogState =
  | { status: "loading" }
  | { status: "success"; ingredients: CatalogIngredient[] }
  | { status: "error"; message: string };

// 내 냉장고와 그 장본 음식. 못 받으면 장본 음식 패널에서만 오류와 다시 시도를 보여 준다.
type GroceryState =
  | { status: "loading" }
  // 연결된 냉장고가 없으면 fridgeId는 null이고, 장본 음식에 담거나 냉장고에 넣을 수 없다.
  | { status: "success"; fridgeId: number | null }
  | { status: "error" };

const FRIDGE_ADDED_FEEDBACK_MS = 2000;

const skeletonKeys = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"];

const filters: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "전체" },
  ...categoryOrder.map((id) => ({ id, label: categoryLabel[id] })),
];

function getLoadErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.code === NETWORK_ERROR) return error.message;
  return "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.";
}

// 장본 음식은 냉장고에 묶여 있어 냉장고를 받은 뒤 불러온다.
async function getFridgeWithGroceries() {
  const fridge = await getMyFridge();
  const groceries = fridge ? await getPurchasedItems(fridge.id) : [];
  return { fridgeId: fridge?.id ?? null, groceries };
}

function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [catalog, setCatalog] = useState<CatalogState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [groceryLoad, setGroceryLoad] = useState<GroceryState>({ status: "loading" });
  const [groceryAttempt, setGroceryAttempt] = useState(0);
  const [groceries, setGroceries] = useState<PurchasedItem[]>([]);
  const [query, setQuery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  // 냉장고에 넣기 모달로 연 도감 재료. null이면 모달이 닫힌다.
  const [fridgeTarget, setFridgeTarget] = useState<CatalogIngredient | null>(null);
  // 아이콘을 사진으로 바꿀 재료. null이면 모달이 닫힌다.
  const [imageTarget, setImageTarget] = useState<CatalogIngredient | null>(null);
  // 재료 정보 모달로 연 재료의 id. 목록에서 찾아 넘겨서 즐겨찾기·사진·수정 결과가 모달에 바로 보인다.
  const [detailId, setDetailId] = useState<number | null>(null);
  // 방금 냉장고에 넣은 도감 재료와 넣은 곳. 카드·모달의 냉장고에 넣기 버튼이 잠깐 "넣음"으로 바뀐다.
  const [fridgeAdded, setFridgeAdded] = useState<{ id: number; storage: StorageType } | null>(null);
  const fridgeAddedTimerRef = useRef<number | undefined>(undefined);
  // 즐겨찾기를 바꾼 뒤 다시 받는 목록 요청의 순번. 마지막 요청의 응답만 반영한다.
  const favoriteRefreshRef = useRef(0);
  // 담기·추가·삭제 결과를 스크린 리더에 알려 준다. 화면에는 보이지 않는다.
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let ignore = false;
    getMyCatalog().then(
      (ingredients) => {
        if (!ignore) setCatalog({ status: "success", ingredients });
      },
      (error: unknown) => {
        if (!ignore) setCatalog({ status: "error", message: getLoadErrorMessage(error) });
      },
    );
    return () => {
      ignore = true;
    };
  }, [loadAttempt]);

  useEffect(() => {
    let ignore = false;
    getFridgeWithGroceries().then(
      ({ fridgeId, groceries }) => {
        if (ignore) return;
        setGroceryLoad({ status: "success", fridgeId });
        setGroceries(groceries);
      },
      () => {
        if (!ignore) setGroceryLoad({ status: "error" });
      },
    );
    return () => {
      ignore = true;
    };
  }, [groceryAttempt]);

  useEffect(() => () => window.clearTimeout(fridgeAddedTimerRef.current), []);

  const ingredients = catalog.status === "success" ? catalog.ingredients : [];
  const fridgeId = groceryLoad.status === "success" ? groceryLoad.fridgeId : null;
  const status = catalog.status;
  const categoryParam = searchParams.get("category");
  const category: CategoryFilter = isCategoryFilter(categoryParam) ? categoryParam : "all";
  const keyword = query.trim().toLowerCase();
  const isLoading = status === "loading";
  // 장본 음식에는 도감 id가 없어 이름으로 맞춘다. 담은 뒤 도감 이름을 바꾸면 담김으로 보이지 않는다.
  const groceryNames = new Set(groceries.map((item) => item.name));
  // 지워져 목록에서 빠지면 모달이 저절로 닫힌다.
  const detailTarget = ingredients.find((item) => item.id === detailId) ?? null;

  // 추가·삭제 응답은 목록을 불러온 뒤에만 오므로, 성공 상태일 때만 목록을 바꾼다.
  const updateIngredients = (update: (prev: CatalogIngredient[]) => CatalogIngredient[]) => {
    setCatalog((prev) => (prev.status === "success" ? { ...prev, ingredients: update(prev.ingredients) } : prev));
  };

  const matched = ingredients.filter((item) => item.name.toLowerCase().includes(keyword));
  // 전체 탭에서는 즐겨찾기를 맨 위 묶음에 모으고 카테고리 묶음에서는 빼서 두 번 보이지 않게 한다.
  // 카테고리 탭에서는 서버 순서대로 즐겨찾기가 그 카테고리의 맨 앞에 온다.
  const groups = [
    ...(category === "all"
      ? [{ id: "favorite", title: "즐겨찾기", items: matched.filter((item) => item.favorite) }]
      : []),
    ...categoryOrder
      .filter((id) => category === "all" || id === category)
      .map((id) => ({
        id,
        title: categoryLabel[id],
        items: matched.filter((item) => item.category === id && !(category === "all" && item.favorite)),
      })),
  ].filter((group) => group.items.length > 0);

  // 칩의 개수는 검색어에 맞는 재료로 세어, 찾는 재료가 어느 카테고리에 있는지 바로 보이게 한다.
  const countOf = (id: CategoryFilter) =>
    id === "all" ? matched.length : matched.filter((item) => item.category === id).length;

  const changeCategory = (next: CategoryFilter) => {
    // 탭을 바꿀 때마다 방문 기록이 쌓이면 뒤로 가기로 도감을 벗어나기 어려워서 주소를 바꿔치기한다.
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === "all") params.delete("category");
        else params.set("category", next);
        return params;
      },
      { replace: true },
    );
  };

  // 서버에 담긴 뒤 응답으로 받은 재료를 패널 맨 위에 넣는다. 실패하면 카드가 오류를 보여 주도록 그대로 던진다.
  const handleAddToGroceries = async (ingredient: CatalogIngredient) => {
    if (fridgeId === null) return;
    const item = await addPurchasedItem(fridgeId, ingredient.id);
    setGroceries((prev) => [item, ...prev]);
    setAnnouncement(`${item.name}을(를) 장본 음식에 담았어요.`);
  };

  // 서버에서 뺀 뒤에 패널에서 지운다. 실패하면 패널이 오류를 보여 주도록 다시 던진다.
  const handleRemoveGrocery = async (item: PurchasedItem) => {
    try {
      await removePurchasedItem(item.id);
    } catch (error) {
      // 다른 멤버가 먼저 빼서 서버에 없으면, 빼려던 결과와 같으므로 패널에서 지우고 넘어간다.
      if (!(error instanceof ApiError && error.code === "PURCHASED_ITEM_NOT_FOUND")) throw error;
    }
    setGroceries((prev) => prev.filter((grocery) => grocery.id !== item.id));
    setAnnouncement(`${item.name}을(를) 장본 음식에서 뺐어요.`);
  };

  // 서버에 저장한 뒤 받은 장본 음식으로 바꾼다. 실패하면 패널이 오류를 보여 주도록 다시 던진다.
  const handleGroceryExpirySave = async (item: PurchasedItem, date: string) => {
    try {
      const updated = await updatePurchasedItemExpiry(item.id, date);
      setGroceries((prev) => prev.map((grocery) => (grocery.id === updated.id ? updated : grocery)));
      setAnnouncement(`${item.name}의 유통기한을 바꿨어요.`);
    } catch (error) {
      // 그사이 냉장고로 옮겨졌거나 빠진 음식이면 더 고칠 수 없으므로 패널에서 지운다.
      if (!(error instanceof ApiError && error.code === "PURCHASED_ITEM_NOT_FOUND")) throw error;
      setGroceries((prev) => prev.filter((grocery) => grocery.id !== item.id));
      setAnnouncement(`${item.name}은(는) 이미 냉장고로 옮겨졌거나 빠진 장본 음식이에요.`);
    }
  };

  // 실패하면 모달이 오류를 보여 주도록 그대로 던진다.
  // 장본 음식 패널은 옛 사진 주소를 갖고 있어, 바뀐 사진을 받지 못하면 IngredientIcon이 이모지로 보여 준다.
  const handleImageChange = (updated: CatalogIngredient) => {
    updateIngredients((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setAnnouncement(
      updated.imageUrl ? `${updated.name} 아이콘을 사진으로 바꿨어요.` : `${updated.name} 아이콘을 이모지로 되돌렸어요.`,
    );
  };

  const handleAddToFridge = async (ingredient: CatalogIngredient, values: FridgeAddValues) => {
    if (fridgeId === null) return;
    await addFridgeItem(fridgeId, { catalogId: ingredient.id, ...values });
    setFridgeAdded({ id: ingredient.id, storage: values.storage });
    window.clearTimeout(fridgeAddedTimerRef.current);
    fridgeAddedTimerRef.current = window.setTimeout(() => setFridgeAdded(null), FRIDGE_ADDED_FEEDBACK_MS);
    setAnnouncement(`${values.name}을(를) ${storageLabel[values.storage]}에 넣었어요.`);
  };

  // 서버에서 지워진 뒤에 목록에서 뺀다. 실패하면 카드가 오류를 보여 주도록 다시 던진다.
  const handleDelete = async (ingredient: CatalogIngredient) => {
    try {
      await deleteCatalogIngredient(ingredient.id);
    } catch (error) {
      // 다른 기기에서 먼저 지워 서버에 없는 재료면, 지우려던 결과와 같으므로 목록에서 빼고 넘어간다.
      if (!(error instanceof ApiError && error.code === "CATALOG_NOT_FOUND")) throw error;
    }
    updateIngredients((prev) => prev.filter((item) => item.id !== ingredient.id));
    setAnnouncement(`${ingredient.name}을(를) 도감에서 삭제했어요.`);
  };

  // 서버에 반영된 뒤 카드의 별을 바꾸고, 즐겨찾기가 위로 오는 서버 순서대로 목록을 다시 받는다.
  // 바꾸지 못하면 카드가 오류를 보여 주도록 그대로 던진다.
  const handleToggleFavorite = async (ingredient: CatalogIngredient) => {
    const updated = ingredient.favorite
      ? await removeCatalogFavorite(ingredient.id)
      : await addCatalogFavorite(ingredient.id);
    updateIngredients((prev) =>
      prev.map((item) => (item.id === updated.id ? { ...item, favorite: updated.favorite } : item)),
    );
    setAnnouncement(
      updated.favorite ? `${updated.name}을(를) 즐겨찾기했어요.` : `${updated.name}을(를) 즐겨찾기에서 뺐어요.`,
    );
    // 여러 재료를 연달아 누르면 먼저 보낸 목록 요청이 늦게 와서, 그 뒤에 켠 별을 꺼진 채로 덮을 수 있다.
    // 마지막에 보낸 목록 요청의 응답만 반영한다.
    const requestId = ++favoriteRefreshRef.current;
    try {
      const ingredients = await getMyCatalog();
      if (requestId === favoriteRefreshRef.current) updateIngredients(() => ingredients);
    } catch {
      // 즐겨찾기는 이미 바뀌었으므로, 순서만 못 받았을 때는 별만 바뀐 채로 두고 다음에 불러올 때 맞춘다.
    }
  };

  // 실패하면 모달이 오류를 보여 주도록 그대로 던진다.
  const handleAdd = async (values: CatalogIngredientCreateRequest) => {
    const created = await createCatalogIngredient(values);
    // 서버 순서처럼 즐겨찾기 재료 뒤, 다른 재료 앞에 넣는다.
    updateIngredients((prev) => {
      const index = prev.findIndex((item) => !item.favorite);
      const at = index === -1 ? prev.length : index;
      return [...prev.slice(0, at), created, ...prev.slice(at)];
    });
    // 추가한 재료가 바로 보이도록 그 카테고리 탭으로 옮기고 검색어를 지운다.
    changeCategory(created.category);
    setQuery("");
    setAnnouncement(`${created.name}을(를) 도감에 추가했어요.`);
  };

  // 실패하면 모달이 오류를 보여 주도록 그대로 던진다. 서버가 돌려준 값으로 카드를 바꾼다.
  const handleEdit = async (ingredient: CatalogIngredient, values: CatalogIngredientCreateRequest) => {
    const updated = await updateCatalogIngredient(ingredient.id, values);
    updateIngredients((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setAnnouncement(`${updated.name} 재료를 고쳤어요.`);
  };

  // 기본 재료의 이모지·기본 유통기한을 나에게만 바꾼다. 실패하면 모달이 오류를 보여 주도록 그대로 던진다.
  const handleChangeSettings = async (ingredient: CatalogIngredient, values: CatalogMySettingsRequest) => {
    const updated = await updateCatalogMySettings(ingredient.id, values);
    updateIngredients((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setAnnouncement(
      updated.customized ? `${updated.name} 내 설정을 바꿨어요.` : `${updated.name}을(를) 기본값으로 되돌렸어요.`,
    );
  };

  const handleRetry = () => {
    setCatalog({ status: "loading" });
    setLoadAttempt((prev) => prev + 1);
  };

  const handleGroceryRetry = () => {
    setGroceryLoad({ status: "loading" });
    setGroceryAttempt((prev) => prev + 1);
  };

  const renderContent = () => {
    if (catalog.status === "error") {
      return (
        <StatusMessage role="alert">
          <strong>식재료 도감을 불러오지 못했어요.</strong>
          <p>{catalog.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            다시 시도
          </OutlineButton>
        </StatusMessage>
      );
    }

    if (isLoading) {
      return (
        <Grid aria-busy="true">
          {skeletonKeys.map((key) => (
            <SkeletonCard key={key} aria-hidden="true" />
          ))}
        </Grid>
      );
    }

    if (groups.length === 0) {
      return (
        <StatusMessage>
          <strong>
            {ingredients.length === 0
              ? "도감에 재료가 없어요."
              : keyword
                ? `‘${query.trim()}’ 재료를 찾지 못했어요.`
                : `${category !== "all" ? categoryLabel[category] : ""} 재료가 없어요.`}
          </strong>
          <OutlineButton type="button" onClick={() => setIsAddOpen(true)}>
            <Plus size={16} aria-hidden="true" />새 재료 추가하기
          </OutlineButton>
        </StatusMessage>
      );
    }

    return groups.map((group) => (
      <Group key={group.id} aria-labelledby={`library-group-${group.id}`}>
        <GroupTitle id={`library-group-${group.id}`}>
          {group.title}
          <span>{group.items.length}</span>
        </GroupTitle>
        <Grid>
          {group.items.map((ingredient) => (
            <IngredientCard
              key={ingredient.id}
              ingredient={ingredient}
              canUseFridge={fridgeId !== null}
              inGroceries={groceryNames.has(ingredient.name)}
              fridgeAddedTo={fridgeAdded?.id === ingredient.id ? fridgeAdded.storage : null}
              onAddToGroceries={handleAddToGroceries}
              onOpenFridgeAdd={setFridgeTarget}
              onOpenDetail={(item) => setDetailId(item.id)}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </Grid>
      </Group>
    ));
  };

  return (
    <Wrapper>
      <TitleRow>
        <TitleGroup>
          <Title>식재료 도감</Title>
          {status === "success" && <Total>재료 {ingredients.length}개</Total>}
        </TitleGroup>
        <AddButton type="button" onClick={() => setIsAddOpen(true)} disabled={status !== "success"}>
          <Plus size={18} aria-hidden="true" />새 재료 추가하기
        </AddButton>
      </TitleRow>

      <SearchBox>
        <Search size={20} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="재료 이름으로 찾기"
          aria-label="재료 검색"
          disabled={status !== "success"}
        />
      </SearchBox>

      <CategoryChips role="group" aria-label="식재료 카테고리">
        {filters.map((item) => (
          <CategoryChip
            key={item.id}
            type="button"
            aria-pressed={category === item.id}
            $active={category === item.id}
            onClick={() => changeCategory(item.id)}
          >
            {item.label}
            {status === "success" && <span>{countOf(item.id)}</span>}
          </CategoryChip>
        ))}
      </CategoryChips>

      {status === "success" && groceryLoad.status === "success" && fridgeId === null && (
        <Notice role="status">
          <strong>연결된 냉장고가 없어요.</strong> 냉장고가 있어야 장본 음식에 담거나 냉장고에 넣을 수 있어요.
        </Notice>
      )}

      <Layout>
        <CatalogPanel>{renderContent()}</CatalogPanel>

        <GroceryBag
          items={groceries}
          status={groceryLoad.status}
          onRemove={handleRemoveGrocery}
          onExpirySave={handleGroceryExpirySave}
          onRetry={handleGroceryRetry}
        />
      </Layout>

      <ScreenReaderOnly role="status">{announcement}</ScreenReaderOnly>

      <IngredientAddModal
        open={isAddOpen}
        defaultCategory={category === "all" ? "VEGETABLE" : category}
        existingNames={ingredients.map((item) => item.name)}
        onClose={() => setIsAddOpen(false)}
        onSubmit={handleAdd}
      />

      {/* 정보 모달 위에 냉장고에 넣기·사진 모달을 겹쳐 열 수 있도록 정보 모달을 먼저 둔다. */}
      <IngredientDetailModal
        ingredient={detailTarget}
        // 고치는 재료의 이름은 그대로 저장할 수 있게 뺀다.
        existingNames={ingredients.filter((item) => item.id !== detailId).map((item) => item.name)}
        canUseFridge={fridgeId !== null}
        inGroceries={detailTarget !== null && groceryNames.has(detailTarget.name)}
        isFridgeAdded={detailTarget !== null && fridgeAdded?.id === detailTarget.id}
        onClose={() => setDetailId(null)}
        onAddToGroceries={handleAddToGroceries}
        onOpenFridgeAdd={setFridgeTarget}
        onOpenImage={setImageTarget}
        onToggleFavorite={handleToggleFavorite}
        onEdit={handleEdit}
        onChangeSettings={handleChangeSettings}
        onDelete={handleDelete}
      />

      <FridgeAddModal ingredient={fridgeTarget} onClose={() => setFridgeTarget(null)} onAdd={handleAddToFridge} />

      <IngredientImageModal
        ingredient={imageTarget}
        onClose={() => setImageTarget(null)}
        onChange={handleImageChange}
      />
    </Wrapper>
  );
}

export default LibraryPage;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

// 헤더보다 좁은 본문 폭에 맞춰 가운데에 둔다.
const Wrapper = styled.section`
  width: 100%;
  max-width: 1152px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const TitleRow = styled.div`
  margin-bottom: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`;

const TitleGroup = styled.div`
  display: flex;
  align-items: baseline;
  gap: 10px;
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.6px;
`;

const Total = styled.span`
  font-size: 15px;
  color: var(--text-subtle);
`;

// 주요 버튼은 장본 음식 패널의 냉장고로 가기 하나로 두고, 추가 버튼은 테두리 알약으로 둔다.
const AddButton = styled.button`
  flex-shrink: 0;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--bg);
  color: var(--text);
  padding: 0 20px 0 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
`;

const SearchBox = styled.label`
  height: 56px;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-subtle);
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 12px;

  &:focus-within {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  svg {
    flex-shrink: 0;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 52px;
    border: 0;
    outline: 0;
    padding: 0;
    background: transparent;
    color: var(--text);
    font-size: 16px;
  }

  input::placeholder {
    color: var(--text-subtle);
  }

  input:disabled {
    cursor: not-allowed;
  }

  @media (max-width: 760px) {
    height: 48px;
    padding: 0 18px;

    input {
      height: 44px;
    }
  }
`;

const CategoryChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const CategoryChip = styled.button<{ $active: boolean }>`
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: ${(props) => (props.$active ? "var(--primary)" : "var(--surface-soft)")};
  color: ${(props) => (props.$active ? "var(--on-primary)" : "var(--text)")};
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.18s ease,
    color 0.18s ease;

  span {
    font-weight: 400;
  }
`;

const Notice = styled.p`
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);
  word-break: keep-all;

  strong {
    font-weight: 600;
    color: var(--text);
  }
`;

// 폭이 모자라면 장본 음식 패널이 저절로 아래로 내려간다.
const Layout = styled.div`
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 24px;
`;

const CatalogPanel = styled.div`
  flex: 999 1 560px;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 32px;

  @media (max-width: 760px) {
    padding: 16px;
    gap: 24px;
  }
`;

const Group = styled.section`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const GroupTitle = styled.h2`
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.2px;

  span {
    font-size: 15px;
    font-weight: 500;
    color: var(--text-subtle);
  }
`;

// 휴대폰에서는 타일 최소 폭을 줄여 두 줄로 보이게 한다.
const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;

  @media (max-width: 760px) {
    grid-template-columns: repeat(auto-fill, minmax(144px, 1fr));
  }
`;

const SkeletonCard = styled.div`
  min-height: 184px;
  border-radius: 12px;
  background: var(--surface-soft);
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (max-width: 760px) {
    min-height: 168px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const StatusMessage = styled.div`
  padding: 16px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;

  strong {
    font-size: 16px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  p {
    max-width: 540px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-subtle);
    word-break: keep-all;
  }
`;

const OutlineButton = styled.button`
  height: 40px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }
`;

// 화면에서만 숨기고 스크린 리더에는 읽힌다.
const ScreenReaderOnly = styled.p`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
