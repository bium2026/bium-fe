/*
 * Bium 디자인 시스템의 색 토큰이다(DESIGN.md). GlobalStyle이 :root에 걸고, 컴포넌트는 var(--…)로만 쓴다.
 * 값은 토스·당근 웹에서 잰 값을 따른다. 라이트는 흰 바탕·검은 글자, 다크는 당근 웹 다크 모드의 단계다.
 * 컴포넌트 파일에서 함수·값을 함께 내보내면 Fast Refresh가 동작하지 않아 따로 둔다.
 */
import { css } from "@emotion/react";

// 라이트 테마. 남색 '내 냉장고' 카드처럼 두 테마에서 같은 모습이어야 하는 블록은 이 값을 안쪽에 다시 걸어 쓴다.
export const lightTokens = css`
  --bg: #ffffff;
  --bg-ivory: #fbf8f2;
  /* 흰 패널(라이트에서는 1px --border 테두리와 함께 쓴다) */
  --surface: #ffffff;
  /* 칩, 입력칸, 타일, 회색 칸 */
  --surface-soft: #f3f4f5;
  --text: #1a1c20;
  /* 보조 글자 */
  --text-muted: #555d6d;
  /* 부가 정보(시간, 개수). 흰 바탕에서 큰 글자나 부가 정보에만 쓴다 */
  --text-subtle: #868b94;
  --border: #d6d9de;
  --border-soft: #e6e8eb;
  /* 주요 버튼과 고른 칩 */
  --primary: #28553e;
  --on-primary: #ffffff;
  --kitchen-leaf: #36734c;
  --kitchen-caption: #ffffff;
  --kitchen-shade: #0c1918;
  --scene-accent: #ffe4ae;
  --scene-muted: #dcdad2;
  --scene-error: #ffb7aa;
  /* 누를 수 없는 버튼. 흐리게(opacity) 하면 글자가 바탕에 묻혀서, 회색 칸과 그 위에서 4:1 넘게 읽히는 글자로 따로 둔다 */
  --disabled-bg: #f3f4f5;
  --disabled-text: #737881;
  --accent: #1a1c20;
  --accent-strong: #000000;
  --accent-soft: #dceeb1;
  --danger: #f04452;
  /* 달력 칸의 살 재료 개수 배지. --danger보다 한 단계 짙게 해 흰 숫자가 4.5:1을 넘긴다 */
  --badge: #d92d3c;
  --on-badge: #ffffff;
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
  /* 영양 도넛 차트(NutritionChart)의 탄수화물·단백질·지방 조각. 라이트는 파스텔을 그대로 쓴다 */
  --chart-carbohydrate: #f3c9b6;
  --chart-protein: #c5b0f4;
  --chart-fat: #dceeb1;
  --shadow-sm: 0 4px 16px rgba(0, 0, 0, 0.06);
  --shadow-md: 0 18px 38px rgba(0, 0, 0, 0.09);
  --selection: rgba(26, 28, 32, 0.12);
  /* 모달 뒤를 덮는 막. 글자색(#1a1c20)을 55% 비치게 한 값이다 */
  --scrim: rgba(26, 28, 32, 0.55);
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
  /* 구역 점(ZoneDot) 속을 구역 색과 글자색(--text)으로 섞는 비율. 라이트는 구역 색 그대로 쓴다 */
  --zone-dot-mix: 100%;
  /* 주방 장면 속 세이지색 에나멜. 밝은 반사광과 바닥으로 갈수록 짙어지는 그늘을 겹친다. */
  --fridge-body: #b1bc8b;
  --fridge-body-light: rgba(255, 250, 219, 0.88);
  --fridge-body-shade: rgba(44, 58, 26, 0.42);
  /* 몸체가 바닥에 드리우는 그림자 */
  --fridge-shadow: rgba(54, 33, 12, 0.38);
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

// 다크 테마. 순수한 검정 대신 살짝 띄운 차가운 회색(#111215)을 바탕으로 두고, 패널·칩·테두리를 한 단계씩 밝혀 층을 나눈다.
// 글자 단계는 --surface 위에서 WCAG AA(4.5:1)를 넘긴다. 파스텔은 채도를 낮춘 중간 어두운 톤으로 바꾸되 색 이름이 보이게 하고,
// 그 위 밝은 글자(--text)가 7:1 이상으로 읽히게 한다. 냉장고 구역은 냉장(하늘)·냉동(보라)·실온(나무색)이 서로 다른 색으로 보여야 한다.
export const darkTokens = css`
  --bg: #111215;
  --bg-ivory: #0d1924;
  --surface: #1a1c20;
  --surface-soft: #26282e;
  --text: #eceef1;
  --text-muted: #b4b9c2;
  --text-subtle: #8b919b;
  --border: #3a3e46;
  --border-soft: #2a2d33;
  --primary: #bde4ad;
  --on-primary: #132419;
  --kitchen-leaf: #addd9e;
  --kitchen-caption: #ffffff;
  --kitchen-shade: #071222;
  --scene-accent: #c7e5ff;
  --scene-muted: #d0dce8;
  --scene-error: #ffb7b1;
  /* --surface 위에서 칸이 보이고, 글자는 칸 위에서 5.5:1을 넘긴다 */
  --disabled-bg: #2a2d33;
  --disabled-text: #a3a8b1;
  --accent: #eceef1;
  --accent-strong: #ffffff;
  --accent-soft: #3e4c27;
  --danger: #ff6b6b;
  /* 다크에서도 흰 숫자가 4.5:1을 넘도록 --danger 대신 짙은 빨강을 쓴다 */
  --badge: #d92d3c;
  --on-badge: #ffffff;
  --warning: #ffa24d;
  --success: #3ccf91;
  --block-lime: #3e4c27;
  --block-lilac: #3c3566;
  --block-cream: #574531;
  --block-pink: #4f3540;
  --block-mint: #1f4a3c;
  --block-coral: #55392e;
  --block-navy: #29274f;
  --accent-magenta: #ff5f9e;
  /* 다크의 --block-* 는 바탕과 밝기가 비슷해 도넛 조각이 묻히므로, 같은 색 이름의 밝은 톤으로 따로 둔다 */
  --chart-carbohydrate: #ec9a7c;
  --chart-protein: #a792ee;
  --chart-fat: #b2cf72;
  --shadow-sm: 0 0 0 1px rgba(255, 255, 255, 0.03), 0 4px 14px rgba(0, 0, 0, 0.32);
  --shadow-md: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 16px 36px rgba(0, 0, 0, 0.44);
  --selection: rgba(236, 238, 241, 0.2);
  /* 밝은 글자색으로 덮으면 화면이 뿌옇게 떠서, 다크에서는 검게 가라앉힌다 */
  --scrim: rgba(0, 0, 0, 0.6);
  --shelf-plank: rgba(255, 255, 255, 0.08);
  /* 구역 색을 거의 그대로 문 안쪽 판에 쓰고, 테두리·찬 바람 장식은 밝은 글자색을 조금 섞어 바탕 위에서 보이게 한다 */
  --fridge-tone-mix: 85%;
  --fridge-frame-mix: 70%;
  /* 바탕색(--surface)으로 그리면 짙은 얼룩이 되어 옅은 흰빛으로 그린다 */
  --fridge-glow: rgba(255, 255, 255, 0.12);
  /* 냉장고 구역 색. 파스텔과 같은 밝기의 중간 어두운 톤으로, 냉장은 하늘색·냉동은 보라·실온은 따뜻한 나무색이 보이게 한다 */
  --zone-fridge: #24455f;
  --zone-freezer: #3c3566;
  --zone-pantry: #574531;
  /* 짙은 구역 색 그대로면 점이 바탕에 묻혀서, 글자색을 섞어 한 단계 밝힌다 */
  --zone-dot-mix: 60%;
  --fridge-body: #304c48;
  --fridge-body-light: rgba(191, 222, 255, 0.32);
  --fridge-body-shade: rgba(0, 0, 0, 0.42);
  --fridge-shadow: rgba(0, 0, 0, 0.55);
  --fridge-ink: #07080a;
  --fridge-shelf-edge: rgba(255, 255, 255, 0.24);
  --fridge-gold: #c4973f;
  --fridge-gold-light: #e2bf72;
  --fridge-gold-shade: #7a5519;
  --fridge-item-shadow: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 6px 14px -6px rgba(0, 0, 0, 0.55);
  color-scheme: dark;
