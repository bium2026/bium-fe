/*
 * 장보기 목록 화면이다.
 * 헤더에서 고른 냉장고의 장보기 목록을 불러와 살 것과 산 것으로 나눠 보여 준다.
 * 왼쪽 흰 패널에 살 것(담기 입력칸 포함)과 접을 수 있는 산 것을, 오른쪽 패널에 다음 구매 예상과 달력을 둔다.
 * 장보기 목록은 냉장고에 묶여 있어, 냉장고 멤버 누구나 같은 목록을 보고 담기·체크·빼기를 할 수 있다.
 * 체크와 빼기는 화면에 먼저 반영하고 서버 요청이 실패하면 되돌린다. 이미 빠졌거나 그사이 바뀐 재료면 목록을 새로 불러온다.
 * 담기와 이름 고치기는 서버에 저장된 뒤 응답으로 받은 재료로 바꾼다.
 * 산 것 비우기는 화면 안에서 한 번 더 확인한 뒤, 화면에서 먼저 빼고 실패하면 되돌린다.
 */
import { useEffect, useId, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ChevronDown, Trash2, X } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { getMyFridge } from "../../api/fridge";
import type { Fridge } from "../../api/fridge";
import {
  addShoppingListItem,
  addShoppingListItems,
  clearCheckedShoppingListItems,
  getShoppingListItems,
  removeShoppingListItem,
  renameShoppingListItem,
  setShoppingListItemChecked,
} from "../../api/shoppingList";
import type { ShoppingListItem } from "../../api/shoppingList";
import { useFridgeStore } from "../../store/fridgeStore";
import PurchaseCalendar from "./PurchaseCalendar";
import ShoppingDayCard from "./ShoppingDayCard";
import ShoppingAddForm from "./ShoppingAddForm";
import ShoppingSection from "./ShoppingSection";
import { playSound } from "../../sound/soundEffects";

type PageState =
  | { status: "loading" }
  // 속한 냉장고가 하나도 없으면 장보기 목록도 없다.
  | { status: "noFridge" }
  | { status: "success"; fridge: Fridge; items: ShoppingListItem[] }
  // isFridgeGone: 화면을 연 뒤 그 냉장고에서 나갔거나 내보내져 더 볼 수 없는 경우
  | { status: "error"; message: string; isFridgeGone: boolean };

function isFridgeGone(error: unknown) {
  return error instanceof ApiError && error.code === "FRIDGE_NOT_FOUND";
}

// 서버에 없는 재료(다른 멤버가 뺐거나 내가 냉장고에서 내보내진 경우 모두 404)나 거의 동시에 바뀐 재료(409)는
// 같은 요청을 다시 보내도 맞지 않으므로 목록을 새로 불러와 서버와 맞춘다.
function needsRefresh(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.code === "SHOPPING_LIST_ITEM_NOT_FOUND" || error.code === "CONCURRENT_MODIFICATION")
  );
}

function getErrorState(error: unknown): PageState {
  if (isFridgeGone(error)) {
    return {
      status: "error",
      message: "냉장고에서 나갔거나 내보내졌을 수 있어요. 다시 불러오면 지금 볼 수 있는 냉장고로 바꿔 보여 드려요.",
      isFridgeGone: true,
    };
  }
  const message =
    error instanceof ApiError && error.code === NETWORK_ERROR
      ? error.message
      : "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.";
  return { status: "error", message, isFridgeGone: false };
}

// 서버와 같은 순서(최근에 담은 순서)로 둔다. 체크해서 다른 묶음으로 옮겨도 다시 불러왔을 때와 같은 자리에 놓인다.
function byRecent(a: ShoppingListItem, b: ShoppingListItem) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id;
}

// 장보기 목록은 냉장고에 묶여 있어 냉장고를 받은 뒤 불러온다.
async function getFridgeWithItems() {
  const fridge = await getMyFridge();
  const items = fridge ? await getShoppingListItems(fridge.id) : [];
  return { fridge, items };
}

