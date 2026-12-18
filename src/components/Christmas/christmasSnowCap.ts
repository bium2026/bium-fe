/*
 * 크리스마스 테마에서 패널 윗변에 소복이 얹힌 눈 덮개다.
 * 패널 styled 안에 `${christmasSnowCap()}`로 넣으면 <html data-christmas>일 때만 걸리고, 꺼져 있으면 아무것도 바꾸지 않는다.
 *
 * ::after는 눈 이불이다. 패널 바깥 윗변에 정확히 맞춘 상자의 윗 테두리만 눈 색으로 칠하고,
 * 위 두 모서리 둥글기를 가로는 패널과 같게, 세로는 눈 두께만큼 크게 잡는다. 그러면 테두리 안쪽 선은 패널 모서리 곡선과 똑같고,
 * 바깥 선은 가운데에서 눈 두께만큼 위에 있다가 모서리를 따라 내려가며 얇아져 패널 옆면에서 0이 된다.
 * ::before는 이불 아래로 흘러내린 눈 방울 하나와 그 옆의 작은 방울 하나(box-shadow로 복제)다.
 * 둘 다 filter로 옅은 테두리, 아랫입술처럼 비치는 그늘 한 줄, 아래로 번진 그림자를 그려 흰 바탕·흰 패널 위에서도 눈 덩어리로 읽힌다.
 */
import { css } from "@emotion/react";

// 헤더 아래에 붙어 따라오는 패널(position: sticky)의 top. 평소 80px이지만 크리스마스에는 헤더(56px) 아래 전구 줄(약 34px)과
// 패널 윗변 눈 덮개(9px)가 가리지 않게 더 내린다. 패널 styled 안에서 `html[data-christmas] & { top: ... }`로 쓴다.
export const CHRISTMAS_STICKY_TOP = "112px";

/**
 * radius: 패널 모서리 둥글기, mobileRadius: 760px 이하에서의 둥글기, border: 패널 테두리 두께.
 * 눈 이불이 패널 바깥 윤곽(테두리 포함)에 딱 맞도록 세 값을 패널과 같게 넘긴다.
 */
export function christmasSnowCap(radius = "16px", mobileRadius = radius, border = "1px") {
  return css`
    html[data-christmas] & {
      --snow-cap-radius: ${radius};
      --snow-cap-depth: 9px;
      position: relative;
    }

    @media (max-width: 760px) {
      html[data-christmas] & {
        --snow-cap-radius: ${mobileRadius};
        --snow-cap-depth: 7px;
      }
    }

    html[data-christmas] &::before,
    html[data-christmas] &::after {
      content: "";
      position: absolute;
      z-index: 1;
      box-sizing: border-box;
      pointer-events: none;
      filter: drop-shadow(0 0 0.5px var(--snow-cap-shade)) drop-shadow(0 1.5px 0 var(--snow-cap-shade))
        drop-shadow(0 3px 4px var(--snow-cap-shadow));
    }

    html[data-christmas] &::after {
      top: calc(-${border} - var(--snow-cap-depth));
      left: -${border};
      right: -${border};
      height: calc(var(--snow-cap-radius) + var(--snow-cap-depth));
      border-top: var(--snow-cap-depth) solid var(--snow-cap);
      /* 위 두 모서리만 둥글린다. 네 모서리에 다 걸면 위·아래 세로 둥글기 합이 상자 높이를 넘어 브라우저가 반으로 줄여 버려 패널 곡선과 어긋난다 */
      border-radius:
        var(--snow-cap-radius) var(--snow-cap-radius) 0 0 /
        calc(var(--snow-cap-radius) + var(--snow-cap-depth)) calc(var(--snow-cap-radius) + var(--snow-cap-depth)) 0 0;
    }

    /* 흘러내린 눈 방울. 위끝은 이불 속에 묻히고(이불이 나중에 그려져 덮는다) 아래끝만 패널 윗변 아래로 둥글게 내려온다 */
    html[data-christmas] &::before {
      top: calc(-${border} - 4px);
      left: 24%;
      width: 7px;
      height: calc(var(--snow-cap-depth) + 7px);
      border-radius: 0 0 3.5px 3.5px / 0 0 5px 5px;
      background: var(--snow-cap);
      box-shadow: 11px -4px 0 -1.5px var(--snow-cap);
    }
  `;
}
