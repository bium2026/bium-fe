/*
 * 레시피를 불러오는 동안 목록 줄 자리에 보여 주는 스켈레톤이다.
 * 실제 줄과 같은 높이로 그려서 로딩이 끝나도 레이아웃이 흔들리지 않게 한다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

function RecipeSkeletonCard() {
  return (
    <Row aria-hidden="true">
      <Thumb />
      <Lines>
        <Bar $width="40%" $height={18} />
        <Bar $width="26%" $height={13} />
        <Bar $width="62%" $height={14} />
      </Lines>
    </Row>
  );
}

export default RecipeSkeletonCard;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

const block = `
  border-radius: 8px;
  background: var(--surface-soft);
`;

const Row = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 16px;
  border-top: 1px solid var(--border);
  padding: 20px 0;
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Thumb = styled.div`
  ${block}
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: 12px;
`;

const Lines = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 2px;
`;

const Bar = styled.div<{ $width: string; $height: number }>`
  ${block}
  width: ${(props) => props.$width};
  height: ${(props) => props.$height}px;
`;
