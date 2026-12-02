/*
 * 내 냉장고 화면이다.
 * 좌우 화살표로 냉장실·냉동실·실온을 넘겨 보며, 지금 보는 구역은 주소(?zone=)에 남겨 새로고침해도 유지한다.
 * 헤더에서 고른 냉장고의 재료를 불러오고, 재료를 누르면 수정 모달을 연다. 저장·삭제는 서버에 반영된 뒤에 화면에 반영한다.
 * 재료를 끌어서 다른 칸이나 같은 칸의 다른 자리로 옮기고, 장본 음식 패널의 음식을 끌어다 냉장고에 넣는다.
 * 끄는 동안 좌우 화살표 위에 잠시 머무르면 옆 구역으로 넘어가서, 냉장실·냉동실·실온 어디로든 옮길 수 있다.
 * 옮긴 재료는 화면에 먼저 보여 주고 저장에 실패하면 원래 자리로 되돌린다. 저장을 기다리는 동안에는 다시 끌지 못하게 막는다.
 * 다른 칸·구역으로 옮기면 어디로 갔는지와 함께 되돌리기 버튼을 잠시 보여 준다. 재료 수정 창에서도 보관 위치를 골라 옮길 수 있다.
 * 영수증 사진을 고르면 AI가 읽은 재료를 모달로 보여 주고, 확인한 재료를 냉장고에 한꺼번에 넣는다.
 * 유통기한 지난 재료는 모든 구역에서 모아 확인 모달을 거쳐 한 번에 지운다.
 * 속한 냉장고가 하나도 없으면 새 냉장고를 만들 수 있다.
 */
import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type ScreenReaderInstructions,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { ChartPie, ChevronLeft, ChevronRight, Plus, ReceiptText, ShoppingBag, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import {
  addFridgeItems,
  changeFridgeItemPosition,
  createFridge,
  deleteFridgeItem,
  deleteFridgeItems,
  getFridgeItems,
  getMyFridge,
  MAX_BULK_DELETE_ITEMS,
  updateFridgeItem,
  type FridgeItemBulkCreateItem,
} from "../../api/fridge";
import {
  getPurchasedItems,
  movePurchasedItem,
  updatePurchasedItemExpiry,
  type PurchasedItem,
} from "../../api/purchasedItem";
import FridgeNameModal from "../Share/FridgeNameModal";
import { useAuthStore } from "../../store/authStore";
import { useFridgeStore } from "../../store/fridgeStore";
import ExpiredDeleteModal, { STALE_NOT_RELOADED } from "./ExpiredDeleteModal";
import FridgeBoard, { DOOR_SLOT_COUNT } from "./FridgeBoard";
import FridgeNutritionModal from "./FridgeNutritionModal";
import IngredientEditModal, { type IngredientEditValues, type IngredientPlace } from "./IngredientEditModal";
import IngredientItem from "./IngredientItem";
import PurchasedItemPanel, { type PurchasedListState } from "./PurchasedItemPanel";
import ReceiptScanModal, { ReceiptFileInput } from "./ReceiptScanModal";
import {
  emptyFridgeContents,
  findExpiredIngredients,
  findInContents,
  findIngredient,
  insertIntoZone,
  moveIngredientTo,
  parseDragId,
  sectionType,
  storageZone,
  toFridgeContents,
  toIngredient,
  zoneNavDropId,
  zoneStorage,
  type ItemLocation,
  type ZoneLocation,
} from "./fridgeLayout";
import type { FridgeContents, FridgeIngredient, SectionId, ZoneId, ZoneIngredients } from "./fridgeTypes";
import { adjacentZone, isZoneId, zoneMeta, zoneOrder, type ZoneDirection } from "./fridgeZones";
import { startReceiptScan, type ReceiptScan } from "./receiptScan";
import { playSound } from "../../sound/soundEffects";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  // 속한 냉장고가 하나도 없다. 새 냉장고를 만들거나 헤더에서 초대 코드로 참여할 수 있다.
  | { status: "empty" }
  | { status: "success"; fridgeId: number };
type SlideDirection = ZoneDirection;
// 끌고 있는 것. DragOverlay가 손가락·마우스를 따라다니는 카드로 그린다.
type ActiveDrag = { kind: "fridge-item"; ingredient: FridgeIngredient } | { kind: "purchased"; item: PurchasedItem };
// 되돌리기를 누르면 이 재료를 옮기기 전 자리(from)로 다시 옮긴다.
type UndoMove = { ingredientId: number; from: ZoneLocation };

const DOOR_FULL_MESSAGE = `문칸에는 ${DOOR_SLOT_COUNT}개까지 넣을 수 있어요. 다른 재료를 먼저 옮겨 주세요.`;
// 재료를 끈 채로 화살표 위에 이만큼 머무르면 옆 구역으로 넘어간다.
const ZONE_SWITCH_DELAY_MS = 700;
// 안내는 다음 동작까지 남지 않도록 이만큼 지나면 지운다.
const NOTICE_VISIBLE_MS = 5000;
// 되돌리기 버튼은 키보드로 찾아가 누를 시간을 주려고 조금 더 오래 둔다.
const UNDO_VISIBLE_MS = 8000;
const zoneWithParticle: Record<ZoneId, string> = { fridge: "냉장실로", freezer: "냉동실로", pantry: "실온으로" };
const sectionWithParticle: Record<SectionId, string> = {
  shelf: "선반으로",
  leftDoor: "왼쪽 문칸으로",
  rightDoor: "오른쪽 문칸으로",
};

// 다른 구역 선반이면 구역 이름만, 다른 구역 문칸이면 구역과 칸 이름을, 같은 구역이면 칸 이름만 쓴다.
function describeDestination(from: ZoneLocation, to: ZoneLocation) {
  if (from.zoneId === to.zoneId) return sectionWithParticle[to.location.sectionId];
  if (to.location.sectionId === "shelf") return zoneWithParticle[to.zoneId];
  return `${zoneMeta[to.zoneId].title} ${sectionWithParticle[to.location.sectionId]}`;
}
// 구역 바로 가기 줄은 좁은 화면에서도 한 줄에 들어가도록 짧은 이름을 쓴다.
const zoneShortTitle: Record<ZoneId, string> = { fridge: "냉장", freezer: "냉동", pantry: "실온" };

function countZoneItems(zone: ZoneIngredients) {
  return zone.shelf.length + zone.leftDoor.length + zone.rightDoor.length;
}

// 카드는 칸 안에 들어 있어 포인터 아래에 칸과 재료가 함께 잡힌다.
// 재료가 잡히면 그 재료 자리에 놓고, 빈 곳이면 그 칸 맨 뒤에 놓는다. 냉장고 밖에서 놓으면 아무것도 하지 않는다.
const detectCollision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const itemHit = hits.find((hit) => parseDragId(hit.id)?.kind === "fridge-item");
  return itemHit ? [itemHit] : hits.slice(0, 1);
};