function ShoppingListPage() {
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const [page, setPage] = useState<PageState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  // 여러 재료를 이어서 체크하거나 뺄 수 있게 요청 중인 재료와 실패한 재료의 오류를 재료마다 따로 둔다.
  const [pendingIds, setPendingIds] = useState<number[]>([]);
  const [itemErrors, setItemErrors] = useState<Record<number, string>>({});
  // 이미 빠진 재료처럼 내가 하려던 것과 다르게 목록이 바뀐 이유를 알려 준다.
  const [notice, setNotice] = useState("");
  // 담기·체크·빼기 결과를 스크린 리더에 알려 준다. 화면에는 보이지 않는다.
  const [announcement, setAnnouncement] = useState("");
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const toBuyTitleId = useId();
  const boughtListId = useId();
  // 산 것은 다 산 뒤에야 다시 볼 일이 많아 접어 둘 수 있게 한다. 처음에는 펼쳐 둔다.
  const [isBoughtOpen, setIsBoughtOpen] = useState(true);
  const boughtToggleRef = useRef<HTMLButtonElement>(null);
  // 산 것 비우기: 확인을 한 번 더 받고(confirm), 요청 중(clearing)에는 다시 누를 수 없다.
  const [clearState, setClearState] = useState<"idle" | "confirm" | "clearing">("idle");
  const [clearError, setClearError] = useState("");
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  // 서로 다른 재료에서 동시에 다시 불러오면 늦게 온 이전 응답이 새 목록을 덮지 않게 요청마다 번호를 매긴다.
  const refreshIdRef = useRef(0);

  useEffect(() => {
    let ignore = false;
    getFridgeWithItems().then(
      ({ fridge, items }) => {
        if (ignore) return;
        setPage(fridge ? { status: "success", fridge, items } : { status: "noFridge" });
      },
      (error: unknown) => {
        if (!ignore) setPage(getErrorState(error));
      },
    );
    return () => {
      ignore = true;
    };
  }, [loadAttempt]);

  const items = page.status === "success" ? page.items : [];
  const toBuy = items.filter((item) => !item.checked).sort(byRecent);
  const bought = items.filter((item) => item.checked).sort(byRecent);

  // 요청 응답은 목록을 불러온 뒤에만 오므로, 성공 상태일 때만 목록을 바꾼다.
  const updateItems = (update: (prev: ShoppingListItem[]) => ShoppingListItem[]) => {
    setPage((prev) => (prev.status === "success" ? { ...prev, items: update(prev.items) } : prev));
  };

  const setPending = (itemId: number, isPending: boolean) => {
    setPendingIds((prev) => (isPending ? [...prev, itemId] : prev.filter((id) => id !== itemId)));
  };

  const setItemError = (itemId: number, message: string) => {
    setItemErrors((prev) => {
      const next = { ...prev };
      if (message) next[itemId] = message;
      else delete next[itemId];
      return next;
    });
  };

  // 목록을 새로 불러와 서버와 맞추고 그 재료가 어떻게 됐는지 알려 준다. 다시 불러오지 못하면 false를 돌려줘,
  // 부른 쪽이 화면을 되돌리고 다시 누르게 한다.
  const refreshAfterConflict = async (item: ShoppingListItem) => {
    if (page.status !== "success") return false;
    const refreshId = ++refreshIdRef.current;
    try {
      const freshItems = await getShoppingListItems(page.fridge.id);
      // 뒤에 보낸 요청이 있으면 그 응답이 목록을 맞추므로 이 응답은 버린다.
      if (refreshId !== refreshIdRef.current) return true;
      updateItems(() => freshItems);
      // 내보내져서 없는 경우도 같은 404라, 누가 뺐는지는 단정하지 않는다.
      setNotice(
        freshItems.some((freshItem) => freshItem.id === item.id)
          ? `‘${item.name}’은(는) 그사이 바뀌어서 목록을 새로 불러왔어요. 확인한 뒤 다시 눌러 주세요.`
          : `‘${item.name}’은(는) 이미 목록에서 빠졌어요. 목록을 새로 불러왔어요.`,
      );
      return true;
    } catch (error) {
      // 냉장고에서 내보내졌으면 '냉장고 다시 불러오기'로 이어 간다.
      if (!isFridgeGone(error)) return false;
      setPage(getErrorState(error));
      return true;
    }
  };

  // 실패하면 입력칸이 오류를 보여 주도록 그대로 던진다.
  const handleAdd = async (name: string) => {
    if (page.status !== "success") return;
    try {
      const item = await addShoppingListItem(page.fridge.id, name);
      updateItems((prev) => [item, ...prev]);
      setAnnouncement(`${item.name}을(를) 장보기 목록에 담았어요.`);
    } catch (error) {
      // 그사이 냉장고에서 내보내졌으면 이 목록에 더 담을 수 없으므로 냉장고부터 다시 불러오게 한다.
      if (isFridgeGone(error)) setPage(getErrorState(error));
      throw error;
    }
  };

  const handleToggle = async (item: ShoppingListItem, checked: boolean) => {
    if (pendingIds.includes(item.id)) return;
    setPending(item.id, true);
    setItemError(item.id, "");
    updateItems((prev) => prev.map((prevItem) => (prevItem.id === item.id ? { ...prevItem, checked } : prevItem)));
    // 체크는 누르자마자 보여 주므로 소리도 바로 내고, 실패하면 오류 소리를 낸다.
    playSound(checked ? "toggleOn" : "toggleOff");
    // 체크하면 재료가 다른 묶음으로 옮겨 새로 그려져 포커스를 잃으므로, 옮긴 재료의 체크 상자로 돌려놓는다.
    // 마우스로 여러 재료를 이어서 체크할 때 화면이 산 것 쪽으로 튀지 않게 스크롤은 하지 않는다.
    // 산 것을 접어 둬서 체크 상자가 그려지지 않으면 산 것 접기 버튼으로 옮긴다.
    requestAnimationFrame(() => {
      const checkbox = checkboxRefs.current.get(item.id);
      if (checkbox) checkbox.focus({ preventScroll: true });
      else boughtToggleRef.current?.focus({ preventScroll: true });
    });
    try {
      const updated = await setShoppingListItemChecked(item.id, checked);
      updateItems((prev) => prev.map((prevItem) => (prevItem.id === item.id ? updated : prevItem)));
      setAnnouncement(checked ? `${item.name}을(를) 산 것으로 옮겼어요.` : `${item.name}을(를) 살 것으로 되돌렸어요.`);
    } catch (error) {
      playSound("error");
      if (needsRefresh(error) && (await refreshAfterConflict(item))) return;
      updateItems((prev) =>
        prev.map((prevItem) => (prevItem.id === item.id ? { ...prevItem, checked: item.checked } : prevItem)),
      );
      setItemError(item.id, checked ? "산 것으로 옮기지 못했어요. 다시 눌러 주세요." : "살 것으로 되돌리지 못했어요. 다시 눌러 주세요.");
    } finally {
      setPending(item.id, false);
    }
  };

  // 달력에서 고른 날의 재료를 담는다. 서버가 이미 안 산 상태로 있는 재료를 건너뛰고 새로 담은 것만 주므로 그것만 넣는다.
  // 실패하면 달력이 오류를 보여 주도록 그대로 던진다.
  const handleAddMany = async (names: string[]) => {
    if (page.status !== "success") return [];
    try {
      const added = await addShoppingListItems(page.fridge.id, names);
      updateItems((prev) => [...added, ...prev.filter((item) => !added.some((addedItem) => addedItem.id === item.id))]);
      return added;
    } catch (error) {
      if (isFridgeGone(error)) setPage(getErrorState(error));
      throw error;
    }
  };

  // 실패하면 입력칸이 오류를 보여 주도록 그대로 던진다. 이미 빠졌거나 그사이 바뀐 재료면 목록을 새로 불러오고 입력칸을 닫는다.
  const handleRename = async (item: ShoppingListItem, name: string) => {
    try {
      const updated = await renameShoppingListItem(item.id, name);
      updateItems((prev) => prev.map((prevItem) => (prevItem.id === item.id ? updated : prevItem)));
      setAnnouncement(`${item.name}을(를) ${updated.name}(으)로 고쳤어요.`);
    } catch (error) {
      if (needsRefresh(error) && (await refreshAfterConflict(item))) return;
      if (isFridgeGone(error)) setPage(getErrorState(error));
      throw error;
    }
  };

  const handleRemove = async (item: ShoppingListItem) => {
    if (pendingIds.includes(item.id)) return;
    setPending(item.id, true);
    setItemError(item.id, "");
    updateItems((prev) => prev.filter((prevItem) => prevItem.id !== item.id));
    playSound("delete");
    try {
      await removeShoppingListItem(item.id);
      // 기다리는 사이 다른 재료 때문에 목록을 새로 불러왔으면 이 재료가 다시 들어 있을 수 있어 한 번 더 뺀다.
      updateItems((prev) => prev.filter((prevItem) => prevItem.id !== item.id));
      setAnnouncement(`${item.name}을(를) 장보기 목록에서 뺐어요.`);
    } catch (error) {
      playSound("error");
      if (needsRefresh(error) && (await refreshAfterConflict(item))) return;
      // 순서는 담은 시각으로 정하므로 맨 뒤에 붙여도 원래 자리로 돌아간다. 새로 불러온 목록에 이미 있으면 그대로 둔다.
      updateItems((prev) => (prev.some((prevItem) => prevItem.id === item.id) ? prev : [...prev, item]));
      setItemError(item.id, "빼지 못했어요. 다시 눌러 주세요.");
    } finally {
      setPending(item.id, false);
    }
  };

  const handleClearChecked = async () => {
    if (page.status !== "success" || clearState === "clearing") return;
    const removed = page.items.filter((item) => item.checked);
    setClearState("clearing");
    setClearError("");
    updateItems((prev) => prev.filter((item) => !item.checked));
    playSound("delete");
    // 산 것이 비면 확인 줄이 사라져 포커스를 잃으므로 산 것 접기 버튼으로 옮긴다.
    requestAnimationFrame(() => boughtToggleRef.current?.focus({ preventScroll: true }));
    try {
      await clearCheckedShoppingListItems(page.fridge.id);
      // 기다리는 사이 다른 재료 때문에 목록을 새로 불러왔으면 지운 재료가 다시 들어 있을 수 있어 한 번 더 뺀다.
      updateItems((prev) => prev.filter((item) => !removed.some((removedItem) => removedItem.id === item.id)));
      setAnnouncement(`산 것 ${removed.length}개를 장보기 목록에서 뺐어요.`);
    } catch (error) {
      playSound("error");
      if (isFridgeGone(error)) {
        setPage(getErrorState(error));
      } else {
        updateItems((prev) => [...prev, ...removed.filter((removedItem) => !prev.some((item) => item.id === removedItem.id))]);
        setClearError("산 것을 비우지 못했어요. 다시 눌러 주세요.");
      }
    } finally {
      setClearState("idle");
    }
  };

  const handleRetry = async () => {
    setPage({ status: "loading" });
    setItemErrors({});
    setNotice("");
    // 냉장고에서 나가졌거나 헤더가 냉장고 목록을 받지 못한 경우도 있어, 헤더의 냉장고 목록부터 다시 불러온다.
    // getMyFridge()는 헤더 목록에서 냉장고를 고르므로, 새 목록을 받은 뒤에 장보기 목록을 불러와야 나간 냉장고를 다시 고르지 않는다.
    await loadFridges();
    setLoadAttempt((prev) => prev + 1);
  };

  const renderContent = () => {
    if (page.status === "loading") {
      return (
        <Board aria-busy="true">
          <ScreenReaderOnly role="status">장보기 목록을 불러오는 중이에요.</ScreenReaderOnly>
          <ListSkeleton aria-hidden="true" />
          <SideSkeleton aria-hidden="true" />
        </Board>
      );
    }

    if (page.status === "error") {
      return (
        <StatusPanel role="alert">
          <strong>{page.isFridgeGone ? "이 냉장고의 장보기 목록을 볼 수 없어요." : "장보기 목록을 불러오지 못했어요."}</strong>
          <p>{page.message}</p>
          <OutlineButton type="button" onClick={handleRetry}>
            {page.isFridgeGone ? "냉장고 다시 불러오기" : "다시 시도"}
          </OutlineButton>
        </StatusPanel>
      );
    }

    if (page.status === "noFridge") {
      return (
        <StatusPanel>
          <strong>아직 속한 냉장고가 없어요.</strong>
          <p>헤더 오른쪽 냉장고 버튼에서 초대 코드로 참여할 수 있어요.</p>
        </StatusPanel>
      );
    }

    // 살 것 목록이 이 화면의 본업이라 먼저 두고, 다음 구매 예상과 달력은 옆(좁은 화면에서는 아래)에 둔다.
    return (
      <Board>
        <ListPanel aria-labelledby={toBuyTitleId}>
          <PanelHeader>
            <h2 id={toBuyTitleId}>살 것</h2>
            <Count>
              {toBuy.length}
              <ScreenReaderOnly as="span">개</ScreenReaderOnly>
            </Count>
          </PanelHeader>
          <AddArea>
            <ShoppingAddForm onAdd={handleAdd} />
          </AddArea>
          <ShoppingSection
            items={toBuy}
            emptyText={items.length === 0 ? "아직 담은 재료가 없어요" : "살 재료를 모두 샀어요"}
            pendingIds={pendingIds}
            itemErrors={itemErrors}
            checkboxRefs={checkboxRefs}
            onToggle={handleToggle}
            onRemove={handleRemove}
            onRename={handleRename}
          />
          {hasMarketPrice && <PriceNote>시세는 KAMIS 소매가 기준이라 실제 판매 가격과 다를 수 있어요.</PriceNote>}

          <BoughtBar>
            <FoldButton
              ref={boughtToggleRef}
              type="button"
              aria-expanded={isBoughtOpen}
              aria-controls={boughtListId}
              $open={isBoughtOpen}
              onClick={() => setIsBoughtOpen((prev) => !prev)}
            >
              <span>산 것</span>
              <Count>
                {bought.length}
                <ScreenReaderOnly as="span">개</ScreenReaderOnly>
              </Count>
              <ChevronDown size={18} aria-hidden="true" />
            </FoldButton>
            {bought.length > 0 && clearState !== "confirm" && (
              <ClearButton
                ref={clearButtonRef}
                type="button"
                // 체크 요청이 남아 있으면 무엇이 지워질지 바뀔 수 있어 끝난 뒤에 누르게 한다.
                aria-disabled={clearState === "clearing" || pendingIds.length > 0 || undefined}
                onClick={() => {
                  if (clearState === "clearing" || pendingIds.length > 0) return;
                  setClearError("");
                  setClearState("confirm");
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                {clearState === "clearing" ? "비우는 중..." : "산 것 비우기"}
              </ClearButton>
            )}
          </BoughtBar>
          {bought.length > 0 && clearState === "confirm" && (
            <ClearConfirm role="group" aria-label="산 것 비우기 확인">
              <span>산 것 {bought.length}개를 장보기 목록에서 모두 뺄까요?</span>
              <ClearButtons>
                <ConfirmButton type="button" $primary onClick={handleClearChecked}>
                  모두 빼기
                </ConfirmButton>
                <ConfirmButton
                  type="button"
                  autoFocus
                  onClick={() => {
                    setClearState("idle");
                    // 확인 줄이 사라져 포커스를 잃으므로 다시 나타난 산 것 비우기 버튼으로 돌려놓는다.
                    requestAnimationFrame(() => clearButtonRef.current?.focus({ preventScroll: true }));
                  }}
                >
                  취소
                </ConfirmButton>
              </ClearButtons>
            </ClearConfirm>
          )}
          {clearError && <ClearError role="alert">{clearError}</ClearError>}
          {isBoughtOpen && (
            <div id={boughtListId}>
              <ShoppingSection
                items={bought}
                emptyText="체크한 재료가 여기로 옮겨져요"
                pendingIds={pendingIds}
                itemErrors={itemErrors}
                checkboxRefs={checkboxRefs}
                muted
                onToggle={handleToggle}
                onRemove={handleRemove}
                onRename={handleRename}
              />
            </div>
          )}
        </ListPanel>

        <SidePanel aria-label="다음 구매">
          {/* 냉장고가 바뀌면 key로 새로 그려, 이전 냉장고의 일정과 늦게 온 응답이 남지 않게 한다. */}
          <PurchaseCalendar
            key={page.fridge.id}
            fridgeId={page.fridge.id}
            toBuyNames={toBuy.map((item) => item.name)}
            onAdd={handleAdd}
            onAddToList={handleAddMany}
          />
        </SidePanel>
      </Board>
    );
  };

  // 산 것은 시세를 보여 주지 않으므로, 살 것 중 시세가 있는 재료가 있을 때만 안내를 한 번 보여 준다.
  const hasMarketPrice = toBuy.some((item) => item.marketPrice !== null);

  return (
    <Wrapper>
      <TitleRow>
        <h1>장보기 목록</h1>
        {page.status === "success" && <ShoppingDayCard />}
      </TitleRow>

      {notice && (
        <Notice role="status">
          <span>{notice}</span>
          <NoticeClose type="button" aria-label="안내 닫기" onClick={() => setNotice("")}>
            <X size={16} aria-hidden="true" />
          </NoticeClose>
        </Notice>
      )}

      {renderContent()}

      <ScreenReaderOnly role="status">{announcement}</ScreenReaderOnly>
    </Wrapper>
  );
}

export default ShoppingListPage;

const pulse = keyframes`
  from { opacity: 1; }
  to { opacity: 0.5; }
`;

const Wrapper = styled.section`
  max-width: 1120px;
  margin: 0 auto;
  display: grid;
  gap: 24px;
`;

// 제목은 색 상자 없이 흰 바탕 위 글자로 두고, 장보는 날은 같은 줄 오른쪽에 둔다.
const TitleRow = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;

  h1 {
    font-size: 28px;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: -0.6px;
  }
`;

const Notice = styled.div`
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 8px 8px 8px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  line-height: 1.5;
  word-break: keep-all;
`;

const NoticeClose = styled.button`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--border);
    color: var(--text);
  }
