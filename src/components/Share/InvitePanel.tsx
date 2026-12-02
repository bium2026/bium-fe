/*
 * 다른 사람을 내 냉장고에 부르는 초대 코드 영역이다. 멤버 카드 맨 위 줄에 들어간다.
 * 냉장고 주인만 코드를 만들 수 있고, 새 코드를 만들면 이전 코드는 더 이상 쓸 수 없다.
 * 화면을 연 채로 만료 시각이 지나면 코드를 숨기고 새로 만들게 안내한다.
 * 코드 대신 초대 링크(/join/코드)를 복사해 보내면 받은 사람이 열어서 바로 참여할 수 있다.
 */
import { useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Check, Copy, Link2, RefreshCw } from "lucide-react";
import type { InviteCode } from "../../api/fridgeShare";
import { formatExpiresAt, formatInviteCode, getShareErrorMessage, isExpired } from "./shareFormat";
import { Feedback, OutlineButton, PrimaryButton, ScreenReaderText, SmallButton } from "./shareStyles";
import { playSound } from "../../sound/soundEffects";

const COPIED_FEEDBACK_MS = 2000;

type InvitePanelProps = {
  invite: InviteCode | null;
  // 멤버를 내보내 지금 코드가 꺼졌을 때 true
  isRevoked: boolean;
  canInvite: boolean;
  onCreate: () => Promise<void>;
};

type CopyTarget = "code" | "link";
type CopyState = { status: "idle" } | { status: "copied" | "failed"; target: CopyTarget };

function getInviteLink(code: string) {
  return `${window.location.origin}/join/${code}`;
}