// 키보드로는 끌지 않고 카드를 눌러 수정 모달을 열기 때문에, 마우스·터치로 끌 때 화면 읽기 프로그램에 알릴 문구만 둔다.
const announcements: Announcements = {
  onDragStart: () => "재료를 들었어요.",
  onDragOver: () => undefined,
  onDragEnd: ({ over }) => (over ? "재료를 놓았어요." : "냉장고 밖에 놓아서 옮기지 않았어요."),
  onDragCancel: () => "옮기기를 취소했어요.",
};

// 재료 카드에 붙는 안내 글이다. 기본 안내는 영어이고 키보드로 끄는 방법을 알려 주지만, 여기서는 키보드로 끌지 않는다.
const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    "재료는 마우스로 끌거나 화면을 길게 눌러 옮길 수 있어요. 냉장고 재료를 누르면 수정 창이 열리고, 수정 창의 보관 위치에서도 옮길 수 있어요.",
};

function getLoadErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.code === NETWORK_ERROR) return error.message;
  return "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.";
}

function getSaveErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.code === NETWORK_ERROR) return error.message;
  return fallback;
}

// 그사이 다른 멤버가 고치거나 지운 재료라 다시 시도해도 같은 결과라서, 냉장고를 새로 불러와야 하는 오류다.
function isStaleItemError(error: unknown) {
  return (
    error instanceof ApiError && (error.code === "CONCURRENT_MODIFICATION" || error.code === "FRIDGE_ITEM_NOT_FOUND")
  );
}

// 재료가 어느 구역·칸에 있든 id로 찾아 next로 바꾸고, next가 null이면 뺀다.
function replaceIngredient(contents: FridgeContents, id: number, next: FridgeIngredient | null): FridgeContents {
  const update = (items: FridgeIngredient[]) =>
    items.flatMap((item) => (item.id !== id ? [item] : next ? [next] : []));
  const updateZone = (zone: ZoneIngredients): ZoneIngredients => ({
    shelf: update(zone.shelf),
    leftDoor: update(zone.leftDoor),
    rightDoor: update(zone.rightDoor),
  });
  return {
    fridge: updateZone(contents.fridge),
    freezer: updateZone(contents.freezer),
    pantry: updateZone(contents.pantry),
  };
}

// 서버가 새 재료를 보관 위치의 중앙 칸 맨 뒤에 놓으므로 화면에서도 선반 맨 뒤에 붙인다.
function appendToShelf(contents: FridgeContents, added: { zoneId: ZoneId; ingredient: FridgeIngredient }[]) {
  const next = { ...contents };
  for (const { zoneId, ingredient } of added) {
    next[zoneId] = { ...next[zoneId], shelf: [...next[zoneId].shelf, ingredient] };
  }
  return next;
}

// 놓은 곳이 재료면 그 재료 자리, 칸의 빈 곳이면 그 칸 맨 뒤다.
function resolveDropLocation(zone: ZoneIngredients, overId: UniqueIdentifier): ItemLocation | null {
  const target = parseDragId(overId);
  if (target?.kind === "section") return { sectionId: target.sectionId, index: zone[target.sectionId].length };
  if (target?.kind === "fridge-item") return findIngredient(zone, target.id);
  return null;
}

function isDoorFull(zone: ZoneIngredients, to: ItemLocation, fromSectionId: SectionId | null) {
  return to.sectionId !== "shelf" && to.sectionId !== fromSectionId && zone[to.sectionId].length >= DOOR_SLOT_COUNT;
}

function FridgePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [direction, setDirection] = useState<SlideDirection>("next");
  const [fridgeContents, setFridgeContents] = useState<FridgeContents>(emptyFridgeContents);
  const [selectedIngredient, setSelectedIngredient] = useState<FridgeIngredient | null>(null);
  const [purchased, setPurchased] = useState<PurchasedListState>({ status: "loading" });
  const [purchasedAttempt, setPurchasedAttempt] = useState(0);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isExpiredModalOpen, setIsExpiredModalOpen] = useState(false);
  const [isNutritionOpen, setIsNutritionOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [highlightedSection, setHighlightedSection] = useState<SectionId | null>(null);
  // 끌고 있는 재료가 올라가 있는 화살표. 머무르는 동안 옆 구역으로 넘기는 타이머를 함께 둔다.
  const [highlightedNav, setHighlightedNav] = useState<ZoneDirection | null>(null);
  const hoveredNavRef = useRef<ZoneDirection | null>(null);
  const zoneSwitchTimerRef = useRef<number | undefined>(undefined);
  // 옮기기·넣기 요청을 기다리는 중이면 true다. 끝날 때까지 다른 재료를 끌지 못하게 막아 요청이 겹치지 않게 한다.
  const [isMoving, setIsMoving] = useState(false);
  // 상태(isMoving)는 다음 렌더에서야 바뀌어서, 그 사이 들어온 두 번째 놓기도 막으려고 바로 바뀌는 값을 함께 둔다.
  const movingRef = useRef(false);
  const [movingPurchasedId, setMovingPurchasedId] = useState<number | null>(null);
  // 고른 영수증 사진을 읽는 요청. null이면 영수증 모달이 닫힌다.
  const [receiptScan, setReceiptScan] = useState<ReceiptScan | null>(null);
  // 영수증으로 넣기와 옮기기·넣기 결과를 알려 준다.
  const [notice, setNotice] = useState("");
  // 안내와 함께 보여 줄 되돌리기. 안내가 바뀌거나 사라지면 함께 없어진다.
  const [undoMove, setUndoMove] = useState<UndoMove | null>(null);
  const noticeTimerRef = useRef<number | undefined>(undefined);
  const zoneTitleRef = useRef<HTMLHeadingElement>(null);
  const removedWhileOpenRef = useRef(false);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // 짧게 누르거나 밀면 화면을 스크롤하고, 길게 눌러야 끌기가 시작되게 한다.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const fridgeId = load.status === "success" ? load.fridgeId : null;

  useEffect(() => {
    let ignore = false;
    const loadContents = async () => {
      try {
        const fridge = await getMyFridge();
        if (ignore) return;
        if (!fridge) {
          setLoad({ status: "empty" });
          return;
        }
        const response = await getFridgeItems(fridge.id);
        if (ignore) return;
        setFridgeContents(toFridgeContents(response));
        setLoad({ status: "success", fridgeId: fridge.id });
      } catch (error) {
        if (!ignore) setLoad({ status: "error", message: getLoadErrorMessage(error) });
      }
    };
    loadContents();
    return () => {
      ignore = true;
    };
  }, [loadAttempt]);

  // 장본 음식은 냉장고에 묶여 있어 냉장고를 받은 뒤 불러온다. 못 불러와도 냉장고 화면은 그대로 쓸 수 있게 따로 둔다.
  useEffect(() => {
    if (fridgeId === null) return;
    let ignore = false;
    getPurchasedItems(fridgeId).then(
      (items) => {
        if (!ignore) setPurchased({ status: "success", items });
      },
      () => {
        if (!ignore) setPurchased({ status: "error" });
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridgeId, purchasedAttempt]);

  useEffect(() => () => window.clearInterval(zoneSwitchTimerRef.current), []);
  useEffect(() => () => window.clearTimeout(noticeTimerRef.current), []);

  // 새 안내는 이전 안내를 바꾸고, 같은 문구가 다시 와도 사라지는 시간을 처음부터 다시 센다.
  const showNotice = (message: string, undo: UndoMove | null = null) => {
    window.clearTimeout(noticeTimerRef.current);
    setNotice(message);
    setUndoMove(undo);
    if (message) {
      noticeTimerRef.current = window.setTimeout(
        () => {
          setNotice("");
          setUndoMove(null);
        },
        undo ? UNDO_VISIBLE_MS : NOTICE_VISIBLE_MS,
      );
    }
  };

  // 모달을 연 재료 카드가 지워졌으면 모달이 닫힐 때 포커스를 돌려줄 곳이 없어 구역 제목으로 옮긴다.
  useEffect(() => {
    if (selectedIngredient !== null || isExpiredModalOpen || !removedWhileOpenRef.current) return;
    removedWhileOpenRef.current = false;
    zoneTitleRef.current?.focus();
  }, [selectedIngredient, isExpiredModalOpen]);

  const zoneParam = searchParams.get("zone");
  const zoneId = isZoneId(zoneParam) ? zoneParam : zoneOrder[0];
  const zone = zoneMeta[zoneId];
  const prevZone = zoneMeta[adjacentZone(zoneId, "prev")];
  const nextZone = zoneMeta[adjacentZone(zoneId, "next")];

  const contents = fridgeContents[zoneId];
  const isLoading = load.status === "loading";
  const purchasedItems = purchased.status === "success" ? purchased.items : [];
  const expiredItems = findExpiredIngredients(fridgeContents);
  // API가 한 번에 받는 수까지만 지운다. 더 많으면 남은 재료는 버튼에 그대로 남아 한 번 더 지울 수 있다.
  const expiredTargets = expiredItems.slice(0, MAX_BULK_DELETE_ITEMS);

  const changeZone = (nextDirection: SlideDirection, pickZone: (current: ZoneId) => ZoneId) => {
    setDirection(nextDirection);
    // 구역을 넘길 때마다 방문 기록이 쌓이면 뒤로 가기로 냉장고 화면을 벗어나기 어려워서 주소를 바꿔치기한다.
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        const currentZoneId = params.get("zone");
        const current = isZoneId(currentZoneId) ? currentZoneId : zoneOrder[0];
        params.set("zone", pickZone(current));
        return params;
      },
      { replace: true },
    );
  };

  // 끄는 동안 타이머로도 불러서, 그때 화면에 그려진 구역이 아니라 주소에 있는 지금 구역을 기준으로 넘긴다.
  const moveZone = (nextDirection: SlideDirection) =>
    changeZone(nextDirection, (current) => adjacentZone(current, nextDirection));

  // 바로 가기 줄에서 고른 구역은 줄에 놓인 순서대로, 왼쪽 구역이면 왼쪽에서 오른쪽 구역이면 오른쪽에서 밀려 들어온다.
  const selectZone = (targetZoneId: ZoneId) => {
    if (targetZoneId === zoneId) return;
    const nextDirection = zoneOrder.indexOf(targetZoneId) < zoneOrder.indexOf(zoneId) ? "prev" : "next";
    changeZone(nextDirection, () => targetZoneId);
  };

  const removeIngredient = (id: number) => {
    removedWhileOpenRef.current = true;
    setFridgeContents((prev) => replaceIngredient(prev, id, null));
  };

  // 다른 멤버가 이미 지운 재료면 다시 눌러도 계속 실패하므로, 오류는 모달에 그대로 보여 주고 화면에서도 뺀다.
  const removeIfGone = (id: number, error: unknown) => {
    if (error instanceof ApiError && error.code === "FRIDGE_ITEM_NOT_FOUND") removeIngredient(id);
  };

  // 다른 멤버가 먼저 고친 재료는 가진 버전으로 다시 보내도 계속 거절된다.
  // 냉장고를 다시 받고 모달을 닫아, 최신 내용을 본 뒤 다시 열어 고치게 한다. 다시 받지 못하면 모달에 서버 안내를 그대로 둔다.
  const closeIfChanged = async (id: number, error: unknown) => {
    if (fridgeId === null || !(error instanceof ApiError && error.code === "CONCURRENT_MODIFICATION")) return;
    const next = await refreshContents(fridgeId);
    if (!next) return;
    // 다른 구역으로 옮겨졌으면 모달을 연 카드가 화면에 없어 포커스를 돌려줄 곳이 없다.
    if (findInContents(next, id)?.zoneId !== zoneId) removedWhileOpenRef.current = true;
    setSelectedIngredient(null);
    showNotice("다른 멤버가 먼저 바꾼 재료라 냉장고를 다시 불러왔어요. 확인하고 다시 시도해 주세요.");
  };

  // 실패하면 모달이 오류를 보여 주고, 화면은 서버에 반영된 뒤에만 바꾸므로 되돌릴 것이 없다.
  const handleSave = async (ingredient: FridgeIngredient, values: IngredientEditValues) => {
    try {
      // 모달의 빈 값은 서버에 null로 보내 아이콘·유통기한을 지운다.
      const updated = await updateFridgeItem(ingredient.id, {
        name: values.name,
        emoji: values.emoji || null,
        expiresAt: values.expiresAt || null,
        version: ingredient.version,
      });
      setFridgeContents((prev) => replaceIngredient(prev, ingredient.id, toIngredient(updated)));
    } catch (error) {
      removeIfGone(ingredient.id, error);
      await closeIfChanged(ingredient.id, error);
      throw error;
    }
  };

  const handleDelete = async (ingredient: FridgeIngredient) => {
    try {
      await deleteFridgeItem(ingredient.id, ingredient.version);
      removeIngredient(ingredient.id);
    } catch (error) {
      removeIfGone(ingredient.id, error);
      await closeIfChanged(ingredient.id, error);
      throw error;
    }
  };

  const handleRetry = () => {
    if (isLoading) return;
    setLoad({ status: "loading" });
    setLoadAttempt((prev) => prev + 1);
  };

  // 만든 냉장고를 헤더 목록에 바로 넣고 골라 둔 뒤 그 냉장고로 다시 불러온다. 실패하면 모달이 오류를 보여 주도록 그대로 던진다.
  const handleCreateFridge = async (name: string) => {
    const requestSession = useAuthStore.getState().sessionId;
    try {
      const fridge = await createFridge(name);
      // 기다리는 사이 다른 계정으로 바뀌었으면 이전 계정의 냉장고를 지금 계정의 목록에 넣지 않는다.
      if (useAuthStore.getState().sessionId !== requestSession) throw new Error("로그인한 계정이 바뀌었어요.");
      const { addFridge, selectFridge } = useFridgeStore.getState();
      addFridge(fridge);
      selectFridge(fridge.id);
    } catch (error) {
      // 다른 기기에서 그사이 냉장고를 만들거나 참여했으면 헤더 목록에 없을 수 있어 서버 목록을 다시 받는다.
      if (error instanceof ApiError && error.code === "FRIDGE_ALREADY_EXISTS") useFridgeStore.getState().loadFridges();
      throw error;
    }
    setLoad({ status: "loading" });
    setLoadAttempt((prev) => prev + 1);
  };

  // 실패하면 모달이 오류를 보여 주도록 다시 던진다. 서버는 하나라도 못 지우면 아무것도 지우지 않아 되돌릴 것이 없다.
  const handleExpiredDelete = async () => {
    if (fridgeId === null) return;
    movingRef.current = true;
    setIsMoving(true);
    try {
      const deletedItemIds = await deleteFridgeItems(
        fridgeId,
        expiredTargets.map(({ ingredient }) => ({ fridgeItemId: ingredient.id, version: ingredient.version })),
      );
      // 재료가 모두 지워지면 버튼이 비활성화되어 포커스를 돌려줄 곳이 없다.
      removedWhileOpenRef.current = true;
      setFridgeContents((prev) => deletedItemIds.reduce((next, id) => replaceIngredient(next, id, null), prev));
      showNotice(`유통기한 지난 재료 ${deletedItemIds.length}개를 지웠어요.`);
    } catch (error) {
      // 다시 받지 못했으면 모달이 "다시 불러왔어요"라고 하지 않도록 다른 오류로 알린다.
      if (isStaleItemError(error) && (await refreshContents(fridgeId)) === null) {
        throw new ApiError(409, STALE_NOT_RELOADED, "다른 멤버가 먼저 바꾼 재료가 있어요. 새로고침해서 확인해 주세요.");
      }
      throw error;
    } finally {
      movingRef.current = false;
      setIsMoving(false);
    }
  };

  const handlePurchasedRetry = () => {
    setPurchased({ status: "loading" });
    setPurchasedAttempt((prev) => prev + 1);
  };

  // 그사이 다른 멤버가 바꾼 냉장고를 다시 받아 돌려준다. 받지 못하면 지금 화면을 그대로 두고 null을 돌려준다.
  const refreshContents = async (targetFridgeId: number) => {
    try {
      const next = toFridgeContents(await getFridgeItems(targetFridgeId));
      setFridgeContents(next);
      return next;
    } catch {
      // 다음에 화면을 다시 열면 새로 불러온다.
      return null;
    }
  };

  const removePurchasedItem = (id: number) => {
    setPurchased((prev) =>
      prev.status === "success" ? { status: "success", items: prev.items.filter((item) => item.id !== id) } : prev,
    );
  };

  // 서버에 저장한 뒤 받은 장본 음식으로 바꾼다. 그사이 옮겨졌거나 빠진 음식이면 목록에서 지우고 알린다.
  const savePurchasedExpiry = async (item: PurchasedItem, date: string) => {
    try {
      const updated = await updatePurchasedItemExpiry(item.id, date);
      setPurchased((prev) =>
        prev.status === "success"
          ? { status: "success", items: prev.items.map((current) => (current.id === updated.id ? updated : current)) }
          : prev,
      );
    } catch (error) {
      if (!(error instanceof ApiError && error.code === "PURCHASED_ITEM_NOT_FOUND")) throw error;
      removePurchasedItem(item.id);
      showNotice(`${item.name}은(는) 이미 냉장고로 옮겨졌거나 빠진 장본 음식이에요. 목록에서 정리했어요.`);
    }
  };

  // isUndo는 되돌리기로 부른 옮기기다. 성공하면 되돌리기를 다시 띄우지 않고, 실패하면 서버 기준으로 다시 불러온다.
  const moveIngredient = async (targetFridgeId: number, from: ZoneLocation, to: ZoneLocation, isUndo = false) => {
    const sameSection = from.zoneId === to.zoneId && from.location.sectionId === to.location.sectionId;
    const targetSection = fridgeContents[to.zoneId][to.location.sectionId];
    // 같은 칸의 빈 곳에 놓으면 맨 뒤로 옮기는 것이라 마지막 자리로 맞춘다.
    const target: ZoneLocation = sameSection
      ? { ...to, location: { ...to.location, index: Math.min(to.location.index, targetSection.length - 1) } }
      : to;
    if (sameSection && from.location.index === target.location.index) return;
    const fromSectionInTargetZone = from.zoneId === target.zoneId ? from.location.sectionId : null;
    if (isDoorFull(fridgeContents[target.zoneId], target.location, fromSectionInTargetZone)) {
      playSound("error");
      showNotice(DOOR_FULL_MESSAGE);
      return;
    }

    const ingredient = fridgeContents[from.zoneId][from.location.sectionId][from.location.index];
    setFridgeContents((prev) => moveIngredientTo(prev, from, target));
    // 재료는 놓자마자 옮겨 보여 주므로 소리도 바로 내고, 실패하면 오류 소리를 낸다.
    playSound("drop");
    movingRef.current = true;
    setIsMoving(true);
    showNotice("");
    try {
      const updated = await changeFridgeItemPosition(ingredient.id, {
        storage: zoneStorage[target.zoneId],
        section: sectionType[target.location.sectionId],
        index: target.location.index,
        version: ingredient.version,
      });
      setFridgeContents((prev) => replaceIngredient(prev, ingredient.id, toIngredient(updated)));
      // 다른 칸·구역으로 옮기면 어디로 갔는지 알리고 되돌릴 수 있게 한다.
      // 같은 칸 안에서 순서만 바꾼 것은 바로 눈앞에서 보이고 다시 끌면 되돌아가므로 알리지 않는다.
      if (isUndo) {
        showNotice(`${ingredient.name}을(를) 원래 자리로 되돌렸어요.`);
      } else if (!sameSection) {
        showNotice(`${ingredient.name}을(를) ${describeDestination(from, target)} 옮겼어요.`, {
          ingredientId: ingredient.id,
          from,
        });
      }
    } catch (error) {
      playSound("error");
      // 화면에서는 자리가 있었는데 그사이 다른 멤버가 문칸을 채웠다면, 서버 기준으로 다시 받아야 화면이 맞는다.
      const doorFull = error instanceof ApiError && error.code === "FRIDGE_DOOR_FULL";
      // 다시 받은 냉장고가 화면을 덮으므로, 다시 받지 못했을 때만 옮겨 둔 재료를 제자리로 돌린다.
      // 되돌리기는 그사이 화면과 서버가 어긋났을 수 있어 오류 종류와 상관없이 다시 받는다.
      const reloaded =
        (isUndo || doorFull || isStaleItemError(error)) && (await refreshContents(targetFridgeId)) !== null;
      if (reloaded) {
        showNotice(
          isUndo
            ? "되돌리지 못했어요. 냉장고를 다시 불러왔어요."
            : doorFull
              ? "문칸이 가득 차서 옮기지 못했어요. 냉장고를 다시 불러왔어요."
              : "다른 멤버가 먼저 바꾼 재료라 냉장고를 다시 불러왔어요.",
        );
      } else {
        setFridgeContents((prev) => {
          const current = findInContents(prev, ingredient.id);
          return current ? moveIngredientTo(prev, current, from) : prev;
        });
        showNotice(
          isUndo
            ? "되돌리지 못했어요. 새로고침해서 확인해 주세요."
            : doorFull
              ? "문칸이 가득 차서 옮기지 못했어요. 새로고침해서 확인해 주세요."
              : isStaleItemError(error)
                ? "다른 멤버가 먼저 바꾼 재료라 옮기지 못했어요. 새로고침해서 확인해 주세요."
                : getSaveErrorMessage(error, "재료를 옮기지 못했어요. 다시 시도해 주세요."),
        );
      }
    } finally {
      movingRef.current = false;
      setIsMoving(false);
    }
  };

  // 장본 음식은 서버가 냉장고 재료를 만든 뒤에야 id와 버전을 알 수 있어, 응답을 받은 뒤에 화면에 넣는다.
  const putPurchasedItem = async (targetFridgeId: number, item: PurchasedItem, to: ZoneLocation) => {
    if (isDoorFull(fridgeContents[to.zoneId], to.location, null)) {
      playSound("error");
      showNotice(DOOR_FULL_MESSAGE);
      return;
    }
    movingRef.current = true;
    setIsMoving(true);
    setMovingPurchasedId(item.id);
    showNotice("");
    try {
      const created = await movePurchasedItem(item.id, {
        storage: zoneStorage[to.zoneId],
        section: sectionType[to.location.sectionId],
        index: to.location.index,
      });
      setFridgeContents((prev) => ({
        ...prev,
        [to.zoneId]: insertIntoZone(prev[to.zoneId], to.location, toIngredient(created)),
      }));
      removePurchasedItem(item.id);
      playSound("drop");
      showNotice(`${item.name}을(를) ${zoneMeta[to.zoneId].title}에 넣었어요.`);
    } catch (error) {
      playSound("error");
      if (error instanceof ApiError && error.code === "PURCHASED_ITEM_NOT_FOUND") {
        removePurchasedItem(item.id);
        const reloaded = (await refreshContents(targetFridgeId)) !== null;
        showNotice(
          reloaded
            ? "다른 멤버가 먼저 넣었거나 뺀 장본 음식이에요. 냉장고를 다시 불러왔어요."
            : "다른 멤버가 먼저 넣었거나 뺀 장본 음식이에요. 새로고침해서 냉장고를 확인해 주세요.",
        );
      } else {
        showNotice(getSaveErrorMessage(error, `${item.name}을(를) 넣지 못했어요. 다시 시도해 주세요.`));
      }
    } finally {
      movingRef.current = false;
      setIsMoving(false);
      setMovingPurchasedId(null);
    }
  };

  // 되돌리기 버튼은 누르면 사라지므로 포커스를 구역 제목으로 옮긴다. 그사이 빠진 재료면 되돌릴 수 없다고 알린다.
  const handleUndoMove = () => {
    if (!undoMove || fridgeId === null || movingRef.current) return;
    zoneTitleRef.current?.focus();
    const current = findInContents(fridgeContents, undoMove.ingredientId);
    if (!current) {
      showNotice("냉장고에서 빠진 재료라 되돌리지 못했어요.");
      return;
    }
    moveIngredient(fridgeId, current, undoMove.from, true);
  };

  // 수정 창에서 고른 칸의 맨 뒤로 옮긴다. 모달을 연 카드는 다른 칸으로 가면 다시 그려져서 포커스를 구역 제목으로 옮긴다.
  const handleMoveFromModal = (ingredient: FridgeIngredient, to: IngredientPlace) => {
    if (fridgeId === null || movingRef.current) return;
    const from = findInContents(fridgeContents, ingredient.id);
    if (!from) return;
    removedWhileOpenRef.current = true;
    setSelectedIngredient(null);
    moveIngredient(fridgeId, from, {
      zoneId: to.zoneId,
      location: { sectionId: to.sectionId, index: fridgeContents[to.zoneId][to.sectionId].length },
    });
  };

  const handlePutToShelf = (item: PurchasedItem) => {
    if (fridgeId === null || movingRef.current) return;
    putPurchasedItem(fridgeId, item, { zoneId, location: { sectionId: "shelf", index: contents.shelf.length } });
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    const dragged = parseDragId(active.id);
    if (dragged?.kind === "fridge-item") {
      const location = findIngredient(contents, dragged.id);
      if (location) setActiveDrag({ kind: "fridge-item", ingredient: contents[location.sectionId][location.index] });
    } else if (dragged?.kind === "purchased") {
      const item = purchasedItems.find((purchasedItem) => purchasedItem.id === dragged.id);
      if (item) setActiveDrag({ kind: "purchased", item });
    }
  };

  const stopZoneSwitch = () => {
    window.clearInterval(zoneSwitchTimerRef.current);
    zoneSwitchTimerRef.current = undefined;
    hoveredNavRef.current = null;
    setHighlightedNav(null);
  };

  const handleDragOver = ({ over }: DragOverEvent) => {
    const target = over ? parseDragId(over.id) : null;
    if (target?.kind === "zone-nav") {
      setHighlightedSection(null);
      if (hoveredNavRef.current === target.direction) return;
      stopZoneSwitch();
      hoveredNavRef.current = target.direction;
      setHighlightedNav(target.direction);
      // 화살표 위에 머무르는 동안 옆 구역으로 넘기고, 계속 머무르면 그다음 구역으로 넘긴다.
      zoneSwitchTimerRef.current = window.setInterval(() => moveZone(target.direction), ZONE_SWITCH_DELAY_MS);
      return;
    }
    stopZoneSwitch();
    setHighlightedSection(over ? (resolveDropLocation(contents, over.id)?.sectionId ?? null) : null);
  };

  // 화살표에 놓으면 화살표가 가리키는 구역의 선반 맨 뒤, 그 밖에는 지금 보는 구역에서 놓은 자리다.
  const resolveDropTarget = (overId: UniqueIdentifier): ZoneLocation | null => {
    const target = parseDragId(overId);
    if (target?.kind === "zone-nav") {
      const targetZoneId = adjacentZone(zoneId, target.direction);
      return {
        zoneId: targetZoneId,
        location: { sectionId: "shelf", index: fridgeContents[targetZoneId].shelf.length },
      };
    }
    const location = resolveDropLocation(contents, overId);
    return location ? { zoneId, location } : null;
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    stopZoneSwitch();
    setActiveDrag(null);
    setHighlightedSection(null);
    if (!over || fridgeId === null || movingRef.current) return;
    const to = resolveDropTarget(over.id);
    const dragged = parseDragId(active.id);
    if (!to || !dragged) return;

    if (dragged.kind === "fridge-item") {
      // 끄는 동안 다른 구역으로 넘어왔을 수 있어 모든 구역에서 찾는다.
      const from = findInContents(fridgeContents, dragged.id);
      if (from) moveIngredient(fridgeId, from, to);
    } else if (dragged.kind === "purchased") {
      const item = purchasedItems.find((purchasedItem) => purchasedItem.id === dragged.id);
      if (item) putPurchasedItem(fridgeId, item, to);
    }
  };

  const handleDragCancel = () => {
    stopZoneSwitch();
    setActiveDrag(null);
    setHighlightedSection(null);
  };

  const handleReceiptSelect = (file: File) => {
    showNotice("");
    setReceiptScan(startReceiptScan(file));
  };

  // 넣은 재료를 다시 불러오지 않고 응답으로 바로 붙인다.
  const handleReceiptAdd = async (receiptFridgeId: number, items: FridgeItemBulkCreateItem[]) => {
    const added = await addFridgeItems(receiptFridgeId, items);
    // 응답은 보낸 순서대로 오므로 같은 자리의 보관 위치로 구역을 정한다.
    setFridgeContents((prev) =>
      appendToShelf(
        prev,
        added.map((item, index) => ({ zoneId: storageZone[items[index].storage], ingredient: toIngredient(item) })),
      ),
    );
    showNotice(`${added.length}개를 냉장고에 넣었어요.`);
  };

  const dragPreview: FridgeIngredient | null =
    activeDrag?.kind === "fridge-item"
      ? activeDrag.ingredient
      : activeDrag?.kind === "purchased"
        ? { ...activeDrag.item, version: 0 }
        : null;

  return (
    <Wrapper>
      {/* 구역을 넘기는 화살표도 재료를 놓을 수 있는 곳이라 페이저까지 끌기 영역에 넣는다. */}
      <DndContext
        sensors={sensors}
        collisionDetection={detectCollision}
        accessibility={{ announcements, screenReaderInstructions }}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <Pager>
          <ZoneNavButton
            direction="prev"
            targetTitle={prevZone.title}
            highlighted={highlightedNav === "prev"}
            onClick={() => moveZone("prev")}
          />
          <ZoneCenter>
            <ZoneHeading aria-live="polite">
              <ZoneTitle ref={zoneTitleRef} tabIndex={-1}>
                {zone.title}
              </ZoneTitle>
              {/* 끄는 동안에는 바로 가기를 누를 수 없어, 그 자리에 옆 구역으로 넘기는 방법을 알려 준다. */}
              {activeDrag && <DragHint>화살표 위에 잠시 머무르면 옆 구역으로 넘어가요</DragHint>}
            </ZoneHeading>
            {/* 재료 수가 바뀔 때마다 읽어 주지 않도록 구역 이름 알림 영역 밖에 둔다. */}
            {!activeDrag && (
            <ZoneShortcuts role="group" aria-label="구역 바로 가기">
              {zoneOrder.map((id) => {
                const count = load.status === "success" ? countZoneItems(fridgeContents[id]) : null;
                return (
                  <ZoneShortcut
                    key={id}
                    type="button"
                    aria-pressed={id === zoneId}
                    aria-label={
                      count === null ? `${zoneMeta[id].title} 보기` : `${zoneMeta[id].title} 재료 ${count}개 보기`
                    }
                    onClick={() => selectZone(id)}
                    $current={id === zoneId}
                  >
                    <ZoneDot aria-hidden="true" $tone={zoneMeta[id].tone} />
                    {zoneShortTitle[id]}
                    {count !== null && <ZoneCount>{count}</ZoneCount>}
                  </ZoneShortcut>
                );
              })}
            </ZoneShortcuts>
            )}
          </ZoneCenter>
          <ZoneNavButton
            direction="next"
            targetTitle={nextZone.title}
            highlighted={highlightedNav === "next"}
            onClick={() => moveZone("next")}
          />
        </Pager>

        {/* 왼쪽은 재료를 넣는 일, 오른쪽은 냉장고를 살피고 정리하는 일로 나눈다. */}
        <Toolbar>
          <ToolbarGroup>
            {/* 이 화면에는 재료를 직접 적어 넣는 칸이 없어, 아무 재료나 골라 냉장고에 넣는 식재료 도감으로 보낸다. */}
            <AddIngredientLink to="/library">
              <Plus size={18} aria-hidden="true" />
              재료 추가
            </AddIngredientLink>
            <ButtonSet role="group" aria-label="다른 방법으로 넣기">
              {load.status === "success" && (
                <SetButton type="button" aria-expanded={isPanelOpen} onClick={() => setIsPanelOpen((prev) => !prev)}>
                  <ShoppingBag size={17} aria-hidden="true" />
                  장본 음식
                  {purchasedItems.length > 0 && (
                    <Count aria-label={`${purchasedItems.length}개`}>{purchasedItems.length}</Count>
                  )}
                </SetButton>
              )}
              <SetButton type="button" onClick={() => receiptInputRef.current?.click()}>
                <ReceiptText size={17} aria-hidden="true" />
                영수증
              </SetButton>
            </ButtonSet>
          </ToolbarGroup>
          {load.status === "success" && (
            <ToolbarGroup>
              {/* 지울 재료가 있을 때만 보여, 평소에는 누를 일 없는 버튼이 줄을 차지하지 않게 한다. */}
              {expiredItems.length > 0 && (
                <CleanupButton
                  type="button"
                  aria-label={`유통기한 지난 재료 ${expiredItems.length}개 삭제`}
                  disabled={isMoving}
                  onClick={() => setIsExpiredModalOpen(true)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                  지난 재료 {expiredItems.length}개 비우기
                </CleanupButton>
              )}
              <ToolbarButton type="button" onClick={() => setIsNutritionOpen(true)}>
                <ChartPie size={17} aria-hidden="true" />
                영양 균형
              </ToolbarButton>
            </ToolbarGroup>
          )}
          {/* 되돌리기 버튼도 안내 줄 안에 두어, 화면 읽기 프로그램이 안내와 함께 읽고 바로 다음 Tab으로 갈 수 있게 한다. */}
          <Notice role="status">
            {notice}
            {notice && undoMove && (
              <UndoButton type="button" onClick={handleUndoMove} disabled={isMoving}>
                되돌리기
              </UndoButton>
            )}
          </Notice>
          <ReceiptFileInput ref={receiptInputRef} onSelect={handleReceiptSelect} />
        </Toolbar>

        {load.status === "error" ? (
          <StatusBox role="alert">
            <strong>냉장고 재료를 불러오지 못했어요.</strong>
            <p>{load.message}</p>
            <RetryButton type="button" onClick={handleRetry}>
              다시 시도
            </RetryButton>
          </StatusBox>
        ) : load.status === "empty" ? (
          <StatusBox>
            <strong>연결된 냉장고가 없어요.</strong>
            <p>새 냉장고를 만들거나, 헤더 오른쪽 냉장고 버튼에서 받은 초대 코드로 참여할 수 있어요.</p>
            <RetryButton type="button" onClick={() => setIsCreateOpen(true)}>
              새 냉장고 만들기
            </RetryButton>
          </StatusBox>
        ) : (
          <BoardLayout $panelOpen={isPanelOpen}>
            {/* 구역이 바뀔 때마다 key가 바뀌어 슬라이드 애니메이션이 다시 재생된다. */}
            <SlidingStage key={zoneId} $direction={direction}>
              <FridgeBoard
                zone={zone}
                contents={contents}
                loading={isLoading}
                dragDisabled={isMoving}
                highlightedSection={highlightedSection}
                onSelectIngredient={setSelectedIngredient}
              />
            </SlidingStage>
            {isPanelOpen && (
              <PurchasedItemPanel
                state={purchased}
                zoneTitle={zone.title}
                disabled={isMoving}
                movingId={movingPurchasedId}
                onExpirySave={savePurchasedExpiry}
                onPut={handlePutToShelf}
                onRetry={handlePurchasedRetry}
                onClose={() => setIsPanelOpen(false)}
              />
            )}
          </BoardLayout>
        )}

        <DragOverlay>
          {dragPreview && (
            <OverlayCard aria-hidden="true">
              <IngredientItem ingredient={dragPreview} variant="shelf" onSelect={() => undefined} animated={false} />
            </OverlayCard>
          )}
        </DragOverlay>
      </DndContext>

      <ExpiredDeleteModal
        open={isExpiredModalOpen}
        items={expiredTargets}
        onClose={() => setIsExpiredModalOpen(false)}
        onDelete={handleExpiredDelete}
      />

      <FridgeNutritionModal
        open={isNutritionOpen}
        fridgeId={fridgeId}
        initialZone={zoneId}
        onClose={() => setIsNutritionOpen(false)}
      />

      <IngredientEditModal
        ingredient={selectedIngredient}
        onClose={() => setSelectedIngredient(null)}
        onSave={handleSave}
        onDelete={handleDelete}
        contents={fridgeContents}
        moveDisabled={isMoving}
        onMove={handleMoveFromModal}
      />

      <FridgeNameModal
        open={isCreateOpen}
        title="새 냉장고 만들기"
        initialName=""
        submitLabel="만들기"
        busyLabel="만드는 중..."
        fallbackError="냉장고를 만들지 못했어요. 잠시 후 다시 시도해 주세요."
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateFridge}
      />

      <ReceiptScanModal
        scan={receiptScan}
        onPickFile={handleReceiptSelect}
        onClose={() => setReceiptScan(null)}
        onAdd={handleReceiptAdd}
      />
    </Wrapper>
  );
}