`;

// 목록 패널이 남는 폭을 모두 쓰고 오른쪽 패널은 340px를 지킨다. 둘이 나란히 서기 좁으면 오른쪽 패널이 아래로 내려간다.
const Board = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 24px;

  @media (max-width: 760px) {
    gap: 16px;
  }
`;

const panelStyle = `
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
`;

const ListPanel = styled.section`
  ${panelStyle}
  flex: 999 1 480px;
  padding: 8px 0;
`;

const SidePanel = styled.aside`
  ${panelStyle}
  flex: 1 1 340px;
  padding: 8px 0 20px;
`;

const PanelHeader = styled.div`
  padding: 16px 24px 12px;
  display: flex;
  align-items: baseline;
  gap: 8px;

  h2 {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }

  > span {
    font-size: 20px;
  }

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

const Count = styled.span`
  font-weight: 700;
  color: var(--text-subtle);
`;

const AddArea = styled.div`
  padding: 0 24px 8px;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

const PriceNote = styled.p`
  padding: 4px 24px 12px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-subtle);
  word-break: keep-all;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

// 접기 버튼 오른쪽에 산 것 비우기를 보조 버튼으로 둔다.
const BoughtBar = styled.div`
  margin-top: 8px;
  border-top: 1px solid var(--border);
  padding: 12px 16px 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  @media (max-width: 760px) {
    padding-inline: 8px;
  }
