/*
 * 냉장고 본체와 양쪽 문칸을 그리는 보드다.
 * 세이지색 몸체 안에 구역 색 내부를 깊게 파고, 열린 양쪽 문에는 문칸과 금색 손잡이·경첩을 단다.
 * 지금 보고 있는 구역의 색으로 내부를 칠하고, 선반에는 재료 카드를, 문칸에는 정해진 칸 수만큼 재료와 빈 칸을 놓는다.
 * 선반과 문칸은 각각 재료를 끌어다 놓을 수 있는 칸이고, 칸 안에서는 끌어서 순서를 바꾼다.
 * 끌기는 화면(FridgePage)의 DndContext 안에서만 동작하고, 놓은 결과도 화면이 서버에 저장한다.
 */
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import cat from "../../assets/kitchen/cat.webp";
import IngredientItem from "./IngredientItem";
import ZoneAmbience from "./ZoneAmbience";
import { DOOR_SLOT_COUNT, fridgeItemDragId, sectionDropId } from "./fridgeLayout";
import type { FridgeIngredient, SectionId, ZoneIngredients } from "./fridgeTypes";
import type { ZoneMeta } from "./fridgeZones";
import FridgeGarland from "../Christmas/FridgeGarland";
import FridgeSnowCap from "../Christmas/FridgeSnowCap";
import FridgeSparkles from "../Christmas/FridgeSparkles";
import GiftStack from "../Christmas/GiftStack";
import RibbonBow from "../Christmas/RibbonBow";
import { useChristmasStore } from "../../store/christmasStore";

type FridgeBoardProps = {
  zone: ZoneMeta;
  contents: ZoneIngredients;
  loading: boolean;
  showMascot: boolean;
  // 첫 로딩이 1초를 넘겼을 때만 스켈레톤을 그린다. 그 전에는 자리만 비워 둔다.
  showSkeleton: boolean;
  // 옮기기 요청을 기다리는 동안에는 다시 끌지 못하게 막는다.
  dragDisabled: boolean;
  // 끌고 있는 재료가 놓일 칸. 그 칸을 강조해서 어디에 놓일지 보여 준다.
  highlightedSection: SectionId | null;
  onSelectIngredient: (ingredient: FridgeIngredient) => void;
};

type DoorSide = "left" | "right";

const SHELF_SKELETON_COUNT = 6;
// 문 바깥 가장자리에 붙는 둥근 C자 손잡이(왼쪽 문 기준). 양 끝은 문 뒤로 숨는다.
const HANDLE_PATH = "M30 14H23C14 14 10 18 10 27V113C10 122 14 126 23 126H30";

