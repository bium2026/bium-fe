/*
 * 다른 사람에게 받은 초대 코드로 그 냉장고에 참여하는 칸이다.
 * 헤더의 '초대 코드로 참여'와 같은 API를 쓰고, 참여한 냉장고는 헤더 목록에 바로 넣는다.
 */
import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import styled from "@emotion/styled";
import { useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import type { Fridge } from "../../api/fridge";
import { joinFridge } from "../../api/fridgeShare";
import { useAuthStore } from "../../store/authStore";
import { useFridgeStore } from "../../store/fridgeStore";
import { playSound } from "../../sound/soundEffects";
import { getInviteCodeError, getJoinErrorMessage, normalizeInviteCode } from "./shareFormat";
import { Feedback, OutlineButton, PanelBody, PanelTitle, SidePanel, SmallButton } from "./shareStyles";

function JoinCodePanel() {
  const navigate = useNavigate();
  const titleId = useId();
  const inputId = useId();
  const messageId = `${inputId}-message`;
  const addFridge = useFridgeStore((state) => state.addFridge);
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const selectFridge = useFridgeStore((state) => state.selectFridge);
  const [value, setValue] = useState("");
  const [isTouched, setIsTouched] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [joinedFridge, setJoinedFridge] = useState<Fridge | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const code = normalizeInviteCode(value);
  const inputError = getInviteCodeError(code);
  // 입력하는 중에는 안내를 띄우지 않고, 참여를 눌렀거나 칸을 벗어난 뒤에 보여 준다.
  const message = (isTouched ? inputError : "") || errorMessage;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsTouched(true);
    if (inputError || isJoining) return;

    setIsJoining(true);
    setErrorMessage("");
    setJoinedFridge(null);
    const requestToken = useAuthStore.getState().accessToken;
    try {
      const fridge = await joinFridge(code);
      // 기다리는 사이 다른 계정으로 바뀌었으면 이전 계정이 참여한 냉장고를 지금 계정의 목록에 넣지 않는다.
      if (useAuthStore.getState().accessToken !== requestToken) throw new Error("로그인한 계정이 바뀌었어요.");
      // 응답으로 받은 냉장고를 목록에 바로 넣어, 목록을 다시 받지 않고도 '보러 가기'로 고를 수 있게 한다.
      addFridge(fridge);
      playSound("success");
      setJoinedFridge(fridge);
      setValue("");
      setIsTouched(false);
    } catch (error) {
      playSound("error");
      // 다른 기기에서 이미 참여한 냉장고면 헤더 목록에 없을 수 있어 서버 목록을 다시 받는다.
      if (error instanceof ApiError && error.code === "ALREADY_FRIDGE_MEMBER") loadFridges();
      setErrorMessage(getJoinErrorMessage(error));
      // 코드를 고쳐 다시 넣을 수 있게 입력칸으로 돌아간다.
      requestAnimationFrame(() => inputRef.current?.focus());
    } finally {
      setIsJoining(false);
    }
  };

  const openFridge = (fridge: Fridge) => {
    selectFridge(fridge.id);
    navigate("/fridge");
  };

  return (
    <SidePanel aria-labelledby={titleId} aria-busy={isJoining}>
      <PanelTitle id={titleId}>코드로 참여하기</PanelTitle>
      <PanelBody>
        <Form onSubmit={handleSubmit} noValidate>
          <HiddenLabel htmlFor={inputId}>받은 초대 코드</HiddenLabel>
          <Input
            ref={inputRef}
            id={inputId}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setErrorMessage("");
            }}
            onBlur={() => value && setIsTouched(true)}
            placeholder="예: K7Q2-M9XA"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            // 요청 중에도 포커스가 빠지지 않게 disabled 대신 읽기 전용으로 막는다.
            readOnly={isJoining}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            $invalid={Boolean(message)}
          />
          <JoinButton type="submit" aria-disabled={isJoining || undefined}>
            {isJoining ? "참여하는 중" : "참여하기"}
          </JoinButton>
        </Form>
        {message && (
          <Feedback id={messageId} $error role="alert">
            {message}
          </Feedback>
        )}
        {joinedFridge && (
          <Joined role="status">
            <p>‘{joinedFridge.name}’에 참여했어요.</p>
            <SmallButton type="button" onClick={() => openFridge(joinedFridge)}>
              보러 가기
            </SmallButton>
          </Joined>
        )}
      </PanelBody>
    </SidePanel>
  );
}

export default JoinCodePanel;

// 패널 제목이 무엇을 넣는지 알려 주므로 이름표는 화면 읽기 프로그램에만 읽힌다.
const HiddenLabel = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

const Form = styled.form`
  display: flex;
  gap: 8px;
`;

const Input = styled.input<{ $invalid: boolean }>`
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  height: 48px;
  border: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  /* 잘못 넣은 코드는 테두리 대신 안쪽 선으로 알려 칸 크기가 바뀌지 않게 한다. */
  box-shadow: ${(props) => (props.$invalid ? "inset 0 0 0 1px var(--danger)" : "none")};
  color: var(--text);
  padding: 0 16px;
  font-size: 16px;
  letter-spacing: 1px;
  text-transform: uppercase;

  &::placeholder {
    color: var(--text-subtle);
    letter-spacing: 0;
    text-transform: none;
  }

  &:read-only {
    cursor: wait;
  }
`;

const JoinButton = styled(OutlineButton)`
  flex: none;
  min-height: 48px;
  padding: 0 18px;
`;

const Joined = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  p {
    min-width: 0;
    color: var(--text-muted);
    font-size: 14px;
    line-height: 21px;
    overflow-wrap: anywhere;
  }
`;
