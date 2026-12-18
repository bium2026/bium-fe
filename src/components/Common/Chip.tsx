/*
 * 여러 화면이 함께 쓰는 작은 칩·배지다. 흰(다크: 패널) 바탕에 1px 테두리를 기본으로 한다.
 * - outline: 테두리만 둔 이름표·행동 칩. tone을 주면 안의 <strong>만 상태 색 글자로 물들인다.
 * - status: 상태 칩(담김, 피버타임 등). 앞에 tone 색 점을 두고 글자는 본문 색으로 둔다.
 * - solid: 오늘까지(D-day)·지난 것처럼 가장 급한 상태만 tone 색을 옅게 섞어 바탕을 채운다.
 */
import type { ReactNode } from "react";
import styled from "@emotion/styled";

export type ChipTone = "neutral" | "danger" | "warning" | "success";
export type ChipVariant = "outline" | "status" | "solid";

type ChipProps = {
  size?: "sm" | "md";
  tone?: ChipTone;
  variant?: ChipVariant;
  as?: "span" | "li";
  id?: string;
  className?: string;
  children: ReactNode;
};

function Chip({ size = "md", tone = "neutral", variant = "outline", as = "span", id, className, children }: ChipProps) {
  return (
    <Root as={as} id={id} className={className} $size={size} $tone={tone} $variant={variant}>
      {variant === "status" && <Dot aria-hidden="true" />}
      {children}
    </Root>
  );
}

export default Chip;

const sizes = {
  sm: { height: 22, padding: 8, gap: 4, fontSize: 12 },
  md: { height: 30, padding: 12, gap: 6, fontSize: 14 },
};

const toneColor: Record<ChipTone, string> = {
  neutral: "var(--text-subtle)",
  danger: "var(--danger)",
  warning: "var(--warning)",
  success: "var(--success)",
};

// 상태 색 글자는 글자색을 섞어 흰(다크: 검은) 패널과 옅게 채운 바탕 위에서 두 테마 모두 4.5:1을 넘긴다.
const Root = styled.span<{ $size: "sm" | "md"; $tone: ChipTone; $variant: ChipVariant }>`
  --chip-dot: ${(props) => toneColor[props.$tone]};
  --chip-tone: ${(props) =>
    props.$tone === "neutral" ? "var(--text)" : `color-mix(in srgb, ${toneColor[props.$tone]} 70%, var(--text))`};
  position: relative;
  min-width: 0;
  height: ${(props) => sizes[props.$size].height}px;
  border: 1px solid
    ${(props) =>
      props.$variant === "solid" ? `color-mix(in srgb, ${toneColor[props.$tone]} 35%, var(--surface))` : "var(--border)"};
  border-radius: 9999px;
  background: ${(props) =>
    props.$variant === "solid" ? `color-mix(in srgb, ${toneColor[props.$tone]} 14%, var(--surface))` : "var(--surface)"};
  color: ${(props) => (props.$variant === "solid" ? "var(--chip-tone)" : "var(--text)")};
  padding: 0 ${(props) => sizes[props.$size].padding}px;
  display: inline-flex;
  align-items: center;
  gap: ${(props) => sizes[props.$size].gap}px;
  font-size: ${(props) => sizes[props.$size].fontSize}px;
  font-weight: ${(props) => (props.$variant === "solid" ? 700 : 600)};
  white-space: nowrap;

  strong {
    color: ${(props) => (props.$variant === "outline" ? "var(--chip-tone)" : "inherit")};
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  svg {
    flex-shrink: 0;
  }
`;

const Dot = styled.span`
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--chip-dot);
`;