function FridgeBoard({
  zone,
  contents,
  loading,
  showMascot,
  showSkeleton,
  dragDisabled,
  highlightedSection,
  onSelectIngredient,
}: FridgeBoardProps) {
  const isEmpty =
    !loading &&
    contents.shelf.length === 0 &&
    contents.leftDoor.length === 0 &&
    contents.rightDoor.length === 0;
  const { setNodeRef: setShelfRef } = useDroppable({ id: sectionDropId("shelf"), disabled: loading });
  const christmas = useChristmasStore((state) => state.enabled);

  return (
    <Shell $tone={zone.tone} aria-busy={loading}>
      {christmas && <FridgeSparkles />}
      <Door
        side="left"
        items={contents.leftDoor}
        loading={loading}
        showSkeleton={showSkeleton}
        dragDisabled={dragDisabled}
        highlighted={highlightedSection === "leftDoor"}
        onSelectIngredient={onSelectIngredient}
      />

      <Body>
        <Feet aria-hidden="true">
          <Foot />
          <Foot />
        </Feet>
        {christmas && (
          <>
            <GiftsLeft />
            <GiftsRight />
          </>
        )}
        <Cabinet>
          {showMascot && !christmas && <Mascot src={cat} alt="" draggable={false} />}
          {christmas && <FridgeGarland />}
          {christmas && <FridgeSnowCap variant="body" />}
          <Cavity>
            <Lamp aria-hidden="true" />
            <ZoneAmbience zoneId={zone.id} />
            <ShelfArea $highlighted={highlightedSection === "shelf"}>
              <SortableContext
                items={contents.shelf.map((ingredient) => fridgeItemDragId(ingredient.id))}
                strategy={rectSortingStrategy}
              >
                <ShelfList ref={setShelfRef} aria-label={`${zone.title} 선반`}>
                  {loading
                    ? Array.from({ length: SHELF_SKELETON_COUNT }, (_, index) => (
                        <li key={index} aria-hidden="true">
                          <Skeleton $hidden={!showSkeleton} />
                        </li>
                      ))
                    : contents.shelf.map((ingredient) => (
                        <SortableIngredient
                          key={ingredient.id}
                          ingredient={ingredient}
                          variant="shelf"
                          disabled={dragDisabled}
                          onSelect={onSelectIngredient}
                        />
                      ))}
                </ShelfList>
              </SortableContext>
              {isEmpty && <EmptyMessage>{zone.title}에 보관 중인 재료가 없어요.</EmptyMessage>}
            </ShelfArea>
          </Cavity>
        </Cabinet>
      </Body>

      <Door
        side="right"
        items={contents.rightDoor}
        loading={loading}
        showSkeleton={showSkeleton}
        dragDisabled={dragDisabled}
        highlighted={highlightedSection === "rightDoor"}
        onSelectIngredient={onSelectIngredient}
      />
    </Shell>
  );
}

export default FridgeBoard;

type SortableIngredientProps = {
  ingredient: FridgeIngredient;
  variant: "shelf" | "door";
  disabled: boolean;
  onSelect: (ingredient: FridgeIngredient) => void;
};

function SortableIngredient({ ingredient, variant, disabled, onSelect }: SortableIngredientProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: fridgeItemDragId(ingredient.id),
    disabled,
  });

  return (
    // 칸 크기가 다른 재료 사이를 지나도 카드 크기가 바뀌지 않게 이동만 적용한다.
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <IngredientItem
        ingredient={ingredient}
        variant={variant}
        onSelect={onSelect}
        dragListeners={listeners}
        isDragging={isDragging}
      />
    </li>
  );
}

type DoorProps = {
  side: DoorSide;
  items: FridgeIngredient[];
  loading: boolean;
  showSkeleton: boolean;
  dragDisabled: boolean;
  highlighted: boolean;
  onSelectIngredient: (ingredient: FridgeIngredient) => void;
};

function Door({ side, items, loading, showSkeleton, dragDisabled, highlighted, onSelectIngredient }: DoorProps) {
  const sectionId: SectionId = side === "left" ? "leftDoor" : "rightDoor";
  const { setNodeRef } = useDroppable({ id: sectionDropId(sectionId), disabled: loading });
  const emptySlotCount = Math.max(DOOR_SLOT_COUNT - items.length, 0);
  // 문칸 받침은 재료와 따로 그려, 끌어서 순서를 바꾸는 동안 재료만 움직이고 받침은 제자리에 남게 한다.
  const pocketCount = loading ? DOOR_SLOT_COUNT : Math.max(DOOR_SLOT_COUNT, items.length);
  const christmas = useChristmasStore((state) => state.enabled);

  return (
    <DoorPanel $side={side}>
      {christmas && (
        <>
          <FridgeSnowCap variant="door" seed={side === "left" ? 11 : 23} />
          <HandleBow $side={side} />
        </>
      )}
      <Handle $side={side} viewBox="0 0 36 140" aria-hidden="true" focusable="false">
        <path className="shade" d={HANDLE_PATH} />
        <path className="body" d={HANDLE_PATH} />
        <path className="shine" d="M6.5 34V72M12 19.5C13.5 18.3 15.5 17.8 18 17.8" />
      </Handle>
      <DoorLiner $side={side}>
        <Pockets aria-hidden="true">
          {Array.from({ length: pocketCount }, (_, index) => (
            <Pocket key={index} />
          ))}
        </Pockets>
        <SortableContext
          items={items.map((ingredient) => fridgeItemDragId(ingredient.id))}
          strategy={verticalListSortingStrategy}
        >
          <DoorSlots ref={setNodeRef} aria-label={side === "left" ? "왼쪽 문칸" : "오른쪽 문칸"}>
            {loading
              ? Array.from({ length: DOOR_SLOT_COUNT }, (_, index) => (
                  <li key={index} aria-hidden="true">
                    <Skeleton $hidden={!showSkeleton} />
                  </li>
                ))
              : items.map((ingredient) => (
                  <SortableIngredient
                    key={ingredient.id}
                    ingredient={ingredient}
                    variant="door"
                    disabled={dragDisabled}
                    onSelect={onSelectIngredient}
                  />
                ))}
            {!loading &&
              Array.from({ length: emptySlotCount }, (_, index) => (
                <li key={`empty-${index}`} aria-hidden="true">
                  <EmptySlot $highlighted={highlighted} />
                </li>
              ))}
          </DoorSlots>
        </SortableContext>
      </DoorLiner>
    </DoorPanel>
  );
}