`;

// 크리스마스 테마. 라이트·다크와 따로 <html data-christmas>로 겹쳐 걸고, 꺼져 있으면 아무것도 바꾸지 않는다.
// 라이트는 맑은 눈빛 톤: 거의 흰색에 아주 옅은 차가운 기운이 도는 바탕, 흰 패널, 짙은 상록 초록 버튼, 베리 빨강·금색은 장식에만 쓴다.
// 냉장고 구역·유통기한 상태색·차트처럼 뜻이 있는 색(--zone-*, --danger, --warning, --success, --badge, --chart-*, --fridge-*)은 덮지 않는다.
// 아래 --xmas-*, --snow*, 캐릭터 색은 크리스마스 장식(src/components/Christmas)만 쓴다. 다크는 다른 값만 christmasDarkTokens에서 다시 건다.
export const christmasLightTokens = css`
  --bg: #f7f9fc;
  --bg-ivory: #f7f9fc;
  --surface: #ffffff;
  --surface-soft: #eff3f8;
  /* 글자는 패널 위 16:1, 보조 글자 7:1, 부가 정보는 바탕 위에서도 5:1을 넘긴다 */
  --text: #16202a;
  --text-muted: #4a5765;
  --text-subtle: #5a6775;
  --border: #d9e2ec;
  --border-soft: #e7edf4;
  /* 주요 버튼은 짙은 상록 초록 + 흰 글자(8:1) */
  --primary: #1e5a43;
  --on-primary: #ffffff;
  --disabled-bg: #eff3f8;
  --disabled-text: #5a6775;
  --accent: #b3202b;
  --accent-strong: #8e1821;
  --accent-soft: #f6dadc;
  --shadow-sm: 0 4px 16px rgba(22, 32, 42, 0.06);
  --shadow-md: 0 18px 38px rgba(22, 32, 42, 0.1);
  --selection: rgba(30, 90, 67, 0.16);
  --scrim: rgba(16, 24, 34, 0.55);

  /* 장식 포인트 색 */
  --xmas-red: #d23a40;
  --xmas-red-deep: #a8242d;
  --xmas-green: #2f8a60;
  --xmas-green-deep: #1e5a43;
  --xmas-gold: #f0bf4c;
  --xmas-gold-deep: #c18a1c;
  /* 전구 빛 */
  --xmas-glow-red: rgba(255, 92, 92, 0.55);
  --xmas-glow-green: rgba(86, 214, 140, 0.5);
  --xmas-glow-gold: rgba(255, 210, 90, 0.6);
  --xmas-glow-blue: rgba(110, 168, 255, 0.5);
  /* 흐릿한 빛 망울(냉장고 뒤, 화면 가장자리) */
  --xmas-bokeh-gold: rgba(255, 214, 140, 0.32);
  --xmas-bokeh-pink: rgba(255, 182, 198, 0.3);
  --xmas-bokeh-sky: rgba(160, 205, 255, 0.32);
  /* 몽환적인 공기(ChristmasAtmosphere): 화면 위·가장자리를 감싸는 빛 안개와 아주 옅은 빛 띠. 콘텐츠 뒤에만 깐다 */
  --xmas-haze-warm: rgba(255, 226, 196, 0.6);
  --xmas-haze-pink: rgba(255, 212, 224, 0.55);
  --xmas-haze-sky: rgba(204, 226, 250, 0.6);
  --xmas-aurora-1: rgba(255, 200, 214, 0.28);
  --xmas-aurora-2: rgba(196, 222, 255, 0.3);
  /* 내리는 눈. 흰 눈송이에 옅은 푸른 테두리를 둘러 흰 바탕·흰 패널 위에서도 부드럽게 보이게 한다 */
  --snow: #ffffff;
  --snow-edge: rgba(118, 150, 186, 0.55);
  /* 쌓인 눈(헤더 처마·패널 덮개) 면, 아랫입술처럼 비치는 테두리, 아래로 번지는 옅은 그림자 */
  --snow-cap: #ffffff;
  --snow-cap-shade: #b6c9dc;
  --snow-cap-shadow: rgba(70, 108, 150, 0.2);
  /* 고드름 끝의 얼음빛 */
  --xmas-ice: #bcdaf2;
  /* 화면 아래 눈 언덕. 뒤 언덕은 옅은 그늘 눈, 앞 언덕은 흰 눈이고 앞 언덕 윗선 위로 옅은 푸른 그림자가 진다 */
  --snow-hill-back: #e1eaf4;
  --snow-hill-front: #ffffff;
  --snow-hill-shadow: rgba(92, 130, 172, 0.18);
  /* 캐릭터 */
  --xmas-ink: #3a2b26;
  --xmas-skin: #fcd9bd;
  --xmas-cheek: #f6a3a3;
  --xmas-fur: #ffffff;
  --xmas-fur-shade: #dbe6ee;
  --xmas-reindeer: #b07547;
  --xmas-reindeer-deep: #8a5631;
  --xmas-reindeer-light: #efd3b0;
  --xmas-antler: #7d5333;
  --xmas-nose: #ef3b45;
  --xmas-nose-glow: rgba(255, 80, 90, 0.5);
  --xmas-carrot: #f28a2e;
  --xmas-trunk: #8a5a36;
  --xmas-tree: #2f8a60;
  --xmas-tree-deep: #1f6a49;
  --xmas-tree-light: #49a877;
  --xmas-ornament-blue: #5b8fd6;
  /* 썰매를 쫓는 연두색 꼬마 괴물(몸, 팔다리·점무늬, 배) */
  --xmas-monster: #9bd46a;
  --xmas-monster-deep: #5e9e3c;
  --xmas-monster-light: #d6f0bb;
