import { useDroppable } from "@dnd-kit/core";
import styled from "@emotion/styled";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { zoneNavDropId } from "./fridgeLayout";
import type { ZoneDirection } from "./fridgeZones";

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

export default ZoneNavButton;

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