const shimmer = keyframes`
  0% { background-position: -160px 0; }
  100% { background-position: 160px 0; }
`;

// 경첩과 다리의 둥근 금속 표면에 세로로 빛이 비친다.
const goldClay = `
  background: linear-gradient(100deg, var(--fridge-gold-shade), var(--fridge-gold-light) 26%,
    var(--fridge-gold) 54%, var(--fridge-gold-shade) 88%, var(--fridge-gold-light));
  box-shadow:
    inset 2px 3px 3px -1px var(--fridge-gold-light),
    inset -2px -4px 4px -1px var(--fridge-gold-shade),
    0 3px 4px var(--fridge-shadow);
`;

// 하위 요소는 구역 색에서 만든 값만 보고 칠한다.
// --zone-cavity는 몸체 안쪽, --zone-tone은 문 안쪽 판(조금 더 밝게), --zone-shade는 안쪽 벽 그늘, --zone-frame은 찬 바람 장식(ZoneAmbience) 색이다.
// --zone-drop은 끌고 있는 재료가 놓일 칸의 바탕이다. 글자색을 조금 섞어 구역 색은 그대로 두고 라이트에서는 짙게, 다크에서는 밝게 띄운다.
// --shelf-height는 선반 높이다. 화면 높이에서 헤더·구역 제목·도구 막대·냉장고 벽과 다리만큼 뺀 만큼 키워 냉장고가 화면을 채우고,
// 낮은 화면(1366×768)에서도 냉장고가 화면 안에 들어오도록 최소 높이를 둔다. 문칸 한 칸의 높이(--slot-row)도 이 값에 맞춰 늘어난다.
// 손잡이가 문 밖으로 튀어나오므로 양옆을 조금 비우고, 아래는 다리와 바닥 그림자 자리를 둔다.
const Shell = styled.section<{ $tone: string }>`
  --zone-tone: color-mix(in srgb, ${(props) => props.$tone} var(--fridge-tone-mix), var(--surface));
  --zone-frame: color-mix(in srgb, ${(props) => props.$tone} var(--fridge-frame-mix), var(--text));
  --zone-cavity: ${(props) => props.$tone};
  --zone-shade: color-mix(in srgb, ${(props) => props.$tone} 40%, var(--fridge-ink));
  --zone-drop: color-mix(in srgb, ${(props) => props.$tone} 86%, var(--text));
  --enamel: linear-gradient(115deg, var(--fridge-body-light), transparent 14%, transparent 65%,
    var(--fridge-body-shade) 100%), var(--fridge-body);
  --liner: linear-gradient(to bottom, var(--fridge-body-shade), transparent 18%,
    var(--fridge-glow) 100%), var(--zone-tone);
  --shelf-height: clamp(342px, calc(100dvh - 500px), 760px);
  --slot-row: max(56px, calc((var(--shelf-height) - 56px) / 5));
  --slot-gap: 10px;

  position: relative;
  isolation: isolate;
  width: min(1240px, 100%);
  display: grid;
  grid-template-columns: minmax(120px, 0.26fr) minmax(0, 1fr) minmax(120px, 0.26fr);
  column-gap: 12px;
  align-items: start;
  padding: 0 16px 36px;

  /* 몸체와 문이 바닥에 드리우는 그림자는 드롭 영역 밖에 둔다. */
  &::before,
  &::after {
    content: "";
    position: absolute;
    z-index: -1;
    left: 24%;
    right: 24%;
    bottom: 6px;
    height: 28px;
    border-radius: 50%;
    background: var(--fridge-shadow);
    filter: blur(14px);
    pointer-events: none;
  }

  &::before {
    left: 2%;
    right: 2%;
    opacity: 0.48;
    bottom: 24px;
    height: 38px;
  }

  @media (max-width: 760px) {
    --shelf-height: calc((80px + 18px) * 3);
    --slot-row: 48px;
    --slot-gap: 8px;

    grid-template-columns: 58px minmax(0, 1fr) 58px;
    column-gap: 5px;
    padding: 0 6px 24px;

    &::after {
      bottom: 4px;
      height: 18px;
      filter: blur(9px);
    }
  }
`;

