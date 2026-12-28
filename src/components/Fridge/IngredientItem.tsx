/*
 * 냉장고 선반과 문칸에 놓이는 재료 카드다.
 * 남은 유통기한에 따라 배지 문구와 색을 바꾸고, 지난 재료는 흐리게 보여 준다. 유통기한이 없으면 배지를 보여 주지 않는다.
 * 누르면 재료 수정 모달을 연다. 드래그 앤 드롭으로 옮길 수 있게 끌기 이벤트를 카드에 붙인다.
 * onSelect가 없으면 누를 수 없는 읽기 전용 카드로 그린다(피드에서 남의 냉장고를 구경할 때).
 */
import type { DraggableSyntheticListeners } from "@dnd-kit/core";
import { css, keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { describeDday, formatDday, getDaysLeft, getFreshness, type Freshness } from "../Common/expiry";
import type { FridgeIngredient } from "./fridgeTypes";
import IngredientIcon from "../Common/IngredientIcon";

type IngredientItemProps = {
  ingredient: FridgeIngredient;
  variant: "shelf" | "door";
  onSelect?: (ingredient: FridgeIngredient) => void;
  dragListeners?: DraggableSyntheticListeners;
  // 끌고 있는 동안 원래 자리는 흐리게 남기고, 손가락·마우스를 따라다니는 카드는 DragOverlay가 그린다.
  isDragging?: boolean;
  // 손을 따라다니는 DragOverlay 복제 카드처럼 움직임이 어색한 곳에서는 끈다.
  animated?: boolean;
};

// 유통기한 막대: 넣은 날부터 유통기한까지 중 남은 비율. 넣은 날이나 유통기한을 모르거나 이미 지났으면 그리지 않는다.
function getRemainingRatio(purchasedAt: string | null | undefined, expiresAt: string, daysLeft: number | null) {
  if (!purchasedAt || !expiresAt || daysLeft === null || daysLeft < 0) return null;
  const total = getDaysLeft(expiresAt) - getDaysLeft(purchasedAt);
  // 넣은 날이 유통기한인 재료(오늘 넣고 오늘까지)는 남은 기간이 없어 거의 빈 막대로 그린다.
  if (total <= 0) return 0;
  return Math.min(1, daysLeft / total);
}

// 카드마다 시작 시점을 달리해 한꺼번에 움직이지 않게 한다. 렌더마다 같은 값이어야 해서 id로만 정한다.
function getAnimationOffset(id: number) {
  return ((id * 7) % 10) / 10;
}

function IngredientItem({
  ingredient,
  variant,
  onSelect,
  dragListeners,
  isDragging = false,
  animated = true,
}: IngredientItemProps) {
  const daysLeft = ingredient.expiresAt ? getDaysLeft(ingredient.expiresAt) : null;
  const freshness = daysLeft === null ? "safe" : getFreshness(daysLeft);
  const remaining = getRemainingRatio(ingredient.purchasedAt, ingredient.expiresAt, daysLeft);
  const motion = animated && !isDragging;
  const offset = getAnimationOffset(ingredient.id);

  return (
    <Card
      as={onSelect ? "button" : "div"}
      type={onSelect ? "button" : undefined}
      aria-haspopup={onSelect ? "dialog" : undefined}
      onClick={onSelect ? () => onSelect(ingredient) : undefined}
      {...dragListeners}
      $interactive={Boolean(onSelect)}
      $variant={variant}
      $freshness={freshness}
      $dragging={isDragging}
    >
      <IconWrap aria-hidden="true" $variant={variant}>
        <Icon $variant={variant} $freshness={freshness} $motion={motion} $offset={offset}>
          <IngredientIcon
            emoji={ingredient.emoji}
            imageUrl={ingredient.imageUrl}
            fallback={<Initial>{ingredient.name.slice(0, 1)}</Initial>}
          />
        </Icon>
        {motion && freshness === "urgent" && (
          <Smell $variant={variant}>
            {[0, 1, 2].map((wisp) => (
              <Wisp key={wisp} $index={wisp} $offset={offset} viewBox="0 0 8 18">
                <path d="M4 17C1 14 7 12 4 9C1 6 7 4 4 1" />
              </Wisp>
            ))}
          </Smell>
        )}
      </IconWrap>
      <Name $variant={variant}>{ingredient.name}</Name>
      {daysLeft !== null && (
        <Badge $variant={variant} $freshness={freshness} $today={daysLeft === 0} $motion={motion} $offset={offset}>
          <span aria-hidden="true">{formatDday(daysLeft)}</span>
          <ScreenReaderText>{describeDday(daysLeft)}</ScreenReaderText>
        </Badge>
      )}
      {remaining !== null && (
        <ExpiryBar aria-hidden="true" $variant={variant}>
          <ExpiryFill $freshness={freshness} style={{ width: `${Math.max(remaining * 100, 4)}%` }} />
        </ExpiryBar>
      )}
    </Card>
  );
}

export default IngredientItem;

// 배지는 공용 칩(Common/Chip)의 상태 칩처럼 테두리 + 앞의 작은 색 점 + 본문 색 글자로 신선도를 보여 준다.
// 오늘까지인 재료와 지난 재료만 빨강을 옅게 섞어 바탕을 채우고, 글자도 글자색과 섞은 빨강으로 4.5:1을 넘긴다.
const badgeDot: Record<Freshness, string> = {
  expired: "var(--danger)",
  urgent: "var(--danger)",
  soon: "var(--warning)",
  safe: "var(--success)",
};

function isSolidBadge(props: StyleProps & { $today: boolean }) {
  return props.$freshness === "expired" || props.$today;
}
type StyleProps = {
  $variant: IngredientItemProps["variant"];
  $freshness: Freshness;
};

type MotionProps = StyleProps & { $motion: boolean; $offset: number };

// 단계마다 주기가 다르다. 음수 delay로 주기 안의 다른 지점에서 시작하게 한다.
const float = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-1.5px); }
`;

const bounce = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
`;

