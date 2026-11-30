/*
 * 헤더에서 라이트·다크 테마를 바꾸는 버튼이다.
 * 고른 적이 없으면 기기 설정을 따르다가, 한 번 누르면 지금과 반대 테마로 고정한다.
 * 고른 테마는 themeStore가 <html data-theme>으로 걸어, GlobalStyle의 토큰이 그 값으로 바뀐다.
 */
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { Moon, Sun } from "lucide-react";
import { getSystemTheme, useThemeStore } from "../../store/themeStore";

function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  // 고르지 않았을 때는 기기 설정이 바뀌면 아이콘도 따라 바뀌게 한다.
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => setSystemTheme(getSystemTheme());
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  const current = theme ?? systemTheme;
  const label = current === "dark" ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기";

  return (
    <Button type="button" aria-label={label} title={label} onClick={() => setTheme(current === "dark" ? "light" : "dark")}>
      {current === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </Button>
  );
}

export default ThemeToggle;

// 옆의 효과음·로그아웃 버튼과 같은 크기·테두리로 맞춘다.
const Button = styled.button`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
