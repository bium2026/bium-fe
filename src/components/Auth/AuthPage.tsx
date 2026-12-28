import { useLayoutEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import ThemeToggle from "../Layout/ThemeToggle";
import KitchenScenes from "./KitchenScenes";
import { useAuthStore } from "../../store/authStore";
import { useChristmasStore } from "../../store/christmasStore";
import SnowfallCanvas from "../Christmas/SnowfallCanvas";
import LoginForm from "./LoginForm";
import SignupForm from "./SignupForm";
import BiumLogo from "../Common/BiumLogo";

type AuthMode = "login" | "signup";

const slideEasing = "cubic-bezier(0.22, 1, 0.36, 1)";

function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [signedUpEmail, setSignedUpEmail] = useState<string | null>(null);
  const dismissExpired = useAuthStore((state) => state.dismissExpired);
  // 크리스마스 테마를 켜 둔 채 로그아웃했으면 로그인 화면에도 눈만 내린다. 언덕·캐릭터 같은 다른 장식은 두지 않는다.
  const christmas = useChristmasStore((state) => state.enabled);
  const viewportRef = useRef<HTMLDivElement>(null);
  const loginRef = useRef<HTMLDivElement>(null);
  const signupRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isLogin = mode === "login";

  const changeMode = (next: AuthMode) => {
    // 회원가입 화면으로 넘어가면 만료 안내는 더 이상 필요 없다.
    if (next === "signup") dismissExpired();
    setMode(next);
    titleRef.current?.focus();
  };

  const handleSignupSuccess = (email: string) => {
    setSignedUpEmail(email);
    changeMode("login");
  };

  // height: auto는 transition이 안 되므로, 보이는 폼의 실제 높이를 재서 직접 넣는다.
  // 오류 메시지가 생겨 폼 높이가 바뀔 때도 따라가도록 ResizeObserver로 지켜본다.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const panel = (mode === "login" ? loginRef : signupRef).current;
    if (!viewport || !panel) return;

    const syncHeight = () => {
      viewport.style.height = `${panel.getBoundingClientRect().height}px`;
    };
    syncHeight();

    const observer = new ResizeObserver(syncHeight);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [mode]);

  return (
    <Main>
      <KitchenScenes />
      <Panel>
        <ThemeControl>
          <ThemeToggle />
        </ThemeControl>
        <Content>
          <Brand>
            <BiumLogo size={38} />
            Bium
          </Brand>
          <Title ref={titleRef} tabIndex={-1}>
            {isLogin ? (
              <>
                냉장고 속 재료로
                <br />
                <em>오늘의 한 끼</em>를 정해요
              </>
            ) : (
              "회원가입"
            )}
          </Title>
          <FormArea>
            <Viewport ref={viewportRef}>
              <Track $index={isLogin ? 0 : 1}>
                {/* 화면 밖으로 밀려난 폼은 inert로 탭 이동과 스크린 리더에서 제외한다. */}
                {/* 가입할 때마다 key를 바꿔 로그인 폼은 가입한 이메일로, 회원가입 폼은 빈 칸으로 새로 그린다. */}
                <Slide ref={loginRef} inert={mode !== "login"} $active={mode === "login"}>
                  <LoginForm key={signedUpEmail} signedUpEmail={signedUpEmail} />
                </Slide>
                <Slide ref={signupRef} inert={mode !== "signup"} $active={mode === "signup"}>
                  <SignupForm key={signedUpEmail} onSuccess={handleSignupSuccess} />
                </Slide>
              </Track>
            </Viewport>

            <SwitchLine>
              {isLogin ? "아직 계정이 없나요?" : "이미 계정이 있나요?"}
              <SwitchButton type="button" onClick={() => changeMode(isLogin ? "signup" : "login")}>
                {isLogin ? "회원가입" : "로그인"}
              </SwitchButton>
            </SwitchLine>
          </FormArea>
        </Content>
      </Panel>
      {christmas && <SnowfallCanvas />}
    </Main>
  );
}

export default AuthPage;

const Main = styled.main`
  min-height: 100svh;
  display: grid;
  grid-template-columns: minmax(0, min(55%, 110svh)) minmax(390px, 1fr);
  align-items: start;
  padding: 20px;
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (max-width: 760px) {
    display: block;
    padding: 12px;
  }
`;

const Panel = styled.div`
  position: relative;
  align-self: stretch;
  display: grid;
  place-items: center;
  padding: 72px 32px;

  @media (max-width: 760px) {
    padding: 24px 12px;
  }
`;

const ThemeControl = styled.div`
  position: absolute;
  top: 12px;
  right: 12px;

  @media (max-width: 760px) {
    top: 24px;
  }
`;

const Content = styled.div`
  width: min(100%, 392px);
  min-width: 0;
  display: grid;
  gap: 32px;
  grid-template-columns: minmax(0, 1fr);

  @media (max-width: 760px) {
    gap: 20px;
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 34px;
  font-weight: 820;
  letter-spacing: -1.6px;
  color: var(--primary);

  @media (max-width: 760px) {
    font-size: 27px;
  }
`;

const Title = styled.h1`
  font-size: clamp(30px, 2.55vw, 38px);
  font-weight: 740;
  line-height: 1.32;
  letter-spacing: -0.045em;
  scroll-margin-top: 24px;
  outline: none;

  em {
    color: var(--kitchen-leaf);
    font-style: normal;
    background: linear-gradient(transparent 73%, var(--block-lime) 73% 95%, transparent 95%);
  }

  @media (max-width: 760px) {
    font-size: 26px;
  }
`;

const FormArea = styled.div`
  display: grid;
  gap: 20px;
  grid-template-columns: minmax(0, 1fr);
`;

// 입력 칸 포커스 테두리(2px + 간격 2px)가 overflow에 잘리지 않도록 바깥으로 6px 여유를 둔다.
const Viewport = styled.div`
  margin: -6px;
  overflow: hidden;
  transition: height 0.45s ${slideEasing};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Track = styled.div<{ $index: number }>`
  display: grid;
  grid-template-columns: 100% 100%;
  align-items: start;
  transform: translateX(${(props) => props.$index * -100}%);
  transition: transform 0.45s ${slideEasing};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Slide = styled.div<{ $active: boolean }>`
  padding: 6px;
  opacity: ${(props) => (props.$active ? 1 : 0)};
  transition: opacity 0.3s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SwitchLine = styled.p`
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
  padding: 4px 2px;
  background: transparent;
  color: var(--kitchen-leaf);
  font-size: 14px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
`;
