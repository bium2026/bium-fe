import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { useAuthStore } from "../../store/authStore";
import { useChristmasStore } from "../../store/christmasStore";
import { darkTokens } from "../../styles/themeTokens";
import SnowfallCanvas from "../Christmas/SnowfallCanvas";
import BiumLogo from "../Common/BiumLogo";
import ThemeToggle from "../Layout/ThemeToggle";
import KitchenScenes from "./KitchenScenes";
import LoginForm from "./LoginForm";
import SignupForm from "./SignupForm";

type AuthMode = "login" | "signup";

function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [signedUpEmail, setSignedUpEmail] = useState<string | null>(null);
  const dismissExpired = useAuthStore((state) => state.dismissExpired);
  const christmas = useChristmasStore((state) => state.enabled);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isLogin = mode === "login";

  const changeMode = (next: AuthMode) => {
    if (next === "signup") dismissExpired();
    setMode(next);
    titleRef.current?.focus();
  };

  const handleSignupSuccess = (email: string) => {
    setSignedUpEmail(email);
    changeMode("login");
  };

  return (
    <Main>
      <KitchenScenes />
      <Header>
        <Brand>
          <BiumLogo size={30} />
          Bium
        </Brand>
        <ThemeToggle />
      </Header>
      <Panel>
        <Title ref={titleRef} tabIndex={-1}>{isLogin ? "로그인" : "회원가입"}</Title>
        {/* 전환 중에도 쓰던 값은 유지하고 가입이 완료되면 두 폼을 초기화한다. */}
        <div hidden={!isLogin}>
          <LoginForm key={signedUpEmail} signedUpEmail={signedUpEmail} />
        </div>
        <div hidden={isLogin}>
          <SignupForm key={signedUpEmail} onSuccess={handleSignupSuccess} />
        </div>
        <SwitchLine>
          {isLogin ? "아직 계정이 없나요?" : "이미 계정이 있나요?"}
          <SwitchButton type="button" onClick={() => changeMode(isLogin ? "signup" : "login")}>
            {isLogin ? "회원가입" : "로그인"}
          </SwitchButton>
        </SwitchLine>
      </Panel>
      {christmas && <SnowfallCanvas />}
    </Main>
  );
}

export default AuthPage;

const Main = styled.main`
  --panel-width: min(32vw, 360px);
  --gutter: clamp(48px, 8vw, 180px);
  position: relative;
  isolation: isolate;
  min-height: 100svh;
  display: grid;
  align-items: center;
  justify-items: end;
  padding: 96px var(--gutter) 80px;
  background: var(--kitchen-shade);
  color: var(--kitchen-caption);
  word-break: keep-all;
  overflow-wrap: anywhere;
  color-scheme: dark;
  --selection: color-mix(in srgb, var(--scene-accent) 30%, transparent);

  button:focus-visible {
    outline-color: var(--scene-accent);
  }

  @media (max-width: 1050px) {
    --panel-width: min(40vw, 352px);
    --gutter: 5vw;
  }

  @media (max-width: 760px) {
    --scene-height: clamp(212px, min(54svh, 111vw, 100svh - 346px), 540px);
    justify-items: center;
    padding: var(--scene-height) 24px max(24px, env(safe-area-inset-bottom));
  }

  @media (max-width: 760px) and (max-height: 520px) and (orientation: landscape) {
    --scene-height: max(212px, 46vw);
  }
`;

const Header = styled.header`
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: clamp(24px, 4vh, 48px) clamp(28px, 4vw, 80px);

  > button {
    width: 42px;
    height: 42px;
    border: 1px solid color-mix(in srgb, currentColor 30%, transparent);
    color: var(--kitchen-caption);
    background: color-mix(in srgb, var(--kitchen-shade) 40%, transparent);
    backdrop-filter: blur(12px);

    &:hover {
      background: color-mix(in srgb, currentColor 16%, transparent);
    }
  }

  @media (max-width: 760px) {
    padding: 16px 20px;
  }
`;

// 로고는 해 질 무렵과 밤 모두 어두운 배경 위에 놓여 기존 다크 테마 버전을 쓴다.
const Brand = styled.div`
  ${darkTokens}
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.4px;
`;

const Panel = styled.div`
  width: var(--panel-width);

  @media (max-width: 760px) {
    width: min(100%, 380px);
    min-width: 0;
  }
`;

const Title = styled.h1`
  margin-bottom: 32px;
  text-align: center;
  font-size: 32px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.03em;
  scroll-margin-top: 32px;
  outline: none;

  @media (max-width: 760px) {
    margin-bottom: 24px;
    font-size: 28px;
  }
`;

const SwitchLine = styled.p`
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--scene-muted);
`;

const SwitchButton = styled.button`
  border: 0;
  min-height: 44px;
  padding: 0 2px;
  background: transparent;
  color: var(--scene-accent);
  font-weight: 650;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
`;
