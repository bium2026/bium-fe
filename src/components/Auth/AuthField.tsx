/*
 * 로그인·회원가입 폼에서 쓰는 입력 칸이다.
 * 라벨, 안내 문구, 오류 메시지를 함께 보여 주고 비밀번호는 보기/숨기기를 지원한다.
 */
import { useId, useState } from "react";
import styled from "@emotion/styled";
import { CircleAlert, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";

type AuthFieldProps = {
  label: string;
  type?: "text" | "password" | "email";
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: string;
  placeholder?: string;
  maxLength?: number;
  hint?: string;
  error?: string;
};

function AuthField({
  label,
  type = "text",
  value,
  onChange,
  onBlur,
  autoComplete,
  placeholder,
  maxLength,
  hint,
  error,
}: AuthFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const isPassword = type === "password";
  const Icon = isPassword ? LockKeyhole : type === "email" ? Mail : UserRound;
  const message = error ?? hint;

  return (
    <Wrapper>
      <Label htmlFor={id}>{label}</Label>

      <InputBox>
        <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
        <Input
          id={id}
          type={isPassword ? (isPasswordVisible ? "text" : "password") : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={maxLength}
          // 모바일 키보드가 이메일 첫 글자를 대문자로 바꾸지 않게 한다.
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          $hasToggle={isPassword}
          $invalid={Boolean(error)}
        />

        {isPassword && (
          <ToggleButton
            type="button"
            onClick={() => setIsPasswordVisible((prev) => !prev)}
            aria-label={isPasswordVisible ? "비밀번호 숨기기" : "비밀번호 보기"}
          >
            {isPasswordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </ToggleButton>
        )}
      </InputBox>

      {message && (
        <Message id={messageId} $error={Boolean(error)}>
          {error && <CircleAlert size={16} aria-hidden="true" />}
          {message}
        </Message>
      )}
    </Wrapper>
  );
}

export default AuthField;

const Wrapper = styled.div`
  display: grid;
  gap: 8px;
`;

const Label = styled.label`
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
`;

const InputBox = styled.div`
  position: relative;

  > svg {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: var(--text-muted);
  }
`;

const Input = styled.input<{ $hasToggle: boolean; $invalid: boolean }>`
  width: 100%;
  height: 52px;
  border: 1px solid ${(props) => (props.$invalid ? "var(--danger)" : "var(--border)")};
  border-radius: 14px;
  padding: 0 ${(props) => (props.$hasToggle ? "52px" : "16px")} 0 46px;
  background: color-mix(in srgb, var(--surface-soft) 42%, var(--surface));
  box-shadow: inset 0 2px 3px color-mix(in srgb, var(--border) 18%, transparent);
  font-size: 16px;
  color: var(--text);
  &:focus-visible {
    background: var(--surface);
    outline-color: var(--primary);
  }

  &::placeholder {
    color: var(--text-subtle);
  }
`;

const ToggleButton = styled.button`
  position: absolute;
  top: 6px;
  right: 6px;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    color: var(--text);
  }
`;

// 비밀번호 규칙처럼 두 줄로 넘어가는 오류도 있어 아이콘을 첫 줄에 맞춘다.
const Message = styled.p<{ $error: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 13px;
  font-weight: ${(props) => (props.$error ? 500 : 400)};
  line-height: 1.4;
  color: ${(props) => (props.$error ? "var(--text)" : "var(--text-muted)")};

  svg {
    flex-shrink: 0;
    margin-top: 1px;
    color: var(--danger);
  }
`;