// 주기의 앞부분만 흔들고 나머지는 쉰다.
const shake = keyframes`
  0%, 40%, 100% { transform: rotate(0); }
  5%, 15%, 25% { transform: rotate(-9deg); }
  10%, 20%, 30% { transform: rotate(9deg); }
`;

const pulse = keyframes`
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.1); opacity: 0.75; }
`;

const iconAnimation = {
  safe: { keyframes: float, duration: 4.5 },
  soon: { keyframes: bounce, duration: 2.2 },
  urgent: { keyframes: shake, duration: 1.8 },
};

// reduced-motion이면 움직임을 모두 끈다. expired는 움직이지 않는다.
function getIconAnimation(props: MotionProps) {
  if (!props.$motion || props.$freshness === "expired") return "";
  const { keyframes: name, duration } = iconAnimation[props.$freshness];
  return css`
    animation: ${name} ${duration}s ease-in-out ${-props.$offset * duration}s infinite;
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  `;
}

function getBadgeAnimation(props: MotionProps) {
  if (!props.$motion || props.$freshness !== "urgent") return "";
  return css`
    animation: ${pulse} 1.8s ease-in-out ${-props.$offset * 1.8}s infinite;
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  `;
}

// 냄새 줄 하나가 아래에서 피어올라 흔들리며 사라진다. 세 줄이 시간차를 두고 번갈아 오른다.
const rise = keyframes`
  0% { transform: translateY(4px) scaleY(0.6); opacity: 0; }
  30% { opacity: 0.85; }
  100% { transform: translateY(-6px) scaleY(1); opacity: 0; }
`;

const smellDuration = 2.4;

