/*
 * Bium 디자인 시스템의 색 토큰이다(DESIGN.md). GlobalStyle이 :root에 걸고, 컴포넌트는 var(--…)로만 쓴다.
 * 값은 토스·당근 웹에서 잰 값을 따른다. 라이트는 흰 바탕·검은 글자, 다크는 당근 웹 다크 모드의 단계다.
 * 컴포넌트 파일에서 함수·값을 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { css } from "@emotion/react";

// 라이트 테마. 남색 '내 냉장고' 카드처럼 두 테마에서 같은 모습이어야 하는 블록은 이 값을 안쪽에 다시 걸어 쓴다.
export const lightTokens = css`
  --bg: #ffffff;
  --bg-ivory: #ffffff;
  /* 흰 패널(라이트에서는 1px --border 테두리와 함께 쓴다) */
  --surface: #ffffff;
  /* 칩, 입력칸, 타일, 회색 칸 */
  --surface-soft: #f3f4f5;
  --text: #1a1c20;
  /* 보조 글자 */
  --text-muted: #555d6d;
  /* 부가 정보(시간, 개수). 흰 바탕에서 큰 글자나 부가 정보에만 쓴다 */
  --text-subtle: #868b94;
  --border: #e9ebee;
  --border-soft: #f1f2f4;
  /* 주요 버튼과 고른 칩 */
  --primary: #1a1c20;
  --on-primary: #ffffff;
  --accent: #1a1c20;
  --accent-strong: #000000;
  --accent-soft: #dceeb1;
  --danger: #f04452;
  --warning: #e8760b;
  --success: #12b886;
  /* 작은 표시용 파스텔. 큰 면에는 쓰지 않는다(냉장고 구역은 아래 --zone-* 색을 쓴다) */
  --block-lime: #dceeb1;
  --block-lilac: #c5b0f4;
  --block-cream: #f4ecd6;
  --block-pink: #efd4d4;
  --block-mint: #c8e6cd;
  --block-coral: #f3c9b6;
  --block-navy: #1f1d3d;
  --accent-magenta: #ff3d8b;
  --shadow-sm: 0 4px 16px rgba(0, 0, 0, 0.06);
  --shadow-md: 0 18px 38px rgba(0, 0, 0, 0.09);
  --selection: rgba(26, 28, 32, 0.12);
  /* 냉장고 선반 판 */
  --shelf-plank: #ffffff;
  /* 냉장고 구역 색을 바탕(--surface)·글자(--text)와 섞는 비율. 몸체 색과 테두리 색을 만든다(FridgeBoard) */
  --fridge-tone-mix: 65%;
  --fridge-frame-mix: 82%;
  /* 냉장고 안 찬 공기·눈송이·서리 빛 */
  --fridge-glow: #ffffff;
  /* 냉장고 구역 색(fridgeZones). 냉장은 맑은 하늘색, 냉동은 연보라, 실온은 크림으로 셋을 같은 밝기에 맞춘다 */
  --zone-fridge: #d5e9fa;
  --zone-freezer: #ddd4f7;
  --zone-pantry: #f6e9cc;
  /* 3D 클레이 냉장고(FridgeBoard). 몸체·문은 분홍기 도는 따뜻한 흰색이고, 왼쪽 위 빛과 오른쪽 아래 그늘을 겹쳐 말랑하게 보인다 */
  --fridge-body: #faf0ea;
  --fridge-body-light: rgba(255, 255, 255, 0.95);
  --fridge-body-shade: rgba(150, 100, 80, 0.27);
  /* 몸체가 바닥에 드리우는 그림자 */
  --fridge-shadow: rgba(110, 72, 56, 0.24);
  /* 구역 색과 섞어 안쪽 벽 그늘을 만드는 짙은 색 */
  --fridge-ink: #4b3a34;
  /* 유리 선반 앞쪽 모서리 빛 */
  --fridge-shelf-edge: #ffffff;
  /* 손잡이·경첩·다리의 머스터드 금색과 그 빛·그늘 */
  --fridge-gold: #dcab48;
  --fridge-gold-light: #f7dc93;
  --fridge-gold-shade: #a9792a;
  /* 냉장고 안 재료 카드의 부드러운 그림자 */
  --fridge-item-shadow: 0 6px 14px -8px rgba(110, 72, 56, 0.32), 0 1px 2px rgba(110, 72, 56, 0.08);
  color-scheme: light;
`;

// 다크 테마. 당근 웹 다크 모드에서 잰 값(#000, #16171b, #1d2025, #2b2e35, 글자 #f3f4f5·#dcdee3·#868b94).
// 파스텔은 같은 색의 짙은 톤으로 바꿔 그 위 밝은 글자가 읽히게 한다.
export const darkTokens = css`
  --bg: #000000;
  --bg-ivory: #000000;
  --surface: #16171b;
  --surface-soft: #2b2e35;
  --text: #f3f4f5;
  --text-muted: #dcdee3;
  --text-subtle: #868b94;
  --border: #2b2e35;
  --border-soft: #1d2025;
  --primary: #f3f4f5;
  --on-primary: #16171b;
  --accent: #f3f4f5;
  --accent-strong: #ffffff;
  --accent-soft: #2f3a19;
  --danger: #ff6b6b;
  --warning: #ffa24d;
  --success: #3ccf91;
  --block-lime: #2f3a19;
  --block-lilac: #2c2743;
  --block-cream: #322c1d;
  --block-pink: #3f2527;
  --block-mint: #1b3324;
  --block-coral: #3e291e;
  --block-navy: #25234b;
  --accent-magenta: #ff5f9e;
  --shadow-sm: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 4px 14px rgba(0, 0, 0, 0.4);
  --shadow-md: 0 0 0 1px rgba(255, 255, 255, 0.05), 0 16px 36px rgba(0, 0, 0, 0.5);
  --selection: rgba(243, 244, 245, 0.2);
  --shelf-plank: rgba(255, 255, 255, 0.07);
  /* 짙은 구역 색을 덜 흐리고 테두리는 밝게 해, 검은 바탕 위에서 냉장고 윤곽이 보이게 한다 */
  --fridge-tone-mix: 85%;
  --fridge-frame-mix: 72%;
  /* 바탕색(--surface)으로 그리면 검은 얼룩이 되어 옅은 흰빛으로 그린다 */
  --fridge-glow: rgba(255, 255, 255, 0.14);
  --zone-fridge: #1a2d41;
  --zone-freezer: #2c2744;
  --zone-pantry: #332c1c;
  /* 검은 바탕에서 흰 냉장고는 눈부셔서 따뜻한 짙은 회색 클레이로 그린다 */
  --fridge-body: #2a2726;
  --fridge-body-light: rgba(255, 255, 255, 0.09);
  --fridge-body-shade: rgba(0, 0, 0, 0.45);
  --fridge-shadow: rgba(0, 0, 0, 0.6);
  --fridge-ink: #000000;
  --fridge-shelf-edge: rgba(255, 255, 255, 0.22);
  --fridge-gold: #c4973f;
  --fridge-gold-light: #e2bf72;
  --fridge-gold-shade: #7a5519;
  --fridge-item-shadow: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 6px 14px -6px rgba(0, 0, 0, 0.6);
  color-scheme: dark;
`;
