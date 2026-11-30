/*
 * 유통기한 알림 설정 화면이다. 받을 이메일, 알림 켜기, 보낼 시각, D-3·D-day 알림을 정하고 테스트 메일을 보내 본다.
 * 메일은 서버가 정한 시각에 내가 속한 모든 냉장고의 재료를 모아 하루 한 번 보낸다.
 */
import { useEffect, useId, useState, type FormEvent } from "react";
import styled from "@emotion/styled";
import { Bell, ChevronDown, ChevronLeft, CircleAlert, CircleCheck, Mail } from "lucide-react";
import { Link } from "react-router";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import {
  getNotificationSetting,
  saveNotificationSetting,
  sendTestMail,
  type NotificationSetting,
  type NotificationSettingRequest,
} from "../../api/notification";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; saved: NotificationSetting };

type Message = { text: string; error: boolean };

// 06:00부터 22:00까지 30분 간격
const notifyTimes = Array.from({ length: 33 }, (_, index) => {
  const minutes = 6 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 서버 문구가 무엇이 문제인지 알려 주는 오류는 그대로 보여 준다.
const serverMessageCodes = ["INVALID_INPUT", "NOTIFICATION_EMAIL_REQUIRED", "NOTIFICATION_TIMING_REQUIRED", "NOTIFICATION_MAIL_FAILED", NETWORK_ERROR];

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && serverMessageCodes.includes(error.code)) return error.message;
  return fallback;
}

function toForm(setting: NotificationSetting): NotificationSettingRequest {
  return {
    email: setting.email ?? "",
    enabled: setting.enabled,
    notifyTime: setting.notifyTime,
    notifyD3: setting.notifyD3,
    notifyDday: setting.notifyDday,
  };
}

function formatDate(value: string) {
  const [, month, day] = value.split("-").map(Number);
  return `${month}월 ${day}일`;
}

// 서버 시각 "YYYY-MM-DDTHH:mm:ss"를 브라우저 시간대로 바꾸지 않고 그대로 읽는다.
function formatDateTime(value: string) {
  const [date, time] = value.split("T");
  return `${formatDate(date)} ${time.slice(0, 5)}`;
}