export default FridgePage;

type ZoneNavButtonProps = {
  direction: ZoneDirection;
  targetTitle: string;
  // 끌고 있는 재료가 이 화살표 위에 있으면 강조한다.
  highlighted: boolean;
  onClick: () => void;
};

// 구역을 넘기는 화살표다. 재료를 끈 채로 위에 머무르면 옆 구역으로 넘어가고, 위에 놓으면 그 구역 선반 맨 뒤로 옮긴다.
function ZoneNavButton({ direction, targetTitle, highlighted, onClick }: ZoneNavButtonProps) {
  const { setNodeRef } = useDroppable({ id: zoneNavDropId(direction) });
  const Icon = direction === "prev" ? ChevronLeft : ChevronRight;

  return (
    <ArrowButton
      ref={setNodeRef}
      type="button"
      aria-label={`${direction === "prev" ? "이전" : "다음"} 구역, ${targetTitle} 보기`}
      onClick={onClick}
      $highlighted={highlighted}
    >
      <Icon size={28} aria-hidden="true" />
    </ArrowButton>
  );
}

const slideFromPrev = keyframes`
  from { opacity: 0; transform: translateX(-16px); }
  to { opacity: 1; transform: translateX(0); }
`;

const slideFromNext = keyframes`
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
`;

const Wrapper = styled.section`
  display: grid;
  justify-items: center;
  gap: 24px;

  @media (max-width: 760px) {
    gap: 16px;
  }
`;

