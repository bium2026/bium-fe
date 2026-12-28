/*
 * 로그인·회원가입 폼의 공통 틀이다.
 * 입력 칸 목록과 제출 버튼을 배치하고, 제출할 수 없는 상태면 버튼을 막는다.
 * 위쪽에 안내 문구(notice)를, 제출 버튼 위에 서버 요청 오류(error)를 보여 준다.
 */
import type { FormEvent, ReactNode } from "react";
import styled from "@emotion/styled";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";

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
        <FormMessage role="status" $iconColor="var(--scene-accent)">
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
        <FormMessage role="alert" $iconColor="var(--scene-error)">
          <CircleAlert size={18} aria-hidden="true" />
          {error}
        </FormMessage>
      )}
      <SubmitButton type="submit" disabled={!canSubmit}>
        {submitLabel}
      </SubmitButton>
    </Form>
  );
}

export default AuthForm;

const Form = styled.form`
  display: grid;
  gap: 14px;
`;

const FormMessage = styled.p<{ $iconColor: string }>`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--kitchen-shade) 68%, transparent);
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--kitchen-caption);

  svg {
    flex-shrink: 0;
    margin-top: 1px;
    color: ${(props) => props.$iconColor};
  }
`;

const SubmitButton = styled.button`
  margin-top: 10px;
  height: 52px;
  border: 0;
  border-radius: 12px;
  background: var(--scene-accent);
  color: var(--kitchen-shade);
  padding: 0 20px;
  font-size: 16px;
  font-weight: 650;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: color-mix(in srgb, var(--scene-accent) 68%, var(--kitchen-caption));
  }

  &:disabled {
    cursor: not-allowed;
    background: color-mix(in srgb, var(--scene-accent) 82%, var(--kitchen-shade));
  }
`;