`;

const FoldButton = styled.button<{ $open: boolean }>`
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;

  svg {
    color: var(--text-subtle);
    transform: rotate(${(props) => (props.$open ? "180deg" : "0deg")});
  }

  &:hover {
    background: var(--surface-soft);
  }
`;

const ClearButton = styled.button`
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text-muted);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.45;
  }
`;

// 위 안내 줄(Notice)과 같은 옅은 바탕으로, 무엇을 지울지 한 번 더 묻는다.
const ClearConfirm = styled.div`
  margin: 4px 16px 8px;
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 8px 8px 8px 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;

  > span {
    font-size: 14px;
    line-height: 1.5;
    word-break: keep-all;
  }

  @media (max-width: 760px) {
    margin-inline: 8px;
  }
`;

const ClearButtons = styled.div`
  display: flex;
  gap: 6px;
`;

const ConfirmButton = styled.button<{ $primary?: boolean }>`
  height: 36px;
  border: 1px solid ${(props) => (props.$primary ? "var(--primary)" : "var(--border)")};
  border-radius: 9999px;
  background: ${(props) => (props.$primary ? "var(--primary)" : "var(--surface)")};
  color: ${(props) => (props.$primary ? "var(--on-primary)" : "var(--text)")};
  padding: 0 14px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