// 냉장고 보드(FridgeBoard)와 같은 최대 폭으로 맞춘다.
const Pager = styled.div`
  width: min(1240px, 100%);
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 48px;
  align-items: center;
  gap: 8px;
`;

const ArrowButton = styled.button<{ $highlighted: boolean }>`
  width: 48px;
  height: 48px;
  border: ${(props) => (props.$highlighted ? "2px dashed var(--text)" : "0")};
  border-radius: 999px;
  background: ${(props) => (props.$highlighted ? "var(--block-lime)" : "var(--surface-soft)")};
  display: grid;
  place-items: center;
  cursor: pointer;
`;

const Toolbar = styled.div`
  width: min(1240px, 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
`;

const ToolbarGroup = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

// 안내는 버튼 줄 아래 한 줄을 따로 써서, 문구가 뜨고 사라져도 버튼이 다음 줄로 밀리지 않게 한다.
const Notice = styled.p`
  flex-basis: 100%;
  text-align: right;
  font-size: 14px;
  font-weight: 480;
  word-break: keep-all;

  &:empty {
    display: none;
  }
`;

// 안내 문장 뒤에 붙는 작은 글자 버튼. 주요 버튼(재료 추가)과 겹치지 않게 밑줄 글자로만 둔다.
const UndoButton = styled.button`
  margin-left: 4px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  padding: 4px 8px;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
`;