function InvitePanel({ invite, isRevoked, canInvite, onCreate }: InvitePanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copyState, setCopyState] = useState<CopyState>({ status: "idle" });
  const copyTimerRef = useRef<number | undefined>(undefined);
  const copyButtonRef = useRef<HTMLButtonElement>(null);
  // 복사가 끝나기 전에 새 코드로 바뀌었는지 확인하려고 지금 코드를 따로 들고 있는다.
  const currentCodeRef = useRef(invite?.code);
  // 만료 시각이 지났는지 다시 보려고, 만료 시각에 맞춰 바꾸는 지금 시각이다.
  const [now, setNow] = useState(() => Date.now());
  const expiresAt = invite?.expiresAt;
  const activeInvite = invite && !isExpired(invite.expiresAt, now) ? invite : null;
  const isInviteExpired = invite !== null && activeInvite === null;

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    if (!expiresAt || isInviteExpired) return;
    const timer = window.setTimeout(() => setNow(Date.now()), new Date(expiresAt).getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [expiresAt, isInviteExpired]);

  useEffect(() => {
    currentCodeRef.current = invite?.code;
  }, [invite]);

  const handleCreate = async () => {
    if (isCreating) return;
    setIsCreating(true);
    setErrorMessage("");
    setCopyState({ status: "idle" });
    const isFirstCode = !activeInvite;
    try {
      await onCreate();
      playSound("success");
      // 첫 코드(만료 뒤 새 코드 포함)를 만들면 만들기 버튼이 사라지므로, 바로 쓸 복사 버튼으로 포커스를 옮긴다.
      if (isFirstCode) requestAnimationFrame(() => copyButtonRef.current?.focus());
    } catch (error) {
      playSound("error");
      setErrorMessage(getShareErrorMessage(error, "초대 코드를 만들지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async (target: CopyTarget) => {
    if (!activeInvite || isCreating) return;
    const { code } = activeInvite;
    window.clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(target === "code" ? code : getInviteLink(code));
      if (currentCodeRef.current !== code) return;
      playSound("success");
      setCopyState({ status: "copied", target });
      copyTimerRef.current = window.setTimeout(() => setCopyState({ status: "idle" }), COPIED_FEEDBACK_MS);
    } catch {
      // 브라우저가 클립보드 권한을 막으면 코드나 링크를 직접 골라 복사할 수 있게 안내한다.
      if (currentCodeRef.current !== code) return;
      playSound("error");
      setCopyState({ status: "failed", target });
    }
  };

  const isCopied = (target: CopyTarget) => copyState.status === "copied" && copyState.target === target;

  if (!canInvite) {
    return (
      <Area aria-labelledby="share-invite-title">
        <AreaTitle id="share-invite-title">초대하기</AreaTitle>
        <Hint>초대 코드는 냉장고 주인만 만들 수 있어요.</Hint>
      </Area>
    );
  }

  return (
    <Area aria-labelledby="share-invite-title" aria-busy={isCreating}>
      <AreaTitle id="share-invite-title">초대하기</AreaTitle>
      {activeInvite ? (
        <CodeRow>
          <CodeBox>
            <CodeText>
              <Code aria-hidden="true">{formatInviteCode(activeInvite.code)}</Code>
              {/* 화면 읽기 프로그램이 코드를 한 글자씩 읽도록 띄어 쓴 값을 따로 둔다. */}
              <ScreenReaderText>초대 코드 {activeInvite.code.split("").join(" ")}</ScreenReaderText>
              <Expires>{formatExpiresAt(activeInvite.expiresAt)}</Expires>
            </CodeText>
            <RenewButton type="button" onClick={handleCreate} aria-disabled={isCreating || undefined}>
              <RefreshCw size={14} aria-hidden="true" />
              {isCreating ? "만드는 중..." : "새 코드"}
            </RenewButton>
          </CodeBox>
          <CopyButtons>
            <PrimaryButton
              ref={copyButtonRef}
              type="button"
              onClick={() => handleCopy("code")}
              aria-disabled={isCreating || undefined}
            >
              {isCopied("code") ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {isCopied("code") ? "복사했어요" : "코드 복사"}
            </PrimaryButton>
            <OutlineButton type="button" onClick={() => handleCopy("link")} aria-disabled={isCreating || undefined}>
              {isCopied("link") ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
              {isCopied("link") ? "복사했어요" : "링크 복사"}
            </OutlineButton>
          </CopyButtons>
        </CodeRow>
      ) : (
        <EmptyRow>
          <Hint role={isRevoked || isInviteExpired ? "status" : undefined}>
            {isRevoked
              ? "멤버를 내보내서 이전 초대 코드는 더 이상 쓸 수 없어요."
              : isInviteExpired
                ? "초대 코드가 만료돼서 더 이상 쓸 수 없어요."
                : "코드를 만들어 보내면 함께 쓸 수 있어요."}
          </Hint>
          <PrimaryButton type="button" onClick={handleCreate} aria-disabled={isCreating || undefined}>
            {isCreating ? "만드는 중..." : isRevoked || isInviteExpired ? "새 코드 만들기" : "초대 코드 만들기"}
          </PrimaryButton>
        </EmptyRow>
      )}

        {copyState.status === "failed" && copyState.target === "code" && (
          <Feedback $error role="alert">
            코드를 복사하지 못했어요. 코드를 직접 선택해 복사해 주세요.
          </Feedback>
        )}
        {copyState.status === "failed" && copyState.target === "link" && activeInvite && (
          <Feedback $error role="alert">
            링크를 복사하지 못했어요. 아래 주소를 직접 선택해 복사해 주세요.
            <LinkText>{getInviteLink(activeInvite.code)}</LinkText>
          </Feedback>
        )}
        {/* 복사 결과는 버튼 글자로도 보이지만 화면 읽기 프로그램에도 알린다. 화면에서 자리를 차지하지 않게 숨겨 둔다. */}
        <ScreenReaderText aria-live="polite">
          {copyState.status === "copied" && `${copyState.target === "code" ? "초대 코드를" : "초대 링크를"} 복사했어요.`}
        </ScreenReaderText>
        {errorMessage && (
          <Feedback $error role="alert">
            {errorMessage}
          </Feedback>
        )}
    </Area>
  );
}

export default InvitePanel;

const LinkText = styled.span`
  display: block;
  margin-top: 4px;
  font-weight: 600;
  overflow-wrap: anywhere;
  user-select: all;
`;

// 멤버 카드 제목 바로 아래 줄. 멤버 목록과는 카드 안 구분선으로 나눈다.
const Area = styled.section`
  border-top: 1px solid var(--border);
  padding: 16px 20px 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
`;

const AreaTitle = styled.h3`
  color: var(--text-muted);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
`;

// 넓은 화면에서는 코드 상자 오른쪽에 복사 버튼을 두고, 좁으면 아래로 내린다.
const CodeRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const CodeBox = styled.div`
  min-width: 0;
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 12px 12px 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const CodeText = styled.div`
  min-width: 0;
  display: grid;
  gap: 2px;
`;

const Code = styled.strong`
  font-variant-numeric: tabular-nums;
  font-size: 24px;
  line-height: 32px;
  font-weight: 700;
  letter-spacing: 1.5px;
  user-select: all;
`;

const Expires = styled.span`
  color: var(--text-subtle);
  font-size: 13px;
  line-height: 18px;
`;

const RenewButton = styled(SmallButton)`
  flex: none;
  color: var(--text-muted);
`;

const CopyButtons = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;

  button {
    padding: 0 16px;
  }
`;

const EmptyRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const Hint = styled.p`
  min-width: 0;
  color: var(--text-muted);
  font-size: 14px;
  line-height: 21px;
`;
