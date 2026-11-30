/*
 * 레시피를 불러오는 동안 큰 카드나 목록 줄 자리에 보여 주는 스켈레톤이다.
 * 실제 카드·줄과 같은 크기로 그려서 로딩이 끝나도 레이아웃이 흔들리지 않게 한다.
 */
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import type { RecipeCardLayout } from "./RecipeCard";

type RecipeSkeletonCardProps = {
  layout?: RecipeCardLayout;
};

function RecipeSkeletonCard({ layout = "row" }: RecipeSkeletonCardProps) {
  if (layout === "card") {
    return (
      <Card aria-hidden="true">
        <Cover />
        <CardLines>
          <Bar $width="28%" $height={22} />
          <Bar $width="56%" $height={24} />
          <Bar $width="44%" $height={14} />
          <Bar $width="80%" $height={14} />
        </CardLines>
      </Card>
    );
  }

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

const Card = styled.li`
  border: 1px solid var(--border);
  border-radius: 16px;
  overflow: hidden;
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Cover = styled.div`
  height: 168px;
  background: var(--surface-soft);

  @media (max-width: 760px) {
    height: 144px;
  }
`;

const CardLines = styled.div`
  padding: 18px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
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