// 각 문 안쪽의 경첩을 축으로 회전시킨다. 칸과 받침을 같은 평면에 둬서 드롭 위치도 함께 움직인다.
// 경첩은 문과 몸체 사이 틈을 건너 두 쪽에 걸치도록 몸체보다 위에 그린다.
const DoorPanel = styled.div<{ $side: DoorSide }>`
  --hinge: ${(props) => (props.$side === "left" ? 1 : -1)};
  --angle: 23deg;
  --lens: 1050px;
  position: relative;
  transform-origin: ${(props) => (props.$side === "left" ? "right" : "left")} center;
  transform: perspective(var(--lens)) rotateY(calc(var(--hinge) * var(--angle)));

  @media (prefers-reduced-motion: no-preference) {
    transition: transform var(--door-duration, 0.72s) cubic-bezier(0.18, 0.8, 0.24, 1);
    @starting-style {
      transform: perspective(var(--lens)) rotateY(calc(var(--hinge) * 80deg));
    }
  }

  margin-top: 30px;
  border-radius: ${(props) => (props.$side === "left" ? "46px 26px 26px 46px" : "26px 46px 46px 26px")};
  background: var(--enamel);
  padding: 14px;
  box-shadow:
    inset 3px 4px 3px -1px var(--fridge-body-light),
    inset 10px 12px 20px -10px var(--fridge-body-light),
    inset -3px -5px 5px -2px var(--fridge-body-shade),
    inset -12px -14px 24px -12px var(--fridge-body-shade),
    0 5px 0 var(--fridge-body-shade),
    0 22px 28px -14px var(--fridge-shadow);

  &::before,
  &::after {
    content: "";
    position: absolute;
    z-index: 2;
    ${(props) => (props.$side === "left" ? "right: -15px;" : "left: -15px;")}
    width: 18px;
    height: 34px;
    border-radius: 9px;
    ${goldClay}
  }

  &::before {
    top: 58px;
  }

  &::after {
    bottom: 58px;
  }

  @media (max-width: 760px) {
    --angle: 16deg;
    --lens: 400px;
    margin-top: 20px;
    border-radius: ${(props) => (props.$side === "left" ? "24px 14px 14px 24px" : "14px 24px 24px 14px")};
    padding: 5px;
    box-shadow:
      inset 2px 3px 2px -1px var(--fridge-body-light),
      inset -2px -3px 4px -1px var(--fridge-body-shade),
      0 10px 16px -12px var(--fridge-shadow);

    &::before,
    &::after {
      ${(props) => (props.$side === "left" ? "right: -7px;" : "left: -7px;")}
      width: 9px;
      height: 20px;
      border-radius: 5px;
    }

    &::before {
      top: 30px;
    }

    &::after {
      bottom: 30px;
    }
  }
`;