const screenReaderOnly = `
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

const Card = styled.button<StyleProps & { $dragging: boolean; $interactive: boolean }>`
  position: relative;
  width: 100%;
  height: 100%;
  border: 1px solid var(--border);
  /* 둥근 클레이 냉장고에 맞춰 모서리를 둥글게 하고 그림자를 아래로 부드럽게 둔다. */
  border-radius: ${(props) => (props.$variant === "shelf" ? "16px" : "12px")};
  background: ${(props) => (props.$freshness === "expired" ? "var(--surface-soft)" : "var(--surface)")};
  box-shadow: inset 0 -3px 0 var(--surface-soft), var(--fridge-item-shadow);
  display: grid;
  min-width: 0;
  color: var(--text);
  font: inherit;
  cursor: ${(props) => (props.$interactive ? "pointer" : "default")};
  opacity: ${(props) => (props.$dragging ? 0.35 : 1)};
  /* 터치는 길게 눌러야 끌기가 시작되므로 그 전에는 화면을 스크롤할 수 있게 둔다. */
  touch-action: manipulation;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  /* li는 끌기 좌표를 재는 기준이므로 카드 안의 재료만 들어 올린다. */
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    &:enabled:hover {
      border-color: var(--kitchen-leaf);
      box-shadow: inset 0 -3px 0 var(--surface-soft), var(--shadow-sm);
    }

    &:enabled:hover > span:first-of-type {
      transform: perspective(240px) translateZ(18px) rotateX(8deg);
    }
  }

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
        /* 24px 이모지는 글꼴에 따라 30px 넘게 그려지므로 아이콘 칸을 32px로 두고 이름과 8px 띄운다. */
        grid-template-columns: 32px minmax(0, 1fr) auto;
        grid-template-areas: "icon name badge";
        align-items: center;
        gap: 8px;
        padding: 0 6px;

        /* 문칸이 좁으면 한 줄에 이름이 들어갈 자리가 없어 배지를 아이콘·이름 아래 줄로 내린다(문칸 폭은 FridgeBoard DoorSlots). */
        @container door-slot (max-width: 150px) {
          grid-template-columns: 28px minmax(0, 1fr);
          grid-template-areas: "icon name" "badge badge";
          align-content: center;
          justify-items: start;
          gap: 2px 4px;
          padding: 0 5px;
        }

        @media (max-width: 760px) {
          grid-template-columns: minmax(0, 1fr);
          grid-template-areas: "icon" "name" "badge";
          justify-items: center;
          align-content: center;
          gap: 1px;
          padding: 2px;
        }
      `}
`;

// 아이콘이 흔들려도 냄새 줄은 제자리에 있도록 아이콘과 따로 둔다.
const IconWrap = styled.span<{ $variant: IngredientItemProps["variant"] }>`
  position: relative;
  grid-area: ${(props) => (props.$variant === "door" ? "icon" : "auto")};
  display: inline-grid;
  place-items: center;
  line-height: 1;
  transition: transform 0.2s ease-out;
  filter: drop-shadow(0 3px 2px var(--fridge-shadow));
`;

// 아이콘 위쪽에 냄새 줄 세 개를 겹치지 않게 벌려 놓는다. 카드 밖으로 조금 나가도 되도록 클릭은 막지 않는다.
const Smell = styled.span<{ $variant: IngredientItemProps["variant"] }>`
  position: absolute;
  left: 50%;
  bottom: 78%;
  display: flex;
  align-items: flex-end;
  gap: ${(props) => (props.$variant === "shelf" ? "5px" : "2px")};
  height: ${(props) => (props.$variant === "shelf" ? "18px" : "12px")};
  transform: translateX(-50%);
  pointer-events: none;

  @media (max-width: 760px) {
    gap: 2px;
    height: 12px;
  }
`;

const Wisp = styled.svg<{ $index: number; $offset: number }>`
  width: auto;
  height: 100%;
  fill: none;
  stroke: var(--success);
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0;
  /* 가운데 줄을 조금 더 높이 띄워 부채꼴로 퍼지게 한다. */
  margin-bottom: ${(props) => (props.$index === 1 ? "3px" : "0")};
  animation: ${rise} ${smellDuration}s ease-out
    ${(props) => -((props.$offset + props.$index / 3) % 1) * smellDuration}s infinite;

  /* 움직임을 줄인 환경에서는 냄새 줄을 멈춘 채로 흐리게 보여 준다. */
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.6;
  }
`;

const Icon = styled.span<MotionProps>`
  font-size: ${(props) => (props.$variant === "shelf" ? "40px" : "24px")};
  line-height: 1;
  filter: ${(props) => (props.$freshness === "expired" ? "grayscale(1)" : "none")};
  ${getIconAnimation}

  @media (max-width: 760px) {
    font-size: ${(props) => (props.$variant === "shelf" ? "24px" : "16px")};
  }
`;

