# Bium 디자인 시스템

화면을 만들거나 고칠 때 이 문서와 `src/styles/themeTokens.ts`를 먼저 본다.
해 질 무렵과 달밤의 주방을 로그인부터 냉장고까지 이어 보여 준다. 목록 화면은 흰 패널과 작은 주방 소품으로 구성하고, 냉장고의 구역 색, 양쪽 문칸과 선반 구조를 유지한다.

## 1. 원칙
1. **흰 바탕 위 글자로 시작한다.** 페이지 머리에 색 상자(파스텔·짙은 색)를 두지 않는다. 제목은 28/700, 자간 -0.6px.
2. **제목마다 설명 문장을 붙이지 않는다.** 꼭 필요한 안내만 한 줄, 14px `--text-subtle`.
3. **내용은 흰 패널 안에.** 패널은 `--surface` + 1px `--border`, 모서리 16. 큰 화면은 본문 + 오른쪽 340px 보조 패널(당근 웹 구조), 760px 이하에서는 아래로 내린다.
4. **주요 버튼은 화면에 하나.** `--primary` 바탕 알약(높이 44). 나머지는 1px `--border` 테두리 알약이나 `--surface-soft` 바탕.
5. **고른 칩·탭은 뒤집는다.** `--primary` 바탕 + `--on-primary` 글자. 강조색으로 칠하지 않는다.
6. **작은 칩·배지는 테두리 칩으로.** 공용 `src/components/Common/Chip.tsx`(크기 sm 22·md 30, GitHub Primer Label 기준)를 쓰고 바탕을 파스텔로 칠하지 않는다.
   - `outline`: `--surface` 바탕 + 1px `--border` + `--text` 글자. 이름표와 누르는 칩(필터·선택이 아닌 행동 칩)은 테두리만 둔다. tone을 주면 안의 `<strong>`(곧 먹어야 할 재료 칩의 D-5 등)만 상태 색과 `--text`를 섞은 글자색이 된다.
   - `status`: 상태 칩(D-day, 담김, 피버타임 등). 테두리 + 앞에 6px 의미 색 점, 글자는 `--text`.
   - `solid`: 오늘까지(D-day)와 지난 것만 `--danger`를 옅게 섞어(14%) 바탕을 채우고 글자는 `color-mix(in srgb, var(--danger) 70%, var(--text))`로 4.5:1을 지킨다.
   - 유통기한 표기와 급함 색은 `src/components/Common/expiry.ts` 한 곳에서 정한다(`formatDday`, `getExpiryChip`, `getFreshness`). 냉장고 배지·유통기한 막대, 피드 냉장고, 레시피의 곧 먹어야 할 재료 칩, 장본 음식 칩, 알림 설정 칩이 모두 이 기준을 쓴다.

     | 남은 날 | 표기 | 단계(`Freshness`) | 칩 | 막대 |
     | --- | --- | --- | --- | --- |
     | 지남 | `D+n` | `expired` | `solid` + `danger` | 그리지 않음 |
     | 오늘 | `D-day` | `urgent` | `solid` + `danger` | `--danger` |
     | 1~3일 | `D-1`~`D-3` | `urgent` | `status` + `danger` | `--danger` |
     | 4~5일 | `D-4`~`D-5` | `soon` | `status` + `warning` | `--warning` |
     | 6일부터 | `D-6`~ | `safe` | `status` + `success` | `--success` |

     냉장고 카드 애니메이션도 같은 단계를 따른다(`urgent` 흔들림·냄새, `soon` 통통 튀기). `urgent`가 D-3까지인 것은 유통기한 알림 범위와 맞춘 것이다.

     유통기한이 아닌 날짜(장보기 달력의 지난 구매일 등)는 "N일 지남"처럼 문장으로 쓴다.
   - 냉장고 구역 색은 작은 점(`Common/ZoneDot.tsx`)으로만 남긴다. 파스텔 면은 작은 타일과 냉장고 구역에만 쓴다.
7. **빈 상태는 글자 한 줄 + 행동 버튼.** 회색 빈 상자를 두지 않는다.
8. **이모지는 재료 데이터에만.** 아이콘은 lucide-react.

