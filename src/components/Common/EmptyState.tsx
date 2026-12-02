/*
 * 여러 화면이 함께 쓰는 빈 상태·오류 안내다. 회색 상자 없이 아이콘, 제목 한 줄, 행동 버튼 하나만 가운데에 둔다.
 * - first: 아직 아무것도 없다. 시작 행동(새로 만들기 등)을 버튼으로 둔다.
 * - filtered: 검색·필터 결과만 없다. 조건 지우기 같은 버튼을 둔다.
 * - error: 불러오지 못했다. 다시 시도 버튼을 두고 화면 읽기 프로그램이 바로 읽도록 role="alert"를 붙인다.
 */
import type { ReactNode } from "react";
import styled from "@emotion/styled";
import { CircleAlert, Inbox, SearchX, type LucideIcon } from "lucide-react";

export type EmptyStateKind = "first" | "filtered" | "error";

export type EmptyStateAction = {
  label: ReactNode;
  onClick: () => void;
  icon?: LucideIcon;
};

type EmptyStateProps = {
  kind: EmptyStateKind;
  title: ReactNode;
  // 꼭 필요한 안내만 한 줄로 둔다.
  description?: ReactNode;
  icon?: LucideIcon;
  action?: EmptyStateAction;
  className?: string;
};

const defaultIcon: Record<EmptyStateKind, LucideIcon> = {
  first: Inbox,
  filtered: SearchX,
  error: CircleAlert,
};

function EmptyState({ kind, title, description, icon, action, className }: EmptyStateProps) {
  const Icon = icon ?? defaultIcon[kind];
  const ActionIcon = action?.icon;

  return (
    <Root role={kind === "error" ? "alert" : undefined} className={className}>
      <IconCircle aria-hidden="true">
        <Icon size={24} />
      </IconCircle>
      <Title>{title}</Title>
      {description && <Description>{description}</Description>}
      {action && (
        <ActionButton type="button" onClick={action.onClick}>
          {ActionIcon && <ActionIcon size={16} aria-hidden="true" />}
          {action.label}
        </ActionButton>
      )}
    </Root>
  );
}

export default EmptyState;

const Root = styled.div`
  width: 100%;
  padding: 48px 16px;
  display: grid;
  justify-items: center;
  gap: 8px;
  text-align: center;
`;

const IconCircle = styled.span`
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  display: grid;
  place-items: center;
`;

const Title = styled.strong`
  font-size: 16px;
  line-height: 1.5;
  font-weight: 600;
  color: var(--text);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const Description = styled.p`
  max-width: 480px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-subtle);
  word-break: keep-all;
`;

const ActionButton = styled.button`
  min-height: 44px;
  margin-top: 8px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
