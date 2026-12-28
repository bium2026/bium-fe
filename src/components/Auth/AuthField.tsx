/*
 * 로그인·회원가입 폼에서 쓰는 입력 칸이다.
 * 라벨, 안내 문구, 오류 메시지를 함께 보여 주고 비밀번호는 보기/숨기기를 지원한다.
 */
import { useId, useState } from "react";
import styled from "@emotion/styled";
import { CircleAlert, Eye, EyeOff } from "lucide-react";

type AuthFieldProps = {
  label: string;
  type?: "text" | "password" | "email";
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: string;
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
  maxLength,
  hint,
  error,
}: AuthFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const isPassword = type === "password";
  const message = error ?? hint;

  return (
    <Wrapper>
      <InputBox>
        <Input
          id={id}
          type={isPassword ? (isPasswordVisible ? "text" : "password") : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder=" "
          maxLength={maxLength}
          // 모바일 키보드가 이메일 첫 글자를 대문자로 바꾸지 않게 한다.
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          $hasToggle={isPassword}
        />
        <Label htmlFor={id}>{label}</Label>

        {isPassword && (
          <ToggleButton
            type="button"
            onClick={() => setIsPasswordVisible((prev) => !prev)}
            aria-label={`${label} ${isPasswordVisible ? "숨기기" : "보기"}`}
            aria-controls={id}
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
  gap: 6px;
  min-width: 0;
`;

const InputBox = styled.div`
  position: relative;
`;

// 빈 placeholder로 브라우저 자동 완성까지 감지해, 값이 있을 때는 라벨을 위에 남긴다.
const Label = styled.label`
  position: absolute;
  left: 16px;
  top: 8px;
  font-size: 16px;
  line-height: 20px;
  color: var(--scene-muted);
  pointer-events: none;
  transform-origin: left top;
  transform: scale(0.75);

  input:placeholder-shown:not(:focus) + & {
    transform: translateY(10px);
  }

  input:focus + & {
    color: var(--scene-accent);
  }

  @media (prefers-reduced-motion: no-preference) {
    transition: transform 0.16s ease;
  }
`;

const Input = styled.input<{ $hasToggle: boolean }>`
  display: block;
  width: 100%;
  height: 56px;
  border: 1px solid color-mix(in srgb, currentColor 22%, transparent);
  border-radius: 12px;
  padding: 20px ${(props) => (props.$hasToggle ? "52px" : "16px")} 4px 15px;
  background: color-mix(in srgb, var(--kitchen-caption) 7%, var(--kitchen-shade));
  font-size: 16px;
  line-height: 20px;
  color: var(--kitchen-caption);
  caret-color: var(--scene-accent);

  &:focus {
    outline: 2px solid var(--scene-accent);
    outline-offset: -2px;
  }

  &[aria-invalid="true"] {
    border-color: var(--scene-error);
  }
`;

const ToggleButton = styled.button`
  position: absolute;
  top: 6px;
  right: 6px;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--scene-muted);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    color: var(--kitchen-caption);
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
  color: ${(props) => (props.$error ? "var(--scene-error)" : "var(--scene-muted)")};

  svg {
    flex-shrink: 0;
    margin-top: 1px;
    color: var(--scene-error);
  }
`;