// 문 바깥 가장자리의 금색 C자 손잡이. 문 뒤에 깔아 양 끝이 문에 꽂힌 것처럼 보이게 한다.
// 같은 길을 아래로 살짝 밀어 짙게 한 번, 제 색으로 한 번, 밝은 줄로 한 번 그려 통통한 클레이 막대처럼 보인다.
const Handle = styled.svg<{ $side: DoorSide }>`
  position: absolute;
  z-index: -1;
  top: 50%;
  ${(props) => (props.$side === "left" ? "left: -24px;" : "right: -24px;")}
  width: 36px;
  height: 140px;
  transform: translateY(-50%) ${(props) => (props.$side === "right" ? "scaleX(-1)" : "")};
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;

  .shade {
    stroke: var(--fridge-gold-shade);
    stroke-width: 15px;
    transform: translate(2px, 3.5px);
  }

  .body {
    stroke: var(--fridge-gold);
    stroke-width: 15px;
  }

  .shine {
    stroke: var(--fridge-gold-light);
    stroke-width: 3.5px;
  }

  @media (max-width: 760px) {
    ${(props) => (props.$side === "left" ? "left: -12px;" : "right: -12px;")}
    width: 18px;
    height: 70px;
  }
`;

// 문 안쪽 판. 구역 색을 밝게 깔고 위·바깥쪽 벽에 그늘을 넣어 문 두께만큼 들어가 보이게 한다.
// 안쪽 여백은 문칸 받침(Pockets)도 같이 써서 받침과 문칸 줄이 정확히 겹친다.
const DoorLiner = styled.div<{ $side: DoorSide }>`
  --liner-top: 20px;
  --liner-x: 14px;
  --liner-bottom: 18px;

  position: relative;
  border-radius: ${(props) => (props.$side === "left" ? "34px 14px 14px 34px" : "14px 34px 34px 14px")};
  background: var(--liner);
  padding: var(--liner-top) var(--liner-x) var(--liner-bottom);
  box-shadow:
    inset 0 14px 16px -12px color-mix(in srgb, var(--zone-shade) 40%, transparent),
    inset ${(props) => (props.$side === "left" ? "12px" : "-12px")} 0 14px -12px
      color-mix(in srgb, var(--zone-shade) 30%, transparent),
    inset 0 -8px 12px -8px var(--fridge-body-light);

  @media (max-width: 760px) {
    --liner-top: 10px;
    --liner-x: 4px;
    --liner-bottom: 10px;

    border-radius: ${(props) => (props.$side === "left" ? "19px 9px 9px 19px" : "9px 19px 19px 9px")};
  }
`;

const Pockets = styled.div`
  position: absolute;
  inset: var(--liner-top) var(--liner-x) var(--liner-bottom);
  display: grid;
  grid-auto-rows: var(--slot-row);
  gap: var(--slot-gap);
  align-content: start;
  pointer-events: none;
`;

