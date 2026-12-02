/*
 * 유통기한 알림 설정 화면이다. 받을 이메일, 알림 켜기, 보낼 시각, D-3·D-day 알림을 정하고 테스트 메일을 보내 본다.
 * 메일은 서버가 정한 시각에 내가 속한 모든 냉장고의 재료를 모아 하루 한 번 보낸다.
 * 설정 하나가 한 줄이고, 스위치와 시각은 바꾸면 바로 저장한다. 저장하지 못하면 원래 값으로 돌아간다.
 * 이메일은 입력 중에 저장하지 않도록 저장 버튼으로 따로 저장한다.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import styled from "@emotion/styled";
import { ChevronDown, ChevronLeft, CircleAlert, CircleCheck } from "lucide-react";
import { Link } from "react-router";
import { ApiError, NETWORK_ERROR } from "../../api/client";
import {
  getNotificationSetting,
  saveNotificationSetting,
  sendTestMail,
  type NotificationSetting,
  type NotificationSettingRequest,
} from "../../api/notification";
import Chip from "../Common/Chip";
import EmptyState from "../Common/EmptyState";
import { formatDday, getExpiryChip } from "../Common/expiry";
import { Switch } from "../Common/Switch";
import { playSound } from "../../sound/soundEffects";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; saved: NotificationSetting };

// 오류·완료 문구를 띄울 자리. 설정 패널 아래와 이메일 패널 아래 중 하나다.
type MessageAt = "settings" | "mail";

type Message = { text: string; error: boolean; at: MessageAt };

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

function toRequest(setting: NotificationSetting): NotificationSettingRequest {
  return {
    email: setting.email,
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
        <Panel>
          <EmptyState
            kind="error"
            title="알림 설정을 불러오지 못했어요."
            description={load.message}
            action={{
              label: "다시 시도",
              onClick: () => {
                setLoad({ status: "loading" });
                setAttempt((prev) => prev + 1);
              },
            }}
          />
        </Panel>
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

type TestState = "idle" | "sending" | "sent";

// 테스트 메일을 보낸 뒤 "발송됨"을 보여 주는 시간
const SENT_LABEL_MS = 2500;

function SettingsForm({ saved, onSaved }: SettingsFormProps) {
  const id = useId();
  // 저장하는 동안 화면은 이 값을 먼저 보여 준다. 끝나면 지워서, 실패했을 때는 저장된 값으로 돌아간다.
  const [pending, setPending] = useState<Partial<NotificationSettingRequest> | null>(null);
  // 스위치를 빠르게 여러 번 눌러도 저장 요청이 겹치지 않게 렌더링을 기다리지 않고 막는다.
  const savingRef = useRef(false);
  const [emailDraft, setEmailDraft] = useState(saved.email ?? "");
  const [showEmailError, setShowEmailError] = useState(false);
  const [test, setTest] = useState<TestState>("idle");
  const [message, setMessage] = useState<Message | null>(null);

  const view = { ...toRequest(saved), ...pending };
  const email = emailDraft.trim();
  const isEmailDirty = email !== (saved.email ?? "");
  const isSavingEmail = pending !== null && "email" in pending;
  const emailError = !email
    ? saved.enabled
      ? "알림을 받을 이메일을 입력해 주세요."
      : ""
    : EMAIL_PATTERN.test(email)
      ? ""
      : "이메일 형식이 올바르지 않아요.";
  // 알림을 켜 두었는데 저장된 주소가 없으면 메일이 가지 않으니 바로 알린다.
  const hasEmailError = !!emailError && (showEmailError || (saved.enabled && !saved.email && !email));
  const canTest = !!saved.email && !isEmailDirty;
  const testHint = !saved.email ? "이메일을 저장하면 보낼 수 있어요." : isEmailDirty ? "바꾼 이메일을 먼저 저장해 주세요." : "";

  useEffect(() => {
    if (test !== "sent") return;
    const timer = window.setTimeout(() => setTest("idle"), SENT_LABEL_MS);
    return () => window.clearTimeout(timer);
  }, [test]);

  const save = async (patch: Partial<NotificationSettingRequest>, at: MessageAt) => {
    if (savingRef.current) return false;
    savingRef.current = true;
    setPending(patch);
    setMessage(null);
    try {
      onSaved(await saveNotificationSetting({ ...toRequest(saved), ...patch }));
      return true;
    } catch (error) {
      setMessage({ text: getErrorMessage(error, "저장하지 못했어요. 잠시 후 다시 시도해 주세요."), error: true, at });
      return false;
    } finally {
      savingRef.current = false;
      setPending(null);
    }
  };

  const focusEmail = () => document.getElementById(`${id}-email`)?.focus();

  // 스위치는 저장에 성공하면 켜고 끄는 소리를, 실패하면 오류 소리를 낸다. 저장 중에 누른 것은 무시한다.
  const saveSwitch = async (patch: Partial<NotificationSettingRequest>, turningOn: boolean) => {
    if (savingRef.current) return;
    playSound((await save(patch, "settings")) ? (turningOn ? "toggleOn" : "toggleOff") : "error");
  };

  const toggleEnabled = () => {
    if (view.enabled) {
      saveSwitch({ enabled: false }, false);
      return;
    }
    if (!saved.email) {
      playSound("error");
      setShowEmailError(true);
      setMessage({ text: "알림을 받을 이메일을 먼저 저장해 주세요.", error: true, at: "settings" });
      focusEmail();
      return;
    }
    // 꺼 둔 동안에는 알릴 재료를 고를 수 없으니, 하나도 고르지 않은 채로 켜면 둘 다 켠다(서버 기본값과 같다).
    const noKinds = !view.notifyD3 && !view.notifyDday;
    saveSwitch(noKinds ? { enabled: true, notifyD3: true, notifyDday: true } : { enabled: true }, true);
  };

  const toggleKind = (key: "notifyD3" | "notifyDday") => {
    const next = !view[key];
    const other = key === "notifyD3" ? view.notifyDday : view.notifyD3;
    if (!next && !other) {
      playSound("error");
      setMessage({ text: "알릴 재료를 하나 이상 골라 주세요.", error: true, at: "settings" });
      return;
    }
    saveSwitch(key === "notifyD3" ? { notifyD3: next } : { notifyDday: next }, next);
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEmailDirty || savingRef.current) return;
    if (emailError) {
      setShowEmailError(true);
      focusEmail();
      return;
    }
    if (await save({ email: email || null }, "mail")) {
      setEmailDraft(email);
      setShowEmailError(false);
      setMessage({ text: email ? "받을 이메일을 저장했어요." : "받을 이메일을 지웠어요.", error: false, at: "mail" });
    }
  };

  const handleTest = async () => {
    if (test !== "idle" || !canTest) return;
    setTest("sending");
    setMessage(null);
    try {
      await sendTestMail();
      setTest("sent");
    } catch (error) {
      setTest("idle");
      setMessage({ text: getErrorMessage(error, "테스트 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."), error: true, at: "mail" });
    }
  };

  const feedback = (at: MessageAt) =>
    message?.at === at && (
      <Feedback role={message.error ? "alert" : "status"} $error={message.error}>
        {message.error ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
        {message.text}
      </Feedback>
    );

  return (
    <>
      <List>
        <SwitchRow>
          <Switch type="button" role="switch" aria-checked={view.enabled} $on={view.enabled} onClick={toggleEnabled}>
            유통기한 알림 받기
            <span aria-hidden="true" className="track" />
          </Switch>
        </SwitchRow>
        <Fieldset disabled={!view.enabled}>
          <SrLegend>알릴 재료와 보낼 시각</SrLegend>
          <SwitchRow>
            <Switch
              type="button"
              role="switch"
              aria-checked={view.notifyDday}
              $on={view.notifyDday}
              onClick={() => toggleKind("notifyDday")}
            >
              <SwitchText>
                오늘까지인 재료 <Chip size="sm" {...getExpiryChip(0)}>
                  {formatDday(0)}
                </Chip>
              </SwitchText>
              <span aria-hidden="true" className="track" />
            </Switch>
          </SwitchRow>
          <SwitchRow>
            <Switch
              type="button"
              role="switch"
              aria-checked={view.notifyD3}
              $on={view.notifyD3}
              onClick={() => toggleKind("notifyD3")}
            >
              <SwitchText>
                3일 남은 재료 <Chip size="sm" {...getExpiryChip(3)}>
                  {formatDday(3)}
                </Chip>
              </SwitchText>
              <span aria-hidden="true" className="track" />
            </Switch>
          </SwitchRow>
          <Row>
            <RowLabel htmlFor={`${id}-time`}>보낼 시각</RowLabel>
            <SelectBox>
              <select
                id={`${id}-time`}
                value={view.notifyTime}
                onChange={(event) => save({ notifyTime: event.target.value }, "settings")}
              >
                {/* 다른 화면이나 이전 설정에서 고른 시각이 목록에 없어도 그대로 보여 준다. */}
                {!notifyTimes.includes(view.notifyTime) && <option value={view.notifyTime}>{view.notifyTime}</option>}
                {notifyTimes.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </SelectBox>
          </Row>
        </Fieldset>
      </List>
      {feedback("settings")}

      <List>
        <EmailForm onSubmit={handleEmailSubmit} noValidate>
          <RowLabel htmlFor={`${id}-email`}>받을 이메일</RowLabel>
          <EmailLine>
            <EmailInput
              id={`${id}-email`}
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={255}
              placeholder="예: bium@example.com"
              value={emailDraft}
              aria-invalid={hasEmailError}
              aria-describedby={hasEmailError ? `${id}-email-hint` : undefined}
              readOnly={isSavingEmail}
              onChange={(event) => {
                setEmailDraft(event.target.value);
                if (message?.at === "mail") setMessage(null);
              }}
            />
            <PrimaryButton type="submit" aria-disabled={!isEmailDirty || isSavingEmail}>
              {isSavingEmail ? "저장하는 중" : "저장하기"}
            </PrimaryButton>
          </EmailLine>
          {hasEmailError && (
            <Hint id={`${id}-email-hint`}>
              <CircleAlert size={16} aria-hidden="true" />
              {emailError}
            </Hint>
          )}
        </EmailForm>
        <Row>
          <RowText>
            <RowTitle>테스트 메일</RowTitle>
            {testHint && <TestHint id={`${id}-test-hint`}>{testHint}</TestHint>}
          </RowText>
          <SecondaryButton
            type="button"
            aria-disabled={test !== "idle" || !canTest}
            aria-describedby={testHint ? `${id}-test-hint` : undefined}
            aria-live="polite"
            $sent={test === "sent"}
            onClick={handleTest}
          >
            {test === "sending" ? "보내는 중" : test === "sent" ? "발송됨 ✓" : "보내기"}
          </SecondaryButton>
        </Row>
      </List>
      {feedback("mail")}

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
    </>
  );
}

