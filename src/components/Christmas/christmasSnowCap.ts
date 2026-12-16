/*
 * 크리스마스 테마에서 패널 윗변에 소복이 쌓인 눈 덮개다.
 * 패널 styled 안에 `${christmasSnowCap()}`로 넣으면 <html data-christmas>일 때만 걸리고, 꺼져 있으면 아무것도 바꾸지 않는다.
 * 눈 모양은 한 마디짜리 SVG를 mask로 가로 반복해 패널 폭이 달라도 자연스럽게 이어지고, 색은 토큰으로 칠한다.
 * 양 끝은 border-radius로 둥글게 깎아 패널 모서리에 얹힌 눈 더미처럼 보이게 한다.
 * ::before는 같은 모양을 위아래로 밀어 겹친 테두리와 아래로 번진 옅은 그림자, ::after는 그 위의 눈이다.
 * mask는 filter보다 나중에 적용되어 drop-shadow가 잘리므로 그늘을 따로 그린다.
 */
import { css } from "@emotion/react";

function svgUrl(svg: string) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// 160×36 한 마디. 위는 높낮이가 다른 둥근 눈 봉우리, y=24 아래로는 패널 테두리 아래로 흘러내린 눈 방울 셋이다.
// 양 끝 높이(위 12, 아래 24)를 맞춰 이어 붙인다.
const capPath =
  "M0 12C6 7 14 4.5 22 7C27 2 39 1 46 5.5C51 3.5 58 4.5 62 8.5C68 5.5 76 6 80 9C86 3 98 1.5 106 6C112 4 120 5 124 9C131 5 142 4 150 8C154 7.5 158 10 160 12V24C156 25 151 26 146 25H142C140 25 139.5 27 139.5 30C139.5 34.5 133 34.5 133 30C133 27 132.5 25 131 25C122 28 112 28 104 25.5H98C96 25.5 95.5 26.5 95.5 28.5C95.5 32 90 32 90 28.5C90 26.5 89.5 25.5 88 25.5C80 28 70 27.5 62 25H54C51.5 25 51 28 51 32C51 36 44 36 44 32C44 28 43.5 25 41.5 25C32 28.5 20 28.5 12 25.5C8 24.5 4 24 0 24Z";

const capTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 36"><path d="${capPath}" fill="#000"/></svg>`,
);

// 아래로 번지는 옅은 그림자용. 같은 모양을 반투명하게 칠해 mask 알파로 옅게 만든다.
const capShadowTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 36"><path d="${capPath}" fill="#000" fill-opacity="0.35"/></svg>`,
);

// 헤더 아래에 매달리는 눈 처마. 위는 헤더 아랫변에 붙고, 아래는 높낮이가 다른 덩어리와 고드름처럼 흘러내린 눈 방울이다.
const driftPath =
  "M0 0H160V8C154 8 150 12.5 144 12.5C138 12.5 136 9 131 9H127.5C126.5 9 126 11 126 14C126 19.5 120 19.5 120 14C120 11 119.5 9 118 9C112 9 110 14 102 14C94 14 92 8 86 8C80 8 78 13 72 13C66 13 64 9 58 9H55C54 9 53.5 11.5 53.5 15C53.5 22 46.5 22 46.5 15C46.5 11.5 46 9 45 9C40 9 36 13 30 13C24 13 20 8 14 8C8 8 6 8 0 8Z";

export const driftTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 26"><path d="${driftPath}" fill="#000"/></svg>`,
);

export const driftShadowTile = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 26"><path d="${driftPath}" fill="#000" fill-opacity="0.35"/></svg>`,
);

// 헤더 아래에 붙어 따라오는 패널(position: sticky)의 top. 평소 80px이지만 크리스마스에는 헤더(56px) 아래 전구 줄(약 48px)과
// 패널 윗변 눈 덮개(18px)가 가리지 않게 더 내린다. 패널 styled 안에서 `html[data-christmas] & { top: ... }`로 쓴다.
export const CHRISTMAS_STICKY_TOP = "120px";

// inset: 패널 모서리가 둥근 만큼 눈을 안쪽으로 들인다.
export function christmasSnowCap(inset = "6px") {
  return css`
    html[data-christmas] & {
      position: relative;
    }

    html[data-christmas] &::before,
    html[data-christmas] &::after {
      content: "";
      position: absolute;
      z-index: 1;
      top: -18px;
      left: ${inset};
      right: ${inset};
      height: 36px;
      border-radius: 18px 18px 12px 12px / 20px 20px 12px 12px;
      pointer-events: none;
      -webkit-mask: ${capTile} 0 0 / 160px 36px repeat-x;
      mask: ${capTile} 0 0 / 160px 36px repeat-x;
    }

    /* 테두리(위 1px, 아래 1.5px)와 아래로 3.5px 번진 옅은 그림자. 좌우로 1px 넓혀 둥근 끝에도 테두리가 돈다 */
    html[data-christmas] &::before {
      left: calc(${inset} - 1px);
      right: calc(${inset} - 1px);
      height: 40px;
      background: var(--snow-cap-shade);
      -webkit-mask:
        ${capTile} 1px -1px / 160px 36px repeat-x,
        ${capTile} 1px 1.5px / 160px 36px repeat-x,
        ${capShadowTile} 1px 3.5px / 160px 36px repeat-x;
      mask:
        ${capTile} 1px -1px / 160px 36px repeat-x,
        ${capTile} 1px 1.5px / 160px 36px repeat-x,
        ${capShadowTile} 1px 3.5px / 160px 36px repeat-x;
    }

    /* 윗면은 눈 색, 패널 테두리 아래로 흘러내린 쪽은 그늘진 눈 색으로 물들여 두께를 보인다 */
    html[data-christmas] &::after {
      background: linear-gradient(var(--snow-cap) 45%, var(--snow-cap-under) 92%);
    }
  `;
}