function NotificationSettingsPage() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    getNotificationSetting().then(
      (saved) => {
        if (!ignore) setLoad({ status: "success", saved });
      },
      (error: unknown) => {
        if (!ignore) {
          setLoad({ status: "error", message: getErrorMessage(error, "잠시 후 다시 시도해 주세요. 문제가 계속되면 새로고침해 주세요.") });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [attempt]);

  return (
    <Wrapper>
      <Head>
        <BackLink to="/fridge">
          <ChevronLeft size={16} aria-hidden="true" />내 냉장고
        </BackLink>
        <h1>유통기한 알림</h1>
      </Head>

      {load.status === "loading" && (
        <StatusPanel role="status" aria-busy="true">
          <p>알림 설정을 불러오는 중이에요.</p>
        </StatusPanel>
      )}
      {load.status === "error" && (
        <StatusPanel role="alert">
          <strong>알림 설정을 불러오지 못했어요.</strong>
          <p>{load.message}</p>
          <SecondaryButton
            type="button"
            onClick={() => {
              setLoad({ status: "loading" });
              setAttempt((prev) => prev + 1);
            }}
          >
            다시 시도
          </SecondaryButton>
        </StatusPanel>
      )}
      {load.status === "success" && (
        <SettingsForm saved={load.saved} onSaved={(saved) => setLoad({ status: "success", saved })} />
      )}
    </Wrapper>
  );
}

export default NotificationSettingsPage;

type SettingsFormProps = {
  saved: NotificationSetting;
  onSaved: (saved: NotificationSetting) => void;
};

function SettingsForm({ saved, onSaved }: SettingsFormProps) {
  const id = useId();
  const [form, setForm] = useState<NotificationSettingRequest>(() => toForm(saved));
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const email = (form.email ?? "").trim();
  const emailError = !email
    ? form.enabled
      ? "알림을 받을 이메일을 입력해 주세요."
      : ""
    : EMAIL_PATTERN.test(email)
      ? ""
      : "이메일 형식이 올바르지 않아요.";
  const hasEmailError = showErrors && !!emailError;
  // 알림을 켜고 알릴 재료를 하나도 고르지 않으면 보낼 메일이 없다.
  const timingError = form.enabled && !form.notifyD3 && !form.notifyDday ? "알릴 재료를 하나 이상 골라 주세요." : "";
  const isDirty = JSON.stringify({ ...form, email }) !== JSON.stringify({ ...toForm(saved), email: saved.email ?? "" });

  const change = (patch: Partial<NotificationSettingRequest>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setMessage(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    if (emailError) {
      setShowErrors(true);
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    if (timingError) {
      document.getElementById(`${id}-dday`)?.focus();
      return;
    }
    setIsSaving(true);
    setMessage(null);
    try {
      const result = await saveNotificationSetting({ ...form, email: email || null });
      onSaved(result);
      setForm(toForm(result));
      setShowErrors(false);
      setMessage({
        text: result.enabled ? `저장했어요. 매일 ${result.notifyTime}에 알릴 재료가 있으면 메일을 보내요.` : "저장했어요. 알림을 보내지 않아요.",
        error: false,
      });
    } catch (error) {
      setMessage({ text: getErrorMessage(error, "저장하지 못했어요. 잠시 후 다시 시도해 주세요."), error: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    if (isTesting || isDirty || !saved.email) return;
    setIsTesting(true);
    setMessage(null);
    try {
      const result = await sendTestMail();
      setMessage({
        text: `${result.sentTo}로 테스트 메일을 보냈어요. ${result.itemCount > 0 ? `지금 알릴 재료 ${result.itemCount}개를 담았어요.` : "지금은 알릴 재료가 없어 안내만 담았어요."}`,
        error: false,
      });
    } catch (error) {
      setMessage({ text: getErrorMessage(error, "테스트 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."), error: true });
    } finally {
      setIsTesting(false);
    }
  };

  const testHint = !saved.email ? "이메일을 저장하면 보낼 수 있어요." : isDirty ? "바꾼 내용을 먼저 저장해 주세요." : "";
  const enabledSummary = !form.enabled
    ? "지금은 메일을 보내지 않아요"
    : email && !emailError
      ? `매일 ${form.notifyTime}에 ${email}로 보내요`
      : `매일 ${form.notifyTime}에 보내요`;

  return (
    <Form onSubmit={handleSubmit} noValidate aria-label="유통기한 알림 설정">
      <Panel>
        <MasterRow>
          <IconCircle aria-hidden="true">
            <Bell size={20} />
          </IconCircle>
          <RowText>
            <MasterLabel htmlFor={`${id}-enabled`}>유통기한 알림 받기</MasterLabel>
            <MasterSub id={`${id}-enabled-summary`}>{enabledSummary}</MasterSub>
          </RowText>
          <Switch
            id={`${id}-enabled`}
            large
            checked={form.enabled}
            disabled={isSaving}
            describedBy={`${id}-enabled-summary`}
            onChange={(enabled) => change({ enabled })}
          />
        </MasterRow>
      </Panel>

      <SettingsPanel>
        <PanelTitle>받는 방법</PanelTitle>

        <EmailField>
          <RowLabel htmlFor={`${id}-email`}>받을 이메일</RowLabel>
          <EmailInput
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={255}
            placeholder="예: bium@example.com"
            value={form.email ?? ""}
            aria-invalid={hasEmailError}
            aria-describedby={`${id}-email-hint`}
            disabled={isSaving}
            onChange={(event) => change({ email: event.target.value })}
          />
          <Hint id={`${id}-email-hint`} $error={hasEmailError}>
            {hasEmailError && <CircleAlert size={16} aria-hidden="true" />}
            {hasEmailError ? emailError : "알림을 켜려면 받을 이메일이 필요해요."}
          </Hint>
        </EmailField>

        <Fieldset disabled={!form.enabled || isSaving}>
          <SrLegend>보낼 시각과 알릴 재료</SrLegend>
          <Row>
            <RowText>
              <RowLabel htmlFor={`${id}-time`}>보낼 시각</RowLabel>
              <RowSub id={`${id}-time-desc`}>하루 한 번, 내가 속한 모든 냉장고를 모아서</RowSub>
            </RowText>
            <SelectBox>
              <select
                id={`${id}-time`}
                value={form.notifyTime}
                aria-describedby={`${id}-time-desc`}
                onChange={(event) => change({ notifyTime: event.target.value })}
              >
                {/* 다른 화면이나 이전 설정에서 고른 시각이 목록에 없어도 그대로 보여 준다. */}
                {!notifyTimes.includes(form.notifyTime) && <option value={form.notifyTime}>{form.notifyTime}</option>}
                {notifyTimes.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </SelectBox>
          </Row>

          <Divider aria-hidden="true" />

          <KindsTitle id={`${id}-kinds-title`}>알릴 재료</KindsTitle>
          <div
            role="group"
            aria-labelledby={`${id}-kinds-title`}
            aria-describedby={timingError ? `${id}-timing-hint` : undefined}
          >
            <Row>
              <RowText>
                <SwitchLabel htmlFor={`${id}-dday`}>
                  오늘까지인 재료 <Badge $tone="dday">D-day</Badge>
                </SwitchLabel>
              </RowText>
              <Switch id={`${id}-dday`} checked={form.notifyDday} onChange={(notifyDday) => change({ notifyDday })} />
            </Row>
            <Row>
              <RowText>
                <SwitchLabel htmlFor={`${id}-d3`}>
                  3일 남은 재료 <Badge $tone="d3">D-3</Badge>
                </SwitchLabel>
              </RowText>
              <Switch id={`${id}-d3`} checked={form.notifyD3} onChange={(notifyD3) => change({ notifyD3 })} />
            </Row>
          </div>

          {/* 메일 내용은 서버가 보낼 때 정하므로 받는 사람·시각·담을 재료 종류만 보여 준다. */}
          <Preview>
            <PreviewTitle>
              <Mail size={14} aria-hidden="true" />
              메일 미리보기
            </PreviewTitle>
            {form.notifyDday || form.notifyD3 ? (
              <>
                <PreviewTo>
                  {email ? `받는 사람 ${email}` : "받을 이메일이 없어요"} · 매일 {form.notifyTime}
                </PreviewTo>
                <PreviewChips>
                  {form.notifyDday && (
                    <PreviewChip>
                      <Dot aria-hidden="true" $tone="dday" />
                      오늘까지인 재료
                    </PreviewChip>
                  )}
                  {form.notifyD3 && (
                    <PreviewChip>
                      <Dot aria-hidden="true" $tone="d3" />
                      3일 남은 재료
                    </PreviewChip>
                  )}
                </PreviewChips>
              </>
            ) : (
              <PreviewEmpty id={`${id}-timing-hint`}>
                <CircleAlert size={16} aria-hidden="true" />
                알릴 재료를 하나 이상 골라 주세요.
              </PreviewEmpty>
            )}
          </Preview>
        </Fieldset>
      </SettingsPanel>

      <Footer>
        {(saved.lastSentDate || saved.lastFailedAt) && (
          <SendStatus>
            {saved.lastSentDate && <LastSent>마지막으로 보낸 날 {formatDate(saved.lastSentDate)}</LastSent>}
            {saved.lastFailedAt && (
              <LastFailed>
                <CircleAlert size={16} aria-hidden="true" />
                <span>
                  <strong>{formatDateTime(saved.lastFailedAt)}에 알림 메일을 보내지 못했어요.</strong>
                  보내지 못하면 그날 안에 몇 번 더 보내 봐요. 계속 오지 않으면 받을 이메일을 확인하고 테스트 메일을 보내 보세요.
                </span>
              </LastFailed>
            )}
          </SendStatus>
        )}
        <Actions>
          <SecondaryButton
            type="button"
            aria-disabled={isTesting || isDirty || !saved.email}
            aria-describedby={testHint ? `${id}-test-hint` : undefined}
            onClick={handleTest}
          >
            {isTesting ? "보내는 중" : "테스트 메일 보내기"}
          </SecondaryButton>
          <PrimaryButton type="submit" aria-disabled={isSaving || !isDirty} disabled={!isDirty && !isSaving}>
            {isSaving ? "저장하는 중" : "저장"}
          </PrimaryButton>
        </Actions>
      </Footer>

      {(testHint || message) && (
        <Notes>
          {testHint && <TestHint id={`${id}-test-hint`}>{testHint}</TestHint>}
          {message && (
            <Feedback role={message.error ? "alert" : "status"} $error={message.error}>
              {message.error ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
              {message.text}
            </Feedback>
          )}
        </Notes>
      )}
    </Form>
  );
}

type SwitchProps = {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  describedBy?: string;
  large?: boolean;
};

// 투명한 진짜 체크박스를 트랙 위에 덮어, 라벨 연결·키보드·포커스·fieldset 비활성을 브라우저 기본 동작 그대로 쓴다.
function Switch({ id, checked, onChange, disabled, describedBy, large = false }: SwitchProps) {
  return (
    <SwitchBox $large={large}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" />
    </SwitchBox>
  );
}

// 패널 안 행의 좌우 여백. 좁은 화면에서는 조금 줄인다.
const rowInset = `
  padding-inline: 24px;

  @media (max-width: 760px) {
    padding-inline: 20px;
  }
`;

const Wrapper = styled.section`
  width: min(640px, 100%);
  margin: 0 auto;
  /* 한글 문장이 낱말 중간에서 줄바꿈되지 않게 한다. 띄어쓰기 없는 긴 글자(이메일 등)는 칸 끝에서 끊는다. */
  word-break: keep-all;
  overflow-wrap: break-word;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Head = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;

  h1 {
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.6px;
    line-height: 1.3;
  }
`;

const BackLink = styled(Link)`
  width: fit-content;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const Panel = styled.div`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
`;

const StatusPanel = styled(Panel)`
  padding: 20px 24px;
  display: grid;
  justify-items: start;
  gap: 8px;

  strong {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.2px;
  }

  p {
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-muted);
  }

  button {
    margin-top: 4px;
  }
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const MasterRow = styled.div`
  ${rowInset}
  padding-block: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
`;

const IconCircle = styled.span`
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text);
  display: grid;
  place-items: center;
`;

const RowText = styled.div`
  flex: 1 1 160px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const RowLabel = styled.label`
  width: fit-content;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
`;

// 스위치와 연결된 제목은 눌러도 켜고 끌 수 있어 손가락 커서를 보여 준다.
const SwitchLabel = styled(RowLabel)`
  cursor: pointer;

  fieldset:disabled & {
    cursor: not-allowed;
  }
`;

const MasterLabel = styled(SwitchLabel)`
  font-size: 17px;
  letter-spacing: -0.2px;
`;

const MasterSub = styled.span`
  font-size: 14px;
  color: var(--text-muted);
  overflow-wrap: anywhere;
`;

const RowSub = styled.span`
  font-size: 13px;
  color: var(--text-muted);
`;

const SettingsPanel = styled(Panel)`
  padding-bottom: 8px;
`;

const PanelTitle = styled.h2`
  ${rowInset}
  padding-block: 24px 8px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.3px;
`;

const KindsTitle = styled(PanelTitle)`
  padding-top: 16px;
`;

const EmailField = styled.div`
  ${rowInset}
  padding-block: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const EmailInput = styled.input`
  /* 입력칸 기본 너비가 패널보다 넓어 좁은 화면에서 패널 밖으로 나가지 않게 칸 너비에 맞춘다. */
  width: 100%;
  min-width: 0;
  height: 48px;
  border: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text);
  padding: 0 16px;
  font-size: 16px;

  &::placeholder {
    color: var(--text-subtle);
  }

  &[aria-invalid="true"] {
    box-shadow: inset 0 0 0 1px var(--danger);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

const Hint = styled.p<{ $error?: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: ${(props) => (props.$error ? "14px" : "13px")};
  font-weight: ${(props) => (props.$error ? 500 : 400)};
  color: var(--text-muted);

  svg {
    flex: none;
    color: var(--danger);
  }
`;

const Fieldset = styled.fieldset`
  /* fieldset 기본 최소 너비(min-content) 때문에 좁은 화면에서 패널 밖으로 넘치지 않게 한다. */
  min-width: 0;
  border: 0;
  padding: 0;
  margin: 0;

  &:disabled {
    opacity: 0.45;
  }
`;

const SrLegend = styled.legend`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

const Row = styled.div`
  ${rowInset}
  padding-block: 14px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
`;

const SelectBox = styled.div`
  position: relative;
  flex: none;

  select {
    height: 40px;
    min-width: 112px;
    border: 0;
    border-radius: 9999px;
    background: var(--surface-soft);
    color: var(--text);
    padding: 0 36px 0 16px;
    font-size: 15px;
    font-weight: 600;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }

  select:disabled {
    cursor: not-allowed;
  }

  svg {
    position: absolute;
    right: 14px;
    top: 12px;
    pointer-events: none;
    color: var(--text-muted);
  }
`;

const Divider = styled.div`
  height: 1px;
  margin: 8px 24px;
  background: var(--border);

  @media (max-width: 760px) {
    margin-inline: 20px;
  }
`;

const Badge = styled.span<{ $tone: "dday" | "d3" }>`
  height: 22px;
  padding: 0 8px;
  border-radius: 9999px;
  background: ${(props) => (props.$tone === "dday" ? "var(--block-coral)" : "var(--block-cream)")};
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
`;

const SwitchBox = styled.span<{ $large: boolean }>`
  flex: none;
  position: relative;
  width: ${(props) => (props.$large ? "52px" : "48px")};
  height: ${(props) => (props.$large ? "32px" : "28px")};

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  input:disabled {
    cursor: not-allowed;
  }

  > span {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 9999px;
    padding: 3px;
    background: var(--text-subtle);
    transition: background 0.2s ease;
  }

  > span::after {
    content: "";
    display: block;
    width: ${(props) => (props.$large ? "26px" : "22px")};
    height: ${(props) => (props.$large ? "26px" : "22px")};
    border-radius: 9999px;
    background: var(--surface);
    transition: transform 0.2s ease;
  }

  input:checked + span {
    background: var(--primary);
  }

  input:checked + span::after {
    transform: translateX(20px);
  }

  input:focus-visible + span {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    > span,
    > span::after {
      transition: none;
    }
  }
`;

const Preview = styled.div`
  margin: 8px 24px 16px;
  padding: 16px;
  border-radius: 12px;
  background: var(--surface-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;

  @media (max-width: 760px) {
    margin-inline: 20px;
  }
`;

const PreviewTitle = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
`;

const PreviewTo = styled.span`
  font-size: 14px;
  color: var(--text-muted);
  overflow-wrap: anywhere;
`;

const PreviewChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
`;

const PreviewChip = styled.span`
  height: 28px;
  padding: 0 10px;
  border-radius: 9999px;
  background: var(--surface);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
`;

const Dot = styled.span<{ $tone: "dday" | "d3" }>`
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: ${(props) => (props.$tone === "dday" ? "var(--danger)" : "var(--warning)")};
`;

const PreviewEmpty = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-muted);

  svg {
    flex: none;
    color: var(--warning);
  }
`;

const Footer = styled.div`
  padding-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

// 보낸 날과 보내지 못한 때를 버튼 옆에 모아, 좁으면 버튼 위로 내려가게 한다.
const SendStatus = styled.div`
  flex: 1 1 260px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const LastSent = styled.p`
  font-size: 14px;
  color: var(--text-muted);
`;

const LastFailed = styled.p`
  border-radius: 12px;
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  padding: 10px 14px;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text);
  word-break: keep-all;

  svg {
    flex: none;
    margin-top: 2px;
    color: var(--danger);
  }

  strong {
    display: block;
    font-weight: 600;
  }
`;

const Actions = styled.div`
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  @media (max-width: 760px) {
    width: 100%;

    button {
      flex: 1;
    }
  }
`;

const buttonBase = `
  height: 44px;
  border: 0;
  border-radius: 9999px;
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
`;

const PrimaryButton = styled.button`
  ${buttonBase}
  min-width: 88px;
  background: var(--primary);
  color: var(--on-primary);

  &:disabled,
  &[aria-disabled="true"] {
    background: var(--surface-soft);
    color: var(--text-subtle);
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled.button`
  ${buttonBase}
  background: var(--surface-soft);
  color: var(--text);

  &[aria-disabled="true"] {
    color: var(--text-subtle);
    cursor: not-allowed;
  }
`;

const Notes = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  text-align: right;

  @media (max-width: 760px) {
    align-items: flex-start;
    text-align: left;
  }
`;

const TestHint = styled.p`
  font-size: 13px;
  color: var(--text-muted);
`;

const Feedback = styled.p<{ $error: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text);

  svg {
    flex: none;
    margin-top: 2px;
    color: ${(props) => (props.$error ? "var(--danger)" : "var(--success)")};
  }
`;
