/*
 * 로그인·회원가입 폼의 공통 틀이다.
 * 입력 칸 목록과 제출 버튼을 배치하고, 제출할 수 없는 상태면 버튼을 막는다.
 * 위쪽에 안내 문구(notice)를, 제출 버튼 위에 서버 요청 오류(error)를 보여 준다.
 */
import type { FormEvent, ReactNode } from "react";
import styled from "@emotion/styled";
import { ArrowRight, CircleAlert, CircleCheck, Clock } from "lucide-react";

type AuthFormProps = {
  submitLabel: string;
  canSubmit: boolean;
  onSubmit: () => void;
  // success는 가입 완료처럼 끝난 일을, warning은 로그인 만료처럼 다시 해야 할 일을 알린다.
  notice?: { tone: "success" | "warning"; text: string };
  error?: string;
  children: ReactNode;
};

function AuthForm({ submitLabel, canSubmit, onSubmit, notice, error, children }: AuthFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit();
  };

  return (
    // 브라우저 기본 검증 말풍선 대신 각 입력 칸 아래에 직접 메시지를 보여 준다.
    <Form noValidate onSubmit={handleSubmit}>
      {notice && (
        <FormMessage role="status" $iconColor={notice.tone === "success" ? "var(--success)" : "var(--warning)"}>
          {notice.tone === "success" ? (
            <CircleCheck size={18} aria-hidden="true" />
          ) : (
            <Clock size={18} aria-hidden="true" />
          )}
          {notice.text}
        </FormMessage>
      )}
      {children}
      {error && (
        <FormMessage role="alert" $iconColor="var(--danger)">
          <CircleAlert size={18} aria-hidden="true" />
          {error}
        </FormMessage>
      )}
      <SubmitButton type="submit" disabled={!canSubmit}>
        {submitLabel}
        <ArrowRight size={19} aria-hidden="true" />
      </SubmitButton>
    </Form>
  );
}

export default AuthForm;

const Form = styled.form`
  display: grid;
  gap: 20px;
`;

// 색은 아이콘에만 쓰고 바탕은 회색 칸으로 둬서 안내와 오류가 화면에서 튀지 않게 한다.
const FormMessage = styled.p<{ $iconColor: string }>`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text);

  svg {
    flex-shrink: 0;
    margin-top: 1px;
    color: ${(props) => props.$iconColor};
  }
`;

const SubmitButton = styled.button`
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 52px;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  padding: 0 20px;
  font-size: 16px;
  font-weight: 650;
  box-shadow: inset 0 -3px 0 var(--selection), var(--shadow-sm);
  cursor: pointer;
  transition: transform 0.12s ease;

  @media (prefers-reduced-motion: no-preference) {
    &:hover:not(:disabled) {
      transform: translateY(-2px);
    }

    &:active:not(:disabled) {
      transform: translateY(1px);
    }
  }

  &:disabled {
    cursor: not-allowed;
    background: color-mix(in srgb, var(--primary) 78%, var(--disabled-bg));
  }
`;
