/*
 * 냉장고 피드 화면들이 함께 쓰는 페이지 틀, 상태 안내, 버튼 스타일이다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

export const Wrapper = styled.section`
  width: min(1180px, 100%);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
`;

export const PageTitle = styled.h1`
  font-size: 28px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: -0.6px;
  overflow-wrap: anywhere;
`;

export const Panel = styled.section`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 24px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;

  @media (max-width: 760px) {
    padding: 16px;
  }
`;

// 불러오기 실패·빈 목록 안내. 회색 상자 없이 글자와 행동 버튼만 가운데에 둔다.
export const StatusBox = styled.div`
  padding: 48px 0;
  display: grid;
  justify-items: center;
  gap: 8px;
  text-align: center;

  strong {
    font-size: 16px;
    font-weight: 600;
    color: var(--text);
  }

  p {
    max-width: 540px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-muted);
  }

  button,
  a {
    margin-top: 8px;
  }
`;

const shimmer = keyframes`
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
`;

export const Skeleton = styled.div<{ $height?: number }>`
  height: ${(props) => props.$height ?? 260}px;
  border-radius: 16px;
  background: linear-gradient(90deg, var(--surface-soft) 25%, var(--border-soft) 50%, var(--surface-soft) 75%);
  background-size: 200% 100%;
  animation: ${shimmer} 1.2s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// 보조 버튼. 테두리만 있는 알약이라 흰 패널과 페이지 바탕 어디에 놓여도 같은 모습이다.
export const OutlineButton = styled.button`
  min-height: 44px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: transparent;
  color: var(--text);
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  /* 요청 중에는 aria-disabled로 막아 눌렀던 버튼에서 포커스가 빠지지 않게 한다. */
  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.45;
  }
`;

export const MineBadge = styled.span`
  flex: none;
  min-height: 20px;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
`;

export const ScreenReaderText = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

// 냉장고 주인이나 코멘트 쓴 사람을 닉네임 첫 글자로 보여 주는 동그란 표시다.
export const Avatar = styled.span<{ $size?: number }>`
  width: ${(props) => props.$size ?? 40}px;
  height: ${(props) => props.$size ?? 40}px;
  flex: none;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  display: grid;
  place-items: center;
  font-size: ${(props) => ((props.$size ?? 40) < 40 ? 14 : 15)}px;
  font-weight: 700;
`;

// 3일 안에 먹어야 할 재료 수. 시계 아이콘만 위험 색으로 칠한다.
export const Expiring = styled.p`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-muted);

  svg {
    flex: none;
    color: var(--danger);
  }

  strong {
    color: var(--text);
    font-weight: 700;
  }
`;
