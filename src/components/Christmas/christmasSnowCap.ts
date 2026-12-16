/*
 * 크리스마스 테마에서 패널 윗변에 소복이 쌓인 눈 덮개다.
 * 패널 styled 안에 `${christmasSnowCap()}`로 넣으면 <html data-christmas>일 때만 걸리고, 꺼져 있으면 아무것도 바꾸지 않는다.
 * 눈 모양은 한 마디짜리 SVG를 mask로 가로 반복해 패널 폭이 달라도 자연스럽게 이어지고, 색은 토큰으로 칠한다.
 * ::before는 같은 모양을 위아래로 1px씩 밀어 겹친 그늘(테두리 역할), ::after는 그 위의 흰 눈이다.
 * mask는 filter보다 나중에 적용되어 drop-shadow가 잘리므로 그늘을 따로 그린다.
 */
import { css } from "@emotion/react";

function svgUrl(svg: string) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// 80×20 한 마디. 위는 둥근 눈 더미, 아래(패널 테두리 아래로 내려오는 쪽)는 살짝 흘러내린 덩어리다. 양 끝 높이를 맞춰 이어 붙인다.
const capTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 20"><path d="M0 10C5 5 12 3.5 19 6c5-4.5 15-5 20-.5 6-3.5 16-3 21 1 6-3 15-2 20 3.5v4c-4 .5-6 4-10 4s-5-3-10-3h-8c-4 0-5 4.5-10 4.5S37 15.5 32 15.5h-8c-4 0-5 2.5-9 2.5s-5-3.5-9-4H0z" fill="#000"/></svg>`,
);

// 헤더 아래에 매달리는 눈 처마. 위는 헤더 아랫변에 붙고 아래로 고드름처럼 둥글게 흘러내린다.
export const driftTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 18"><path d="M0 0h80v5c-6 0-8 6-14 6s-6-5-12-5-5 10-10.5 10S38 6 32 6s-6 4-11 4-6-5-12-5c-4 0-5 1-9 0z" fill="#000"/></svg>`,
);

// inset: 패널 모서리가 둥근 만큼 눈을 안쪽으로 들인다.
export function christmasSnowCap(inset = "10px") {
  return css`
    html[data-christmas] & {
      position: relative;
    }

    html[data-christmas] &::before,
    html[data-christmas] &::after {
      content: "";
      position: absolute;
      z-index: 1;
      top: -12px;
      left: ${inset};
      right: ${inset};
      height: 20px;
      border-radius: 12px 12px 8px 8px;
      pointer-events: none;
      -webkit-mask: ${capTile} 0 0 / 80px 20px repeat-x;
      mask: ${capTile} 0 0 / 80px 20px repeat-x;
    }

    html[data-christmas] &::before {
      background: var(--snow-cap-shade);
      -webkit-mask:
        ${capTile} 0 -1px / 80px 20px repeat-x,
        ${capTile} 0 1.5px / 80px 20px repeat-x;
      mask:
        ${capTile} 0 -1px / 80px 20px repeat-x,
        ${capTile} 0 1.5px / 80px 20px repeat-x;
    }

    html[data-christmas] &::after {
      background: linear-gradient(var(--snow-cap) 30%, var(--snow-cap-under));
    }
  `;
}
