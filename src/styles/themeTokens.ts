/*
 * Bium 디자인 시스템의 색 토큰이다(DESIGN.md). GlobalStyle이 :root에 걸고, 컴포넌트는 var(--…)로만 쓴다.
 * 컴포넌트 파일에서 함수·값을 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { css } from "@emotion/react";

// 라이트 테마. 살짝 따뜻한 종이색 바탕에 흰 면을 올리고, 파스텔 블록은 냉장고 구역과 카드 색으로만 쓴다.
// 남색 '내 냉장고' 카드처럼 두 테마에서 같은 모습이어야 하는 블록은 이 값을 안쪽에 다시 걸어 쓴다.
export const lightTokens = css`
  --bg: #fafaf7;
  --bg-ivory: #f8f6ee;
  --surface: #ffffff;
  --surface-soft: #f3f3ee;
  --text: #1a1b17;
  --text-muted: #5f6159;
  --border: #e3e3dc;
  --border-soft: #eeeee8;
  --accent: #1a1b17;
  --accent-strong: #000000;
  --accent-soft: #e2f0b4;
  --block-lime: #e2f0b4;
  --block-lilac: #d8cdf6;
  --block-cream: #f2ead4;
  --block-pink: #f4d9d7;
  --block-mint: #cfe8d4;
  --block-coral: #f6d2c1;
  --block-navy: #232046;
  --accent-magenta: #e5357c;
  --warning: #e8792f;
  --success: #1e9b4a;
  --shadow-sm: 0 1px 2px rgba(26, 27, 23, 0.04), 0 4px 14px rgba(26, 27, 23, 0.05);
  --shadow-md: 0 2px 6px rgba(26, 27, 23, 0.05), 0 16px 36px rgba(26, 27, 23, 0.08);
  --selection: rgba(170, 205, 60, 0.35);
  /* 냉장고 선반 판. 라이트에서는 흰 판, 다크에서는 구역 색보다 밝은 판으로 그린다. */
  --shelf-plank: #ffffff;
  color-scheme: light;
`;

// 다크 테마. 올리브 기가 도는 짙은 숯색 바탕에서 위로 올라오는 면일수록 한 단계씩 밝힌다.
// 파스텔 블록은 같은 색의 짙은 톤으로 바꿔 그 위의 밝은 글자가 읽히게 한다.
export const darkTokens = css`
  --bg: #111210;
  --bg-ivory: #131411;
  --surface: #1a1b18;
  --surface-soft: #24251f;
  --text: #ecece6;
  --text-muted: #a3a59a;
  --border: #31332c;
  --border-soft: #272922;
  --accent: #ecece6;
  --accent-strong: #ffffff;
  --accent-soft: #33401b;
  --block-lime: #2f3a19;
  --block-lilac: #2c2743;
  --block-cream: #322c1d;
  --block-pink: #3f2527;
  --block-mint: #1b3324;
  --block-coral: #3e291e;
  --block-navy: #25234b;
  --accent-magenta: #ff5f9e;
  --warning: #ff9d55;
  --success: #4fcf7e;
  --shadow-sm: 0 0 0 1px rgba(255, 255, 255, 0.03), 0 4px 14px rgba(0, 0, 0, 0.35);
  --shadow-md: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 16px 36px rgba(0, 0, 0, 0.45);
  --selection: rgba(200, 232, 107, 0.28);
  --shelf-plank: #3c3f36;
  color-scheme: dark;
`;
