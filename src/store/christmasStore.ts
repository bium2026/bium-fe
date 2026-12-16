/*
 * 크리스마스 테마를 켰는지 보관하는 스토어다. 라이트·다크와 따로 겹쳐 걸리고, 기본은 꺼져 있다.
 * 켜면 <html data-christmas>를 걸어 GlobalStyle의 크리스마스 토큰과 장식 스타일이 그 아래에서만 걸린다.
 * index.html의 작은 스크립트가 같은 저장값을 첫 화면을 그리기 전에 읽어, 색이 깜빡이지 않게 한다.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

// index.html의 스크립트도 이 이름으로 읽는다. 바꾸면 함께 바꾼다.
const CHRISTMAS_STORAGE_KEY = "bium-christmas";

type ChristmasState = {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
};

export const useChristmasStore = create<ChristmasState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
    }),
    {
      name: CHRISTMAS_STORAGE_KEY,
      // index.html 스크립트처럼 저장값이 정확히 true일 때만 켠다. 다른 값이 들어 있으면 꺼진 상태로 둔다.
      merge: (persisted, current) => ({
        ...current,
        enabled: typeof persisted === "object" && persisted !== null && "enabled" in persisted && persisted.enabled === true,
      }),
    },
  ),
);

function applyChristmas(enabled: boolean) {
  if (enabled) document.documentElement.dataset.christmas = "";
  else delete document.documentElement.dataset.christmas;
}

// 헤더가 없는 로그인 화면에서도 크리스마스 색이 걸리도록 앱을 시작할 때 한 번 부른다.
export function installChristmas() {
  applyChristmas(useChristmasStore.getState().enabled);
  useChristmasStore.subscribe((state) => applyChristmas(state.enabled));
}