## 2. 색 토큰 (`src/styles/themeTokens.ts`)
| 토큰 | 라이트 | 다크 | 쓰는 곳 |
| --- | --- | --- | --- |
| `--bg` | `#ffffff` | `#111215` | 화면 바탕 |
| `--surface` | `#ffffff` | `#1a1c20` | 패널, 카드, 헤더 |
| `--surface-soft` | `#f3f4f5` | `#26282e` | 칩, 입력칸, 타일, 회색 칸 |
| `--text` | `#1a1c20` | `#eceef1` | 본문 |
| `--text-muted` | `#555d6d` | `#b4b9c2` | 보조 글자 |
| `--text-subtle` | `#868b94` | `#8b919b` | 시간·개수 같은 부가 정보 |
| `--border` / `--border-soft` | `#d6d9de` / `#e6e8eb` | `#3a3e46` / `#2a2d33` | 테두리, 구분선 |
| `--primary` / `--on-primary` | `#28553e` / `#ffffff` | `#bde4ad` / `#132419` | 주요 버튼, 고른 칩, 브랜드 |
| `--bg-ivory` | `#fbf8f2` | `#0d1924` | 주방 배경 바탕 |
| `--kitchen-leaf` | `#36734c` | `#addd9e` | 냉장고 재료 강조 |
| `--kitchen-caption` / `--kitchen-shade` | `#ffffff` / `#0c1918` | `#ffffff` / `#071222` | 주방 장면 글자와 그늘 |
| `--scene-accent` | `#ffe4ae` | `#c7e5ff` | 로그인·회원가입 버튼과 링크 |
| `--scene-muted` / `--scene-error` | `#dcdad2` / `#ffb7aa` | `#d0dce8` / `#ffb7b1` | 입력 안내와 오류 |
| `--fridge-body` | `#b1bc8b` | `#304c48` | 냉장고 몸체와 문 |
| `--disabled-bg` / `--disabled-text` | `#f3f4f5` / `#737881` | `#2a2d33` / `#a3a8b1` | 누를 수 없는 버튼(흐리게 하지 않고 이 바탕·글자로 바꾼다) |
| `--danger` / `--warning` / `--success` | `#f04452` / `#e8760b` / `#12b886` | `#ff6b6b` / `#ffa24d` / `#3ccf91` | 임박, 곧, 여유·완료 (칩에서는 `--text`와 섞은 글자색으로) |
| `--block-*` | 파스텔 | 채도를 낮춘 중간 어두운 톤(라임 `#3e4c27`, 라일락 `#3c3566`, 크림 `#574531`, 핑크 `#4f3540`, 민트 `#1f4a3c`, 코랄 `#55392e`) | 작은 타일, 냉장고 구역 (칩·배지 바탕에는 쓰지 않는다) |
| `--chart-carbohydrate` / `--chart-protein` / `--chart-fat` | 코랄·라일락·라임 파스텔 | `#ec9a7c` / `#a792ee` / `#b2cf72` | 영양 도넛 차트 조각 |
| `--zone-fridge` / `--zone-freezer` / `--zone-pantry` | `#d5e9fa` / `#ddd4f7` / `#f6e9cc` | `#24455f` / `#3c3566` / `#574531` | 냉장고 구역(하늘·보라·크림) |
| `--zone-dot-mix` | `100%` | `60%` | 구역 점(ZoneDot) 속을 글자색과 섞는 비율(다크는 한 단계 밝게) |
| `--scrim` | `rgba(26, 28, 32, 0.55)` | `rgba(0, 0, 0, 0.6)` | 모달 뒤 막 |

다크는 순수한 검정 대신 `#111215`에서 시작해 패널·칩·테두리를 한 단계씩 밝힌다. `--text-muted`·`--text-subtle`은 `--bg`·`--surface` 위에서 4.5:1을 넘기고, 파스텔 위 `--text`는 7:1을 넘긴다.

새 색이 필요하면 라이트·다크 값을 함께 `themeTokens.ts`에 더한다. 컴포넌트에 색 값을 직접 쓰지 않는다. 오류 안내 상자의 옅은 배경은 `color-mix(in srgb, var(--danger) 12%, transparent)`처럼 토큰을 섞는다.

## 3. 글자와 모양
- 글꼴: Pretendard Variable(`index.html`에서 불러옴).
- 크기: 페이지 제목 28, 섹션 제목 20, 패널 제목 18, 본문 15~16, 부가 13.
- 모서리: 패널 16, 입력칸 12(높이 48), 버튼·칩 9999, 아이콘 버튼은 원(36~40).
- 간격은 4의 배수, 형제 사이는 `gap`.

