/*
 * 로그인·회원가입 화면이다.
 * 위에는 로고만 둔 줄을, 가운데 한 단(400px)에는 제목, 로그인/회원가입 전환, 폼, 주요 기능 줄을 차례로 놓는다.
 * 전환할 때 밑줄과 폼이 옆으로 미끄러지고, 폼 자리 높이도 부드럽게 바뀐다.
 * 회원가입에 성공하면 로그인 폼으로 넘기고 가입한 이메일을 채워 둔다.
 */
import { useLayoutEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { BookOpen, Bot, Refrigerator } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useChristmasStore } from "../../store/christmasStore";
import SnowfallCanvas from "../Christmas/SnowfallCanvas";
import LoginForm from "./LoginForm";
import SignupForm from "./SignupForm";
import BiumLogo from "../Common/BiumLogo";

type AuthMode = "login" | "signup";

const modes: { id: AuthMode; label: string }[] = [
  { id: "login", label: "로그인" },
  { id: "signup", label: "회원가입" },
];

// 로그인하면 쓰게 될 메뉴라 헤더 메뉴와 같은 아이콘을 쓴다.
const features = [
  { id: "fridge", label: "내 냉장고", icon: Refrigerator },
  { id: "library", label: "식재료 도감", icon: BookOpen },
  { id: "recipe", label: "AI 레시피", icon: Bot },
];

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

  const activeIndex = modes.findIndex((item) => item.id === mode);
  const isLogin = mode === "login";

  const changeMode = (next: AuthMode) => {
    // 가입 탭으로 넘어가면 만료 안내는 더 이상 필요 없다.
    if (next === "signup") dismissExpired();
    setMode(next);
  };

  const handleSignupSuccess = (email: string) => {
    setSignedUpEmail(email);
    setMode("login");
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
    <>
      <LogoBar>
        <Brand>
          <BiumLogo size={30} />
          <BrandName>Bium</BrandName>
        </Brand>
      </LogoBar>

      <Main>
        <Title>
          냉장고 속 재료로
          <br />
          오늘의 한 끼를 정해요
        </Title>

        <ModeTabs>
          {modes.map((item) => (
            <ModeButton
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              $active={mode === item.id}
              onClick={() => changeMode(item.id)}
            >
              {item.label}
            </ModeButton>
          ))}
          <ModeIndicator aria-hidden="true" $index={activeIndex} />
        </ModeTabs>

        <FormArea>
          <Viewport ref={viewportRef}>
            <Track $index={activeIndex}>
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

        <FeatureList aria-label="Bium에서 할 수 있는 것">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <FeatureItem key={feature.id}>
                <Icon size={16} aria-hidden="true" />
                {feature.label}
              </FeatureItem>
            );
          })}
        </FeatureList>
      </Main>
      {christmas && <SnowfallCanvas />}
    </>
  );
}

export default AuthPage;

const LogoBar = styled.header`
  max-width: 1280px;
  height: 64px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;

  @media (max-width: 760px) {
    padding: 0 16px;
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text);
`;

const BrandName = styled.span`
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.4px;
`;

// 좌우 여백 24px을 빼고 본문 폭이 400px이 되게 한다.
const Main = styled.main`
  max-width: 448px;
  margin: 0 auto;
  /* 한글 문장이 낱말 중간에서 줄바꿈되지 않게 한다. 띄어쓰기 없는 긴 글자(이메일 등)는 칸 끝에서 끊는다. */
  word-break: keep-all;
  overflow-wrap: break-word;
  padding: 40px 24px 48px;
  display: flex;
  flex-direction: column;
  gap: 28px;

  @media (max-width: 760px) {
    padding: 24px 16px 40px;
  }
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 700;
  line-height: 1.36;
  letter-spacing: -0.6px;
  color: var(--text);
`;

const ModeTabs = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-bottom: 1px solid var(--border);
`;

// 고르지 않은 탭도 본문 글자로 읽혀야 해서 --text-subtle 대신 --text-muted를 쓴다.
const ModeButton = styled.button<{ $active: boolean }>`
  height: 48px;
  border: 0;
  background: transparent;
  color: ${(props) => (props.$active ? "var(--text)" : "var(--text-muted)")};
  font-size: 16px;
  font-weight: ${(props) => (props.$active ? 700 : 500)};
  cursor: pointer;
  transition: color 0.3s ease;
`;

// 아래 구분선 위에 겹쳐 그리는 2px 밑줄이다. 고른 탭 쪽으로 미끄러진다.
const ModeIndicator = styled.span<{ $index: number }>`
  position: absolute;
  left: 0;
  bottom: -1px;
  width: 50%;
  height: 2px;
  background: var(--text);
  transform: translateX(${(props) => props.$index * 100}%);
  transition: transform 0.45s ${slideEasing};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const FormArea = styled.div`
  display: grid;
  gap: 16px;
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
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
`;

const FeatureList = styled.ul`
  margin-top: 20px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 20px;
`;

const FeatureItem = styled.li`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-muted);
`;
