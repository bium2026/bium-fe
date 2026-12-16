/*
 * 전역 스타일과 색상 토큰을 정의한다. 기준은 DESIGN.md의 'Bium 디자인 시스템'이다.
 * 컴포넌트는 색을 직접 쓰지 않고 아래 토큰만 쓴다. 그래서 토큰 값만 바꾸면 라이트·다크 테마가 앱 전체에 적용된다.
 * 기본은 기기 설정과 상관없이 라이트 테마이고, 헤더에서 다크를 고르면 <html data-theme="dark">이 토큰을 바꾼다.
 */
import { Global, css } from "@emotion/react";
import { christmasDarkTokens, christmasLightTokens, darkTokens, lightTokens } from "./themeTokens";

const globalStyles = css`
  :root {
    ${lightTokens}
  }

  :root[data-theme="dark"] {
    ${darkTokens}
  }

  /* 크리스마스는 라이트·다크 위에 겹친다. 다크 쪽은 선택자가 더 구체적이라 라이트 크리스마스 값을 이긴다. */
  :root[data-christmas] {
    ${christmasLightTokens}
  }

  :root[data-theme="dark"][data-christmas] {
    ${christmasDarkTokens}
  }

  * {
    box-sizing: border-box;
  }

  html,
  body,
  #root {
    margin: 0;
    padding: 0;
    min-height: 100%;
  }

  body {
    font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo",
      "Noto Sans KR", system-ui, sans-serif;
    font-feature-settings: "kern";
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
    color: var(--text);
    background: var(--bg);
  }

  ::selection {
    background: var(--selection);
  }

  h1,
  h2,
  h3,
  h4,
  p,
  ul,
  ol {
    margin: 0;
    padding: 0;
  }

  button,
  input,
  textarea,
  select {
    font: inherit;
  }

  button {
    color: inherit;
    letter-spacing: -0.1px;
  }

  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

function GlobalStyle() {
  return <Global styles={globalStyles} />;
}

export default GlobalStyle;