// 문칸 한 칸의 받침. 아래가 둥근 작은 욕조 모양이고, 위에는 양옆으로 조금 튀어나온 둥근 턱이 있다.
// 재료 카드는 받침 위에 올라가 아래쪽과 양옆으로 욕조가 살짝 보인다.
const Pocket = styled.span`
  position: relative;

  &::before {
    content: "";
    position: absolute;
    left: -6px;
    right: -6px;
    top: 42%;
    bottom: -7px;
    border-radius: 8px 8px 22px 22px / 8px 8px 18px 18px;
    background: var(--fridge-body);
    box-shadow:
      inset 2px 3px 3px -1px var(--fridge-body-light),
      inset -3px -6px 8px -3px var(--fridge-body-shade),
      0 6px 8px -6px var(--fridge-shadow);
  }

  &::after {
    content: "";
    position: absolute;
    left: -9px;
    right: -9px;
    top: calc(42% - 5px);
    height: 10px;
    border-radius: 999px;
    background: var(--fridge-body);
    box-shadow:
      inset 1px 2px 2px -1px var(--fridge-body-light),
      inset -1px -2px 2px -1px var(--fridge-body-shade),
      0 2px 3px -1px var(--fridge-body-shade);
  }

  @media (max-width: 760px) {
    &::before {
      left: -3px;
      right: -3px;
      bottom: -5px;
      border-radius: 5px 5px 14px 14px / 5px 5px 11px 11px;
    }

    &::after {
      left: -4px;
      right: -4px;
      top: calc(42% - 3px);
      height: 6px;
    }
  }
`;

// 문칸 5칸이 선반 높이와 비슷하게 차도록 한 칸 높이(--slot-row)를 선반 높이에서 나눈다(Shell).
// 받침(Pockets) 위에 재료 카드가 올라가도록 쌓는 순서를 올린다.
const DoorSlots = styled.ul`
  position: relative;
  /* 재료 카드가 문칸 폭에 맞춰 배치를 바꾸도록(IngredientItem) 문칸 폭을 기준으로 둔다. */
  container: door-slot / inline-size;
  z-index: 1;
  list-style: none;
  display: grid;
  grid-auto-rows: var(--slot-row);
  gap: var(--slot-gap);
`;

// 빈 칸은 테두리 없이 받침만 보여 문칸이 어수선하지 않게 한다.
// 끌고 있는 재료가 이 문칸에 놓일 때는 점선을 두르고 구역 색을 한 단계 짙게(다크는 밝게) 칠해 놓일 자리를 보여 준다.
const EmptySlot = styled.div<{ $highlighted: boolean }>`
  height: 100%;
  border: 2px dashed ${(props) => (props.$highlighted ? "var(--text)" : "transparent")};
  border-radius: 14px;
  background: ${(props) => (props.$highlighted ? "var(--zone-drop)" : "transparent")};

  @media (max-width: 760px) {
    border-radius: 10px;
  }
`;

// 몸체 칸. 다리는 몸체 뒤에 깔아 윗부분이 몸체 밑으로 들어간 것처럼 보이게 한다.
const Body = styled.div`
  position: relative;
  min-width: 0;
`;

const Feet = styled.div`
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: -20px;
  display: flex;
  justify-content: space-between;
  pointer-events: none;

  @media (max-width: 760px) {
    left: 17%;
    right: 17%;
    bottom: -13px;
  }
`;

const Foot = styled.span`
  width: 46px;
  height: 30px;
  border-radius: 8px 8px 20px 20px / 8px 8px 18px 18px;
  ${goldClay}

  @media (max-width: 760px) {
    width: 26px;
    height: 19px;
    border-radius: 5px 5px 12px 12px / 5px 5px 11px 11px;
  }
`;

// 크리스마스 장식: 몸체 앞 다리 옆에 쌓아 둔 선물 상자. 몸체 아래 테두리까지만 올라와 재료 칸을 가리지 않는다.
const GiftsLeft = styled(GiftStack)`
  position: absolute;
  z-index: 2;
  left: 5%;
  bottom: -34px;
  width: 90px;
  height: 56px;
  pointer-events: none;

  @media (max-width: 760px) {
    left: 3%;
    bottom: -22px;
    width: 44px;
    height: 28px;
  }
`;

const GiftsRight = styled(GiftsLeft)`
  left: auto;
  right: 6%;
  width: 66px;
  height: 41px;
  transform: scaleX(-1);

  @media (max-width: 760px) {
    left: auto;
    right: 4%;
    width: 34px;
    height: 21px;
  }
`;

