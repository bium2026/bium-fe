/*
 * 계정 화면의 보안 패널이다. 지금 비밀번호를 확인하고 새 비밀번호로 바꾼다.
 * 바꾸면 서버가 다른 기기의 로그인을 끊고 새 토큰을 주므로, 이 기기는 그 토큰으로 바꿔 로그인을 이어 간다.
 */
import { useId, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import { changePassword } from "../../api/user";
import { useAuthStore } from "../../store/authStore";
import { Actions, Card, CardHeader, Feedback, Field, Hint, PrimaryButton } from "./accountStyles";

// 백엔드 SignupRequest.PASSWORD_PATTERN과 같다. 서버 규칙이 바뀌면 함께 바꾼다.
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)\S{8,20}$/;
const PASSWORD_MAX_LENGTH = 20;
const PASSWORD_RULE = "공백 없이 영문과 숫자를 넣어 8~20자로 입력해 주세요.";

type FieldName = "current" | "next" | "confirm";
type Values = Record<FieldName, string>;
type Message = { text: string; error: boolean };

const emptyValues: Values = { current: "", next: "", confirm: "" };
const untouched: Record<FieldName, boolean> = { current: false, next: false, confirm: false };

function getErrors(values: Values): Record<FieldName, string> {
  return {
    current: values.current ? "" : "지금 비밀번호를 입력해 주세요.",
    next: !values.next ? "새 비밀번호를 입력해 주세요." : PASSWORD_PATTERN.test(values.next) ? "" : PASSWORD_RULE,
    confirm: !values.confirm ? "새 비밀번호를 한 번 더 입력해 주세요." : values.confirm === values.next ? "" : "새 비밀번호와 같게 입력해 주세요.",
  };
}

// 어느 칸이 틀렸는지 알 수 있는 오류는 그 칸 아래에, 나머지는 패널 아래 문구로 보여 준다.
function getServerError(error: unknown): { field: FieldName | null; text: string } {
  if (error instanceof ApiError) {
    if (error.code === "WRONG_PASSWORD") return { field: "current", text: "지금 비밀번호가 맞지 않아요." };
    if (error.code === "SAME_PASSWORD") return { field: "next", text: "지금 쓰는 비밀번호와 다르게 입력해 주세요." };
    // INVALID_INPUT은 서버가 검증에 실패한 항목의 안내 문구를 보낸다.
    if (error.code === "INVALID_INPUT" || error.code === NETWORK_ERROR) return { field: null, text: error.message };
  }
  return { field: null, text: "비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요." };
}

function PasswordForm() {
  const id = useId();
  const updateTokens = useAuthStore((state) => state.updateTokens);
  const [values, setValues] = useState<Values>(emptyValues);
  const [touched, setTouched] = useState(untouched);
  const [serverError, setServerError] = useState<{ field: FieldName; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const errors = getErrors(values);
  const isDirty = values.current !== "" || values.next !== "" || values.confirm !== "";

  const visibleError = (field: FieldName) => {
    if (serverError?.field === field) return serverError.text;
    return touched[field] ? errors[field] : "";
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving || !isDirty) return;
    const firstInvalid = (["current", "next", "confirm"] as const).find((field) => errors[field]);
    if (firstInvalid) {
      setTouched({ current: true, next: true, confirm: true });
      document.getElementById(`${id}-${firstInvalid}`)?.focus();
      return;
    }
    setIsSaving(true);
    setMessage(null);
    setServerError(null);
    try {
      const tokens = await changePassword(values.current, values.next);
      // 같은 로그인을 이어 가므로 setAuth가 아니라 updateTokens로 토큰만 바꾼다.
      updateTokens(tokens);
      setValues(emptyValues);
      setTouched(untouched);
      setMessage({ text: "비밀번호를 바꿨어요. 다른 기기는 로그아웃돼요.", error: false });
    } catch (error) {
      const { field, text } = getServerError(error);
      if (field) {
        setServerError({ field, text });
        document.getElementById(`${id}-${field}`)?.focus();
      } else {
        setMessage({ text, error: true });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const renderField = (field: FieldName, label: string, autoComplete: string, hint = "") => {
    const error = visibleError(field);
    return (
      <Field>
        <label htmlFor={`${id}-${field}`}>{label}</label>
        <input
          id={`${id}-${field}`}
          type="password"
          autoComplete={autoComplete}
          maxLength={field === "current" ? undefined : PASSWORD_MAX_LENGTH}
          value={values[field]}
          aria-invalid={!!error}
          aria-describedby={`${id}-${field}-hint`}
          disabled={isSaving}
          onChange={(event) => {
            setValues((prev) => ({ ...prev, [field]: event.target.value }));
            if (serverError?.field === field) setServerError(null);
            setMessage(null);
          }}
          onBlur={() => setTouched((prev) => ({ ...prev, [field]: true }))}
        />
        <Hint id={`${id}-${field}-hint`} $error={!!error}>
          {error || hint}
        </Hint>
      </Field>
    );
  };

  return (
    <Card onSubmit={handleSubmit} noValidate aria-labelledby={`${id}-title`}>
      <CardHeader>
        <h2 id={`${id}-title`}>
          <KeyRound size={20} aria-hidden="true" />보안
        </h2>
      </CardHeader>

      {renderField("current", "지금 비밀번호", "current-password")}
      {renderField("next", "새 비밀번호", "new-password", PASSWORD_RULE)}
      {renderField("confirm", "새 비밀번호 확인", "new-password")}

      {message && (
        <Feedback role={message.error ? "alert" : "status"} $error={message.error}>
          {message.text}
        </Feedback>
      )}

      <Actions>
        <PrimaryButton type="submit" aria-disabled={isSaving || !isDirty} disabled={!isDirty && !isSaving}>
          {isSaving ? "바꾸는 중" : "비밀번호 바꾸기"}
        </PrimaryButton>
      </Actions>
    </Card>
  );
}

export default PasswordForm;