// 주요 버튼은 재료 추가 하나만 채워 칠하고, 나머지 버튼은 옅은 테두리로 둔다.
const AddIngredientLink = styled(Link)`
  min-height: 44px;
  border: 1px solid var(--primary);
  border-radius: 50px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 10px 20px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.1px;
  text-decoration: none;

  &:hover {
    background: color-mix(in srgb, var(--primary) 86%, var(--bg));
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  @media (max-width: 760px) {
    padding: 10px 16px;
    font-size: 14px;
  }
`;

// 재료를 넣는 다른 방법은 한 테두리 안에 붙여 묶고, 사이에 얇은 줄을 긋는다.
const ButtonSet = styled.div`
  min-height: 44px;
  border: 1px solid var(--border);
  border-radius: 50px;
  background: var(--surface);
  display: inline-flex;
  align-items: stretch;
  overflow: hidden;
`;

const SetButton = styled.button`
  border: 0;
  background: transparent;
  color: var(--text);
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 480;
  cursor: pointer;

  & + & {
    border-left: 1px solid var(--border);
  }

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline-offset: -3px;
  }

  @media (max-width: 760px) {
    padding: 0 12px;
    font-size: 14px;
  }
`;

const ToolbarButton = styled.button`
  min-height: 44px;
  border: 1px solid var(--border);
  border-radius: 50px;
  background: var(--surface);
  color: var(--text);
  padding: 10px 18px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 480;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
`;