`;

const ClearError = styled.p`
  padding: 0 24px 8px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  word-break: keep-all;

  @media (max-width: 760px) {
    padding-inline: 16px;
  }
`;

// 오류·빈 상태는 회색 상자 대신 흰 패널 안에 글자 한 줄과 행동 버튼만 둔다.
const StatusPanel = styled.div`
  ${panelStyle}
  padding: 24px;
  display: grid;
  justify-items: start;
  gap: 8px;

  strong {
    font-size: 18px;
    font-weight: 700;
    word-break: keep-all;
  }

  p {
    max-width: 540px;
    font-size: 15px;
    line-height: 1.55;
    color: var(--text-muted);
    word-break: keep-all;
  }

  @media (max-width: 760px) {
    padding: 20px 16px;
  }
`;

const OutlineButton = styled.button`
  margin-top: 8px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 20px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
`;

// 불러오는 동안 두 패널 자리를 같은 크기로 잡아 두어 다 불러온 뒤 화면이 덜 흔들리게 한다.
const skeletonStyle = `
  min-width: 0;
  border-radius: 16px;
  background: var(--surface-soft);
`;

const ListSkeleton = styled.div`
  ${skeletonStyle}
  flex: 999 1 480px;
  height: 420px;
  animation: ${pulse} 0.9s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const SideSkeleton = styled.div`
  ${skeletonStyle}
  flex: 1 1 340px;
  height: 520px;
  animation: ${pulse} 0.9s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const ScreenReaderOnly = styled.p`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