### 주방 장면과 입체감
- 로그인과 회원가입에서는 `KitchenScenes`를 화면 전체에 깔고 오른쪽 그늘에 폼을 둔다. 760px 이하에서는 장면 아래로 폼을 내린다. 해·달 버튼으로 같은 구도의 노을과 밤을 전환한다.
- 인증 폼의 56px 입력칸 안에는 항목 이름을 한 번만 표시한다. 포커스를 받거나 값이 채워지면 이름을 위쪽에 작게 남긴다. 비밀번호 보기와 오류 안내에만 아이콘을 쓴다.
- 냉장고 배경에도 같은 시간대의 주방을 쓰고 다른 메뉴에서는 배경을 옅게 한다. 고양이는 조작 버튼과 겹치지 않는 넓은 화면에서만 냉장고 위에 표시한다.
- 로고는 기존 `BiumLogo` SVG를 유지한다. 메뉴 제목의 소품은 `KitchenMiniature`로 표시한다. 그림은 `src/assets/kitchen`에 WebP로 둔다. 도감·레시피·피드의 입체 카드와 작은 타일에는 `Common/cardStyles.ts`를 쓴다.
- 문은 경첩을 축으로 회전한다. 재료를 끈 채로 구역을 넘길 때에는 새 문칸의 드롭 위치를 정확히 측정하도록 문과 보드를 즉시 제자리에 표시한다. 움직임 줄이기 설정에서도 바로 열린 모습을 보여 준다.

## 4. 테마
- 기본은 기기 설정과 상관없이 라이트이고, 헤더의 해·달 버튼으로 고르면 `<html data-theme>`과 `localStorage`의 `bium-theme`에 남는다.
- 새 화면은 라이트·다크 두 테마와 390px 모바일에서 모두 확인한다.

