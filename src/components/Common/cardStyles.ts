import { css } from "@emotion/react";

// 도감·레시피·피드 카드의 아래 모서리에 얇은 두께를 남긴다.
export const raisedCard = css`
  border: 1px solid var(--border);
  background: var(--surface);
  box-shadow: inset 0 -3px 0 var(--surface-soft), var(--shadow-sm);

  &:focus-within,
  &:hover {
    border-color: color-mix(in srgb, var(--primary) 50%, var(--border));
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;

    &:hover {
      transform: translateY(-3px);
      box-shadow: inset 0 -3px 0 var(--surface-soft), var(--shadow-md);
    }
  }
`;

// 각 타일의 색 위에 왼쪽 위에서 들어오는 빛과 아래쪽 그늘을 겹친다.
export const raisedTile = css`
  background-image: linear-gradient(145deg, var(--fridge-body-light), transparent 54%);
  box-shadow:
    inset 1px 2px 2px var(--fridge-body-light),
    inset -2px -4px 6px -3px var(--fridge-body-shade),
    0 5px 6px -4px var(--fridge-shadow);
  text-shadow: 0 3px 3px var(--fridge-shadow);
`;