`;

// 다크 크리스마스. 한밤 겨울 하늘 남색 바탕에 별빛 금색·민트 초록 포인트를 둔다.
// 여기 없는 캐릭터 색(--xmas-ink, --xmas-skin, --xmas-cheek, --xmas-reindeer*, --xmas-nose*, --xmas-carrot, --xmas-trunk, --xmas-tree*, --xmas-ornament-blue, --xmas-glow-*)은
// 두 테마에서 같아 christmasLightTokens 값을 그대로 쓴다.
export const christmasDarkTokens = css`
  --bg: #0b1620;
  --bg-ivory: #0b1620;
  --surface: #13232f;
  --surface-soft: #1c3040;
  /* 글자는 패널 위 14:1, 보조 글자 7:1, 부가 정보 5.8:1 */
  --text: #eef3f1;
  --text-muted: #9db0aa;
  --text-subtle: #8b9fa8;
  --border: #2a4152;
  --border-soft: #1e3342;
  /* 민트 초록 버튼 + 짙은 글자(9.6:1) */
  --primary: #6ccb9b;
  --on-primary: #08130e;
  --disabled-bg: #1e3342;
  --disabled-text: #9db0aa;
  --accent: #f0cb6e;
  --accent-strong: #ffe39a;
  --accent-soft: #3a3320;
  --shadow-sm: 0 0 0 1px rgba(255, 255, 255, 0.03), 0 4px 14px rgba(0, 0, 0, 0.4);
  --shadow-md: 0 0 0 1px rgba(255, 255, 255, 0.04), 0 16px 36px rgba(0, 0, 0, 0.5);
  --selection: rgba(108, 203, 155, 0.24);
  --scrim: rgba(2, 8, 14, 0.66);

  --xmas-red: #e2484e;
  --xmas-red-deep: #b02f36;
  --xmas-green: #3e9e70;
  --xmas-green-deep: #2a7653;
  --xmas-gold: #f5cf6b;
  --xmas-gold-deep: #c9952a;
  /* 어두운 하늘에서는 흰 눈이 잘 보여 눈송이 테두리를 두지 않는다 */
  --snow: #f4f8fb;
  --snow-edge: rgba(244, 248, 251, 0);
  --snow-cap: #e9f1f6;
  --snow-cap-shade: #a9bfcf;
  --snow-cap-shadow: rgba(0, 6, 12, 0.45);
  --xmas-ice: #8fb8d6;
  --xmas-bokeh-gold: rgba(255, 208, 110, 0.3);
  --xmas-bokeh-pink: rgba(255, 132, 156, 0.24);
  --xmas-bokeh-sky: rgba(128, 188, 255, 0.28);
  /* 밤하늘: 남색 빛 안개와 아주 옅은 초록·푸른 오로라 띠 */
  --xmas-haze-warm: rgba(58, 84, 150, 0.42);
  --xmas-haze-pink: rgba(92, 70, 150, 0.32);
  --xmas-haze-sky: rgba(24, 70, 104, 0.5);
  --xmas-aurora-1: rgba(84, 230, 170, 0.15);
  --xmas-aurora-2: rgba(116, 146, 255, 0.14);
  --snow-hill-back: #22394a;
  --snow-hill-front: #dfe9f0;
  --snow-hill-shadow: rgba(2, 8, 14, 0.4);
  --xmas-fur: #f4f8fb;
  --xmas-fur-shade: #c9d7e1;
  --xmas-monster: #8fcb5e;
  --xmas-monster-deep: #5a9c39;
  --xmas-monster-light: #c8e8a8;
`;
