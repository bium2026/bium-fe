import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { useAuthStore } from "../../store/authStore";
import { useChristmasStore } from "../../store/christmasStore";
import SnowfallCanvas from "../Christmas/SnowfallCanvas";
import BiumLogo from "../Common/BiumLogo";
import ThemeToggle from "../Layout/ThemeToggle";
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
      <ThemeControl>
        <ThemeToggle />
      </ThemeControl>
      <Panel>
        <Brand ref={titleRef} tabIndex={-1} aria-label={isLogin ? "Bium 로그인" : "Bium 회원가입"}>
          <BiumLogo size={44} />
          Bium
        </Brand>
        {/* 전환 중에도 쓰던 값은 유지하고 가입이 완료되면 두 폼을 초기화한다. */}
        <div hidden={!isLogin}>
          <LoginForm key={signedUpEmail} signedUpEmail={signedUpEmail} />
        </div>
        <div hidden={isLogin}>
          <SignupForm key={signedUpEmail} onSuccess={handleSignupSuccess} />
        </div>
        <SwitchLine>
          {isLogin ? "Bium이 처음이신가요?" : "이미 계정이 있나요?"}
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
  position: relative;
  min-height: 100svh;
  display: grid;
  place-items: center;
  padding: 80px 24px max(80px, 16svh);
  background: var(--bg);
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (max-width: 760px) {
    padding-block: 72px max(40px, 14svh);
  }

  @media (max-height: 600px) {
    padding-block: 64px 24px;
  }

  @media (min-width: 520px) and (max-height: 460px) {
    padding-block: 16px;
  }
`;

const ThemeControl = styled.div`
  position: absolute;
  top: 24px;
  right: 32px;

  @media (max-width: 760px) {
    top: 16px;
    right: 16px;
  }
`;

const Panel = styled.div`
  width: min(100%, 368px);
  min-width: 0;
`;

const Brand = styled.h1`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 40px;
  font-size: 36px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.8px;
  scroll-margin-top: 32px;
  outline: none;

  @media (max-width: 760px) {
    margin-bottom: 32px;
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
  color: var(--text-muted);
`;

const SwitchButton = styled.button`
  border: 0;
  min-height: 44px;
  padding: 0 2px;
  background: transparent;
  color: var(--primary);
  font-weight: 650;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
`;
