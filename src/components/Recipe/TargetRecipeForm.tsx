/*
 * AI 레시피 화면의 "먹고 싶은 음식으로 레시피 만들기" 카드 안에서 음식 이름을 받아 레시피를 만드는 입력칸과 버튼이다.
 * 만들면 레시피 상세 화면으로 보내고, 상세 화면이 냉장고에 없는 재료를 알려 준다.
 * 요청 상태는 스토어에 두어 다른 화면에 다녀와도 같은 요청을 다시 보내지 않는다.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { CircleAlert, CircleCheck, LoaderCircle, Search } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { recommendTargetRecipe } from "../../api/recipe";
import { useAuthStore } from "../../store/authStore";
import { useRecipeStore } from "../../store/recipeStore";
import { playSound } from "../../sound/soundEffects";

// 백엔드와 같은 기준이다. 둘 다 UTF-16 글자 수로 센다.
const DISH_NAME_MAX_LENGTH = 50;

type TargetRecipeFormProps = {
  // 냉장고를 아직 불러오지 못했으면 null이고, 이때는 요청하지 않는다.
  fridgeId: number | null;
  onFridgeRetry: () => void;
};

function getErrorInfo(error: unknown) {
  if (error instanceof ApiError) return { httpStatus: error.status, code: error.code, message: error.message };
  return { httpStatus: 0, code: "UNKNOWN_ERROR", message: "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요." };
}

// 400은 빈 이름·50자 초과·제어 문자 말고도 형식이 틀린 본문(BAD_REQUEST)이 같이 와서 코드 대신 상태로 본다.
// 알아볼 수 없는 음식(422)과 함께 다시 시도해도 같은 결과라 이름을 고치게 한다.
function isDishNameError({ httpStatus, code }: { httpStatus: number; code: string }) {
  return httpStatus === 400 || code === "DISH_NOT_RECOGNIZED";
}

function TargetRecipeForm({ fridgeId, onFridgeRetry }: TargetRecipeFormProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const navigate = useNavigate();
  const target = useRecipeStore((state) => state.target);
  const setTarget = useRecipeStore((state) => state.setTarget);
  const targetDone = useRecipeStore((state) => state.targetDone);
  const setTargetDone = useRecipeStore((state) => state.setTargetDone);
  const setAskShoppingRecipeId = useRecipeStore((state) => state.setAskShoppingRecipeId);
  const refreshList = useRecipeStore((state) => state.refreshList);
  // 입력하기 전(null)에는 이 냉장고에서 진행 중이거나 실패한 요청의 음식 이름을 보여 준다.
  // 다른 화면에 다녀와도 입력칸이 비지 않게 하려는 것이고, 냉장고는 불러온 뒤에야 알 수 있어 렌더링마다 구한다.
  const [typed, setTyped] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const value = typed ?? (target.status !== "idle" && target.fridgeId === fridgeId ? target.dishName : "");
  const dishName = value.trim();
  // 요청은 한 번에 하나만 보내므로 버튼은 어느 냉장고의 요청이든 기다리는 동안 막는다.
  const isLoading = target.status === "loading";
  // 기다림·오류는 요청한 냉장고 화면에서만 보여 준다. 다른 냉장고의 결과는 이 냉장고의 요청이 아니다.
  const targetLoading = target.status === "loading" && target.fridgeId === fridgeId ? target : null;
  const targetError = target.status === "error" && target.fridgeId === fridgeId ? target : null;
  // 버튼을 막는 까닭을 서버의 입력 오류 문구와 같은 뜻으로 알려 준다.
  const inputMessage =
    value && !dishName
      ? "만들고 싶은 음식을 입력해 주세요."
      : value.length >= DISH_NAME_MAX_LENGTH
        ? `음식 이름은 ${DISH_NAME_MAX_LENGTH}자까지 입력할 수 있어요.`
        : "";

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    // 다른 화면에 다녀오는 사이 시작된 요청도 막도록 화면 상태 대신 스토어 값을 바로 확인한다.
    if (fridgeId === null || !dishName || useRecipeStore.getState().target.status === "loading") return;
    if (dishName.length > DISH_NAME_MAX_LENGTH) return;

    setTyped(value);
    setTarget({ status: "loading", fridgeId, dishName });
    const requestSession = useAuthStore.getState().sessionId;
    // 응답을 기다리는 사이 로그아웃·로그인 만료·다른 계정 로그인이 있었다면 늦게 온 결과는 버린다. 토큰 갱신은 같은 로그인이라 그대로 쓴다.
    // 로그인이 바뀌면 스토어가 요청 상태를 비우므로, 그 뒤 새 계정이 보낸 요청의 상태를 지우지 않게 아무것도 바꾸지 않는다.
    const isStale = () => useAuthStore.getState().sessionId !== requestSession;
    try {
      const recipe = await recommendTargetRecipe(fridgeId, dishName);
      if (isStale()) return;
      playSound("success");
      // 만든 레시피는 서버 목록에도 들어가므로 레시피 화면에 돌아왔을 때 보이게 목록을 다시 받게 한다.
      refreshList();
      // 기다리는 사이 다른 화면으로 갔으면 그 화면에서 끌고 오지 않고, 돌아왔을 때 결과를 알려 준다.
      if (!isMountedRef.current) {
        setTarget({ status: "idle" });
        setTargetDone({ fridgeId, recipeId: recipe.id, recipeName: recipe.name });
        return;
      }
      setTarget({ status: "idle" });
      setAskShoppingRecipeId(recipe.id);
      navigate(`/recipes/${recipe.id}`);
    } catch (error) {
      if (isStale()) return;
      playSound("error");
      const errorInfo = getErrorInfo(error);
      setTarget({ status: "error", fridgeId, dishName, ...errorInfo });
      if (isDishNameError(errorInfo) && isMountedRef.current) {
        requestAnimationFrame(() => inputRef.current?.select());
      }
    }
  };

  const handleOpenDone = (recipeId: number) => {
    setTargetDone(null);
    setAskShoppingRecipeId(recipeId);
  };

  const handleFridgeRetry = () => {
    setTarget({ status: "idle" });
    onFridgeRetry();
  };


  return (
    <Section>
      <Form onSubmit={handleSubmit} noValidate aria-label="만들고 싶은 음식으로 레시피 만들기">
        <InputBox>
          <Search size={20} aria-hidden="true" />
          <HiddenLabel htmlFor={inputId}>만들고 싶은 음식 이름</HiddenLabel>
          <Input
            ref={inputRef}
            id={inputId}
            value={value}
            onChange={(event) => {
              setTyped(event.target.value);
              // 이름을 고치기 시작하면 지난 요청의 오류 안내는 맞지 않아 지운다.
              if (targetError) setTarget({ status: "idle" });
            }}
            placeholder="만들고 싶은 음식 이름 (예: 김치찌개)"
            autoComplete="off"
            maxLength={DISH_NAME_MAX_LENGTH}
            // 요청 중에도 포커스가 빠지지 않게 disabled 대신 읽기 전용으로 막는다.
            readOnly={targetLoading !== null}
            aria-describedby={hintId}
          />
        </InputBox>
        <Hint id={hintId}>
          {inputMessage ? <strong role="status">{inputMessage}</strong> : null}
          {value.length > 0 && (
            <span>
              {value.length}/{DISH_NAME_MAX_LENGTH}자
            </span>
          )}
        </Hint>
        <SubmitButton
          type="submit"
          disabled={!isLoading && (fridgeId === null || !dishName)}
          aria-disabled={isLoading || undefined}
        >
          {targetLoading ? "레시피 만드는 중" : isLoading ? "다른 냉장고 레시피 만드는 중" : "레시피 만들기"}
        </SubmitButton>
      </Form>

      {targetLoading && (
        <StatusLine role="status">
          <Spinner size={16} aria-hidden="true" />
          <p>
            <strong>‘{targetLoading.dishName}’ 레시피를 만들고 있어요.</strong> 냉장고 재료와 비교하는 데 몇 초 걸려요.
          </p>
        </StatusLine>
      )}

      {targetError && (
        <StatusLine role="alert">
          <ErrorIcon size={16} aria-hidden="true" />
          <p>
            <strong>레시피를 만들지 못했어요.</strong> {targetError.message}
          </p>
          {targetError.code === "FRIDGE_NOT_FOUND" ? (
            // 화면을 연 뒤 냉장고에서 나가졌으면 같은 fridgeId로는 계속 실패해서 냉장고부터 다시 불러온다.
            <ActionButton type="button" onClick={handleFridgeRetry}>
              냉장고 다시 불러오기
            </ActionButton>
          ) : (
            !isDishNameError(targetError) && (
              <ActionButton type="button" onClick={() => handleSubmit()} disabled={fridgeId === null || !dishName}>
                다시 시도
              </ActionButton>
            )
          )}
        </StatusLine>
      )}

      {targetDone && targetDone.fridgeId === fridgeId && (
        <StatusLine role="status">
          <DoneIcon size={16} aria-hidden="true" />
          <p>‘{targetDone.recipeName}’ 레시피를 만들었어요.</p>
          <ActionLink to={`/recipes/${targetDone.recipeId}`} onClick={() => handleOpenDone(targetDone.recipeId)}>
            레시피 보기
          </ActionLink>
        </StatusLine>
      )}
    </Section>
  );
}

export default TargetRecipeForm;

// 카드 안에서 남은 높이를 채워, 옆 카드와 주요 버튼의 높이를 맞춘다.
const Section = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Form = styled.form`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const InputBox = styled.div`
  height: 52px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text-subtle);
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: border-color 0.16s ease;

  /* 입력칸만 테두리를 그리면 상자 안에서 어색해서 상자 전체에 포커스 테두리를 그린다. */
  &:has(input:focus-visible) {
    border-color: var(--text);
    outline: 1px solid var(--text);
  }

  > svg {
    flex: none;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const HiddenLabel = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

const Input = styled.input`
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: transparent;
  color: var(--text);
  font-size: 16px;

  &::placeholder {
    color: var(--text-subtle);
  }

  &:focus-visible {
    outline: none;
  }

  &:read-only {
    cursor: wait;
  }
`;

// 막혀 있을 때도 버튼 모양이 보이도록 흐리게 하지 않고 바탕을 옅게 섞는다. 냉장고 추천 버튼과 같은 모양이다.
const SubmitButton = styled.button`
  margin-top: auto;
  width: 100%;
  height: 52px;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 0 20px;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.12s ease;

  &:not(:disabled):not([aria-disabled="true"]):active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 3px;
  }

  /* 음식 이름을 적기 전에는 회색 칸으로 조용히 두고, 적으면 검은 주요 버튼으로 바뀐다. */
  &:disabled,
  &[aria-disabled="true"] {
    cursor: not-allowed;
    background: var(--surface-soft);
    color: var(--text-subtle);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Hint = styled.p`
  padding: 0 4px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  font-size: 13px;
  color: var(--text-subtle);

  &:empty {
    display: none;
  }

  strong {
    margin-right: auto;
    color: var(--text-muted);
    font-weight: 600;
  }

  span {
    flex-shrink: 0;
  }
`;

const StatusLine = styled.div`
  padding: 0 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);

  p {
    flex: 1 1 240px;
    min-width: 0;
  }

  strong {
    color: var(--text);
    font-weight: 600;
  }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const Spinner = styled(LoaderCircle)`
  flex: none;
  color: var(--text);
  animation: ${spin} 1s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const ErrorIcon = styled(CircleAlert)`
  flex: none;
  color: var(--danger);
`;

const DoneIcon = styled(CircleCheck)`
  flex: none;
  color: var(--success);
`;

const actionStyle = `
  flex: none;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }
`;

const ActionButton = styled.button`
  ${actionStyle}
`;

const ActionLink = styled(Link)`
  ${actionStyle}
`;