// 사진도 이모지도 없는 재료는 이름 첫 글자를 옅은 원에 담아 빈 칸처럼 보이지 않게 한다.
// 글자 크기를 줄인 만큼 원을 키워, 사진과 같은 1.15em(아이콘 글자 크기 기준) 크기로 맞춘다.
const Initial = styled.span`
  display: inline-grid;
  place-items: center;
  width: 2.3em;
  height: 2.3em;
  border-radius: 50%;
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 0.5em;
  font-weight: 700;
  vertical-align: middle;
`;

// 문칸이 좁아도 이름은 한 줄로 보여 주고, 넘치면 말줄임표로 줄인다.
const Name = styled.strong<{ $variant: IngredientItemProps["variant"] }>`
  grid-area: ${(props) => (props.$variant === "door" ? "name" : "auto")};
  width: 100%;
  font-size: ${(props) => (props.$variant === "shelf" ? "14px" : "13px")};
  font-weight: 540;
  line-height: 1.2;
  text-align: ${(props) => (props.$variant === "shelf" ? "center" : "left")};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  @media (max-width: 760px) {
    font-size: ${(props) => (props.$variant === "shelf" ? "13px" : "11px")};
    line-height: 1.1;
    text-align: center;
  }
`;

const Badge = styled.span<MotionProps & { $today: boolean }>`
  ${(props) =>
    props.$variant === "shelf"
      ? `
        position: absolute;
        top: 5px;
        right: 5px;
      `
      : `
        grid-area: badge;
        max-width: 100%;
        overflow: hidden;
      `}
  border: 1px solid
    ${(props) => (isSolidBadge(props) ? "color-mix(in srgb, var(--danger) 35%, var(--surface))" : "var(--border)")};
  border-radius: 999px;
  background: ${(props) =>
    isSolidBadge(props) ? "color-mix(in srgb, var(--danger) 14%, var(--surface))" : "var(--surface)"};
  color: ${(props) => (isSolidBadge(props) ? "color-mix(in srgb, var(--danger) 70%, var(--text))" : "var(--text)")};
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  ${getBadgeAnimation}

  &::before {
    content: "";
    display: ${(props) => (isSolidBadge(props) ? "none" : "block")};
    flex-shrink: 0;
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: ${(props) => badgeDot[props.$freshness]};
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 모바일 문칸은 폭이 40px 남짓이라 앞의 점을 빼고 여백·자간을 줄여 "D-day"까지 칸 안에 들어가게 한다. */
  @media (max-width: 760px) {
    padding: 0 5px;
    font-size: 10px;

    ${(props) =>
      props.$variant === "door"
        ? `
          padding: 0 2px;
          letter-spacing: -0.6px;
          &::before {
            display: none;
          }
        `
        : ""}
  }
`;

const ScreenReaderText = styled.span`
  ${screenReaderOnly}
`;

// 막대는 얇아서 섞지 않은 상태 색을 그대로 쓴다. 지난 재료는 막대를 그리지 않는다.
const barColor: Record<Freshness, string> = {
  expired: "var(--text)",
  urgent: "var(--danger)",
  soon: "var(--warning)",
  safe: "var(--success)",
};

// 카드 아래쪽에 붙는 유통기한 막대. 남은 기간만큼 채우고, 배지와 같은 색으로 신선도를 보여 준다.
// 모바일 문칸은 높이가 모자라 막대가 배지를 가리므로 막대를 빼고 배지로만 보여 준다.
const ExpiryBar = styled.span<{ $variant: IngredientItemProps["variant"] }>`
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--border-soft);
  overflow: hidden;
  pointer-events: none;

  @media (max-width: 760px) {
    display: ${(props) => (props.$variant === "door" ? "none" : "block")};
  }
`;

const ExpiryFill = styled.span<{ $freshness: Freshness }>`
  display: block;
  height: 100%;
  border-radius: 999px;
  background: ${(props) => barColor[props.$freshness]};
`;