// 패널 안 줄의 좌우 여백. 좁은 화면에서는 조금 줄인다.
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

// 설정을 한 줄에 하나씩 늘어놓은 패널. 줄 사이에 선을 긋는다.
const List = styled.div`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  overflow: hidden;

  > :first-child {
    border-top: 0;
  }
`;

const Row = styled.div`
  ${rowInset}
  min-height: 60px;
  padding-block: 8px;
  border-top: 1px solid var(--border-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`;

const SwitchRow = styled(Row)`
  padding-block: 8px;

  button {
    font-size: 16px;
  }
`;

const SwitchText = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const RowText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const RowTitle = styled.span`
  font-size: 16px;
  font-weight: 600;
`;

const RowLabel = styled.label`
  font-size: 16px;
  font-weight: 600;
`;

const Fieldset = styled.fieldset`
  /* fieldset 기본 최소 너비(min-content) 때문에 좁은 화면에서 패널 밖으로 넘치지 않게 한다. */
  min-width: 0;
  border: 0;
  padding: 0;
  margin: 0;

  /* 알림을 끄면 안의 스위치·고르기 칸을 누를 수 없는 회색(--disabled-bg/--disabled-text)으로 바꾼다. */
  &:disabled {
    color: var(--disabled-text);
  }

  &:disabled select {
    background: var(--disabled-bg);
    color: var(--disabled-text);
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

const EmailForm = styled.form`
  ${rowInset}
  padding-block: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const EmailLine = styled.div`
  display: flex;
  gap: 8px;
`;