// 크리스마스 장식: 손잡이 위쪽에 호랑가시 잎을 받친 나비 리본을 묶는다. 손잡이 세로 막대 가운데에 맞춘다.
const HandleBow = styled(RibbonBow)<{ $side: DoorSide }>`
  position: absolute;
  z-index: 3;
  top: calc(50% - 74px);
  ${(props) => (props.$side === "left" ? "left: -38px;" : "right: -38px;")}
  width: 48px;
  height: 45px;
  pointer-events: none;

  /* 문이 좁아지는 폭에서는 리본이 화면 밖으로 나가 호랑가시가 잘리지 않게 손잡이 쪽으로 당긴다. */
  @media (max-width: 900px) {
    ${(props) => (props.$side === "left" ? "left: -26px;" : "right: -26px;")}
  }

  @media (max-width: 760px) {
    top: calc(50% - 38px);
    ${(props) => (props.$side === "left" ? "left: -17px;" : "right: -17px;")}
    width: 24px;
    height: 22.5px;
  }
`;

// 캐릭터가 공구나 안내 문구를 가리지 않게 중앙의 빈 공간이 충분할 때만 보여 준다.
const Mascot = styled.img`
  position: absolute;
  z-index: 2;
  width: 134px;
  bottom: calc(100% - 11px);
  left: 50%;
  transform: translateX(-50%);
  filter: drop-shadow(0 3px 2px var(--fridge-body-shade));
  pointer-events: none;

  @media (max-width: 900px) {
    display: none;
  }
`;

const Cabinet = styled.div`
  position: relative;
  z-index: 1;
  border-radius: 56px;
  background: var(--enamel);
  padding: 22px;
  box-shadow:
    inset 3px 4px 3px -1px var(--fridge-body-light),
    inset 16px 18px 28px -12px var(--fridge-body-light),
    inset -4px -6px 6px -2px var(--fridge-body-shade),
    inset -18px -22px 36px -16px var(--fridge-body-shade),
    0 6px 0 var(--fridge-body-shade),
    0 24px 32px -16px var(--fridge-shadow);

  @media (max-width: 760px) {
    border-radius: 30px;
    padding: 10px;
    box-shadow:
      inset 2px 3px 2px -1px var(--fridge-body-light),
      inset 8px 10px 14px -8px var(--fridge-body-light),
      inset -2px -4px 4px -1px var(--fridge-body-shade),
      inset -10px -12px 18px -10px var(--fridge-body-shade),
      0 14px 20px -14px var(--fridge-shadow);
  }
`;

// 구역 색이 도는 깊은 내부. 위·왼쪽 벽에는 그늘을, 오른쪽 아래에는 되비친 빛을 넣고,
// 바깥 둘레에는 둥근 입구 턱(오른쪽 아래는 밝게, 왼쪽 위는 어둡게)을 그린다.
const Cavity = styled.div`
  position: relative;
  border-radius: 38px;
  background:
    radial-gradient(ellipse 60% 55% at 50% 0, var(--fridge-glow), transparent),
    linear-gradient(125deg, transparent 24%, color-mix(in srgb, var(--fridge-body-light) 52%, transparent) 26%, transparent 48%),
    var(--zone-cavity);
  padding: 20px 16px 18px;
  box-shadow:
    inset 0 32px 32px -24px color-mix(in srgb, var(--zone-shade) 52%, transparent),
    inset 22px 0 24px -14px color-mix(in srgb, var(--zone-shade) 33%, transparent),
    inset -22px 0 24px -14px color-mix(in srgb, var(--zone-shade) 33%, transparent),
    inset -8px -10px 16px -8px var(--fridge-body-light),
    2px 3px 0 0 var(--fridge-body-light),
    -1px -2px 1px 0 var(--fridge-body-shade);

  @media (max-width: 760px) {
    border-radius: 22px;
    padding: 10px 6px 8px;
    box-shadow:
      inset 0 10px 14px -8px color-mix(in srgb, var(--zone-shade) 42%, transparent),
      inset 8px 0 12px -8px color-mix(in srgb, var(--zone-shade) 32%, transparent),
      inset -4px -6px 10px -6px var(--fridge-body-light),
      1px 2px 0 0 var(--fridge-body-light),
      -1px -1px 1px 0 var(--fridge-body-shade);
  }
`;

