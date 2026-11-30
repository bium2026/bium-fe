/*
 * 라이트·다크 테마를 고른 값을 보관하는 스토어다.
 * 고른 적이 없으면(null) 기기 설정을 따른다. 새로고침해도 남도록 localStorage에 저장한다.
 * index.html의 작은 스크립트가 같은 저장값을 첫 화면을 그리기 전에 읽어, 테마가 깜빡이지 않게 한다.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "light" | "dark";

// index.html의 스크립트도 이 이름으로 읽는다. 바꾸면 함께 바꾼다.
export const THEME_STORAGE_KEY = "bium-theme";

type ThemeState = {
  theme: Theme | null;
  setTheme: (theme: Theme) => void;
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: null,
      setTheme: (theme) => set({ theme }),
    }),
    { name: THEME_STORAGE_KEY },
  ),
);

// 고른 테마를 <html data-theme>에 건다. 고르지 않았으면 지워서 GlobalStyle이 기기 설정을 따르게 한다.
function applyTheme(theme: Theme | null) {
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
}

// 헤더가 없는 로그인 화면에서도 고른 테마가 걸리도록 앱을 시작할 때 한 번 부른다.
export function installTheme() {
  applyTheme(useThemeStore.getState().theme);
  useThemeStore.subscribe((state) => applyTheme(state.theme));
}

export function getSystemTheme(): Theme {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