const EmailInput = styled.input`
  /* 입력칸 기본 너비가 패널보다 넓어 좁은 화면에서 패널 밖으로 나가지 않게 칸 너비에 맞춘다. */
  flex: 1;
  min-width: 0;
  height: 44px;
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
`;

const Hint = styled.p`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-muted);

  svg {
    flex: none;
    color: var(--danger);
  }
`;

const TestHint = styled.p`
  font-size: 13px;
  color: var(--text-muted);
`;

const SendStatus = styled.div`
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

const buttonBase = `
  height: 44px;
  flex: none;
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

  &[aria-disabled="true"] {
    background: var(--disabled-bg);
    color: var(--disabled-text);
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled.button<{ $sent?: boolean }>`
  ${buttonBase}
  /* "보내기"와 "발송됨 ✓"이 바뀌어도 버튼 너비가 흔들리지 않게 한다. */
  min-width: 96px;
  background: var(--surface-soft);
  color: ${(props) => (props.$sent ? "var(--success)" : "var(--text)")};

  &[aria-disabled="true"] {
    color: ${(props) => (props.$sent ? "var(--success)" : "var(--text-subtle)")};
    cursor: not-allowed;
  }
`;

const Feedback = styled.p<{ $error: boolean }>`
  margin-top: -4px;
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