## 5. 크리스마스 테마
- 헤더의 트리 버튼(`ChristmasToggle`, aria-pressed)으로 켜고 끈다. 라이트·다크와 따로 겹쳐 걸리며, 켜면 `<html data-christmas>`와 `localStorage`의 `bium-christmas`에 남는다(기본은 꺼짐, 저장값이 `true`일 때만 켬).
- 색은 `christmasLightTokens`·`christmasDarkTokens`가 `:root[data-christmas]` 아래에서만 기본 토큰(`--bg`, `--surface`, `--primary`, `--accent` 등)을 덮는다. 구역·유통기한·차트·냉장고 본체처럼 뜻이 있는 색은 덮지 않는다.
- 장식 전용 새 토큰: `--xmas-red`·`--xmas-green`·`--xmas-gold`(각 `-deep`), `--xmas-glow-*`(빨강·초록·금·파랑 전구 빛), 고드름 `--xmas-ice`, 공기층 `--xmas-haze-*`(빛 안개)·`--xmas-aurora-*`(옅은 빛 띠, 다크는 오로라)·`--xmas-bokeh-*`(빛 망울), 내리는 눈 `--snow`·`--snow-edge`(라이트 눈송이 테두리), 쌓인 눈 `--snow-cap`·`--snow-cap-shade`(테두리·아랫입술)·`--snow-cap-shadow`(번진 그림자), 눈 언덕 `--snow-hill-back`·`--snow-hill-front`·`--snow-hill-shadow`, 캐릭터 색(`--xmas-ink`, `--xmas-skin`, `--xmas-cheek`, `--xmas-fur`, `--xmas-reindeer*`, `--xmas-nose`, `--xmas-tree*` 등).
- 장식은 `src/components/Christmas`에 있고 모두 `pointer-events: none`, `aria-hidden`이며, 움직임 줄이기에서는 움직이는 장식을 멈춘다. 패널 윗변 눈 덮개는 `christmasSnowCap(radius, mobileRadius, border)`를 패널의 모서리 둥글기·테두리 두께와 같게 넘겨 쓰고(위 두 모서리만 둥글려 눈이 윗변 폭과 모서리 곡선에 딱 맞는다), 헤더 아래 붙는 패널은 `CHRISTMAS_STICKY_TOP`을 쓴다.
- 냉장고는 장면의 주인공이다. 몸체·문 윗변에는 `FridgeSnowCap`(부모의 실제 폭과 위 모서리 둥글기를 재서 윤곽에 딱 맞게 그린 두툼한 눈, 흘러내린 방울·고드름), 몸체 윗변 테두리에는 `FridgeGarland`(전나무 가랜드, 빨강·금·파랑·흰 전구, 작은 방울, 양 끝 나비 리본), 문 손잡이에는 `RibbonBow`, 다리 옆에는 선물 상자, 둘레에는 `FridgeSparkles`(금빛 반짝임, 냉장고 뒤 빛 망울)를 둔다. 가랜드의 방울과 전구 빛은 몸체 테두리 아래 안쪽 여백까지 살짝 내려오지만, 장식은 모두 재료 칸·카드·글자를 가리지 않는다.
- 하늘 띠의 산타 썰매(`FlyingSleigh`)는 쉬는 틈 없이 계속 돈다(오른쪽으로 빠지면 곧 왼쪽에서 다시 들어오고, 탭이 숨겨지면 멈춘다). 그 뒤를 연두색 꼬마 괴물(`SleighChaser`: 동그란 한 덩어리 몸, 작은 뿔 둘, 송곳니 둘이 보이게 벌린 입, 산타 쪽으로 쭉 뻗은 두 팔과 꼼지락거리는 손톱)이 하늘을 달려 쫓는다. 괴물은 썰매와 따로 같은 길·같은 주기로 움직이되 거리가 줄었다 늘었다 해(손끝과 썰매 뒤 끝 사이 데스크톱 약 14~101px, 390px 약 11~80px, 좁은 화면은 애니메이션을 바꾸지 않고 거리 배율 `--chase-k`만 줄인다) 잡힐 듯 말 듯 하다. 썰매 뒤 금빛 꼬리는 짧고 괴물 쪽 끝이 투명하게 사라져 밧줄처럼 보이지 않는다. 색은 `--xmas-monster`·`-deep`·`-light`. 움직임 줄이기에서는 둘 다 그리지 않는다.
- 공기층 `ChristmasAtmosphere`는 화면 위·가장자리를 감싸는 빛 안개와 옅은 빛 띠, 양옆 가장자리의 빛 망울·빛 가루다. 크리스마스일 때 AppLayout 틀을 쌓임 맥락(isolation)으로 만들고 z-index -1로 콘텐츠 뒤에만 깐다. 화면 아래 언덕은 세 겹(뒤로 갈수록 옅게)이고 캐릭터 발밑에 옅은 타원 그림자를 둔다.
- 화려함은 냉장고 테두리 바깥과 배경에 모으고, 글자·카드·칸 안쪽은 깨끗하게 둔다: 헤더 전구는 넓은 마디에 둘씩(데스크톱 약 14개), 패널 눈 덮개 방울은 패널당 둘, 빨강·금색은 작은 포인트에만 쓴다. 반짝임은 주기의 대부분 꺼져 있다가 서로 어긋나게 맺히고, 깜빡이는 전구는 일부만 둔다(모바일은 더 줄인다).
- 꺼진 상태의 화면은 바뀌지 않아야 한다. 크리스마스 스타일은 모두 `html[data-christmas]` 아래에 건다.
- 크리스마스일 때 AppLayout 틀은 가로로 잘라(`overflow-x: clip`, sticky 헤더를 깨는 `hidden`은 쓰지 않는다) 화면 밖으로 번지는 장식이 가로 스크롤을 만들지 않게 한다.
- 부드럽게 움직이도록 장식 애니메이션은 `transform`·`opacity`만 쓰고, SVG 안쪽 요소(`circle`, `path`, `g`)에는 걸지 않는다. SVG 안에서 움직이면 GPU 합성이 안 돼 그 SVG 전체를 매 프레임 다시 칠한다. 깜빡이는 빛·반짝임은 HTML 요소나 같은 viewBox의 SVG 겹으로 떼어 그 겹만 움직인다(`FridgeGarland`·`HeaderGarland`의 전구 빛, `FridgeSnowCap`의 반짝임, `ChristmasTree`·`PeekingReindeer`, `FlyingSleigh`의 코 빛, `SleighChaser`의 다리·팔·손톱·눈구름). 내리는 눈 캔버스는 느린 기기에서 프레임이 밀리면 눈송이를 절반까지 줄인다.