// 유통기한이 지난 재료가 있다는 알림을 겸해 옅은 빨강으로 칠한다.
const CleanupButton = styled(ToolbarButton)`
  border-color: transparent;
  background: color-mix(in srgb, var(--danger) 10%, var(--surface));
  color: var(--danger);
  font-weight: 540;

  &:hover:not(:disabled) {
    background: color-mix(in srgb, var(--danger) 16%, var(--surface));
  }
`;

const ZoneCenter = styled.div`
  min-width: 0;
  display: grid;
  justify-items: center;
  gap: 14px;
`;

const ZoneHeading = styled.div`
  display: grid;
  justify-items: center;
  gap: 4px;
  text-align: center;
`;

// 세 구역을 한 줄 탭 묶음으로 두고, 보고 있는 구역만 흰 칸으로 띄운다.
const ZoneShortcuts = styled.div`
  border-radius: 999px;
  background: var(--surface-soft);
  padding: 4px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
`;

const ZoneShortcut = styled.button<{ $current: boolean }>`
  height: 34px;
  border: 0;
  border-radius: 999px;
  background: ${(props) => (props.$current ? "var(--surface)" : "transparent")};
  box-shadow: ${(props) => (props.$current ? "var(--shadow-sm)" : "none")};
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${(props) => (props.$current ? "var(--text)" : "var(--text-muted)")};
  font-size: 14px;
  font-weight: ${(props) => (props.$current ? 600 : 480)};
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;

  &:hover {
    color: var(--text);
  }

  @media (max-width: 760px) {
    padding: 0 10px;
  }
`;

