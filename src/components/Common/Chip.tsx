/*
 * 여러 화면이 함께 쓰는 작은 칩·배지다.
 * 흰(다크: 패널) 바탕에 1px 테두리, 본문 색 글자로 두고 배경을 칠하지 않는다.
 * 강조가 필요하면 tone을 주어 안의 <strong>과 아이콘만 상태 색으로 물들인다.
 */
import type { ReactNode } from "react";
import styled from "@emotion/styled";

export type ChipTone = "danger" | "warning" | "success";

type ChipProps = {
  size?: "sm" | "md";
  tone?: ChipTone;
  as?: "span" | "li";
  id?: string;
  className?: string;
  children: ReactNode;
};

function Chip({ size = "md", tone, as = "span", id, className, children }: ChipProps) {
  return (
    <Root as={as} id={id} className={className} $size={size} $tone={tone}>
      {children}
    </Root>
  );
}

export default Chip;

const sizes = {
  sm: { height: 22, padding: 8, gap: 4, fontSize: 12 },
  md: { height: 30, padding: 12, gap: 6, fontSize: 14 },
};

// 상태 색에 글자색을 섞어 흰(다크: 검은) 패널 위에서 두 테마 모두 4.5:1을 넘기게 한다.
const Root = styled.span<{ $size: "sm" | "md"; $tone?: ChipTone }>`
  --chip-tone: ${(props) => (props.$tone ? `color-mix(in srgb, var(--${props.$tone}) 70%, var(--text))` : "var(--text)")};
  position: relative;
  min-width: 0;
  height: ${(props) => sizes[props.$size].height}px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 ${(props) => sizes[props.$size].padding}px;
  display: inline-flex;
  align-items: center;
  gap: ${(props) => sizes[props.$size].gap}px;
  font-size: ${(props) => sizes[props.$size].fontSize}px;
  font-weight: 600;
  white-space: nowrap;

  strong {
    color: var(--chip-tone);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  svg {
    flex-shrink: 0;
    color: ${(props) => (props.$tone ? "var(--chip-tone)" : "currentColor")};
  }
`;