const illuminate = keyframes`
  from { opacity: 0; }
  45% { opacity: 0.3; }
  to { opacity: 1; }
`;

const Lamp = styled.span`
  position: absolute;
  top: 3px;
  left: 41%;
  width: 18%;
  height: 9px;
  border-radius: 2px 2px 50% 50% / 2px 2px 100% 100%;
  pointer-events: none;
  background: var(--kitchen-caption);
  box-shadow: 0 2px 8px var(--fridge-gold-light), 0 8px 20px 6px var(--fridge-glow);

  @media (prefers-reduced-motion: no-preference) {
    animation: ${illuminate} var(--door-duration, 0.72s) ease-out;
  }

  @media (max-width: 760px) {
    height: 5px;
  }
`;

// 구역 배경 장식(ZoneAmbience) 위에 선반이 오도록 쌓는 순서를 올린다.
// 끌고 있는 재료가 선반에 놓일 때는 문칸 빈 칸(EmptySlot)과 같은 방식으로 강조한다.
const ShelfArea = styled.div<{ $highlighted: boolean }>`
  position: relative;
  z-index: 1;
  border-radius: 24px;
  outline: ${(props) => (props.$highlighted ? "2px dashed var(--text)" : "none")};
  background: ${(props) => (props.$highlighted ? "var(--zone-drop)" : "transparent")};
  padding: 12px 12px 0;

  @media (max-width: 760px) {
    border-radius: 14px;
    padding: 8px 5px 0;
  }
`;

// 선반 한 줄 높이(--row)와 줄 간격(--gap)을 배경 무늬 주기와 맞춰서, 재료 줄마다 아래에 선반 판이 그려진다.
// 판은 밝은 앞 모서리, 반쯤 비치는 유리 판, 아래로 옅게 번지는 그늘 순서로 그려 두께가 보이게 한다.
// background-attachment: local로 두어 재료가 많아 스크롤해도 선반 판이 재료와 같이 움직인다.
const ShelfList = styled.ul`
  --row: 112px;
  --gap: 24px;

  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  grid-auto-rows: var(--row);
  row-gap: var(--gap);
  column-gap: 12px;
  height: var(--shelf-height);
  overflow-y: auto;
  scrollbar-width: thin;
  background-image: linear-gradient(
    to bottom,
    transparent calc(var(--row) - 4px),
    color-mix(in srgb, var(--shelf-plank) 60%, transparent) calc(var(--row) - 4px),
    var(--fridge-shelf-edge) calc(var(--row) + 6px),
    var(--fridge-shelf-edge) calc(var(--row) + 8px),
    color-mix(in srgb, var(--shelf-plank) 68%, transparent) calc(var(--row) + 8px),
    color-mix(in srgb, var(--zone-shade) 16%, var(--shelf-plank)) calc(var(--row) + 14px),
    color-mix(in srgb, var(--zone-shade) 28%, transparent) calc(var(--row) + 14px),
    transparent calc(var(--row) + var(--gap))
  );
  background-size: 100% calc(var(--row) + var(--gap));
  background-attachment: local;

  @media (max-width: 760px) {
    --row: 80px;
    --gap: 18px;

    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    column-gap: 8px;
  }
`;

const Skeleton = styled.div<{ $hidden: boolean }>`
  height: 100%;
  visibility: ${(props) => (props.$hidden ? "hidden" : "visible")};
  border-radius: 14px;
  background: linear-gradient(
    90deg,
    var(--border-soft) 25%,
    var(--surface-soft) 50%,
    var(--border-soft) 75%
  );
  background-size: 160px 100%;
  animation: ${shimmer} 1.4s infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const EmptyMessage = styled.p`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 16px;
  font-size: 15px;
  font-weight: 480;
  text-align: center;
`;