const ZoneCount = styled.span`
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
`;

// 다크 테마의 짙은 구역 색도 바탕에 묻히지 않게 구역 테두리와 같은 색으로 두른다.
const ZoneDot = styled.span<{ $tone: string }>`
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border: 1px solid color-mix(in srgb, ${(props) => props.$tone} var(--fridge-frame-mix), var(--text));
  border-radius: 999px;
  background: ${(props) => props.$tone};
`;

const ZoneTitle = styled.h1`
  font-size: clamp(24px, 3vw, 30px);
  font-weight: 700;
  letter-spacing: -0.4px;

  &:focus {
    outline: none;
  }
`;

// 끄는 동안 바로 가기 탭 자리에 보여, 탭 묶음과 같은 높이를 둔다.
const DragHint = styled.p`
  min-height: 42px;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  font-size: 14px;
`;

const SlidingStage = styled.div<{ $direction: SlideDirection }>`
  width: 100%;
  display: grid;
  justify-items: center;
  animation: ${(props) => (props.$direction === "prev" ? slideFromPrev : slideFromNext)} 0.26s ease;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const StatusBox = styled.div`
  width: min(1240px, 100%);
  min-height: 220px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-soft);
  padding: 28px;
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 10px;

  strong {
    font-size: 24px;
    font-weight: 700;
  }

  p {
    max-width: 540px;
    font-size: 15px;
    line-height: 1.55;
  }
`;

const RetryButton = styled.button`
  margin-top: 6px;
  border: 1px solid var(--text);
  border-radius: 50px;
  background: var(--surface);
  padding: 10px 18px;
  font-size: 15px;
  font-weight: 480;
  cursor: pointer;
`;

const Count = styled.span`
  min-width: 22px;
  height: 22px;
  border-radius: 999px;
  background: var(--text);
  color: var(--surface);
  padding: 0 6px;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 480;
`;

// 장본 음식 패널을 열면 넓은 화면에서는 냉장고 오른쪽에, 좁은 화면에서는 냉장고 아래에 놓는다.
const BoardLayout = styled.div<{ $panelOpen: boolean }>`
  width: 100%;
  display: grid;
  grid-template-columns: ${(props) =>
    props.$panelOpen ? "minmax(0, 1fr) minmax(260px, 300px)" : "minmax(0, 1240px)"};
  justify-content: center;
  align-items: start;
  gap: 24px;

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 16px;
  }
`;

// 끌고 있는 카드가 선반 카드와 같은 크기로 보이게 선반 한 줄 높이(FridgeBoard의 ShelfList --row)와 맞춘다.
// 손에 들린 것처럼 살짝 기울이고 그림자를 키운다. 모서리는 선반 카드(IngredientItem)와 같게 둬 그림자가 카드 모양을 따른다.
// 움직임 줄이기를 켠 사용자에게는 기울이지 않는다.
const OverlayCard = styled.div`
  width: 112px;
  height: 112px;
  border-radius: 16px;
  box-shadow: var(--shadow-md);
  transform: rotate(3deg);
  cursor: grabbing;

  @media (prefers-reduced-motion: reduce) {
    transform: none;
  }

  @media (max-width: 760px) {
    width: 72px;
    height: 80px;
  }
`;
