/*
 * 냉장고 공유 화면 맨 아래의 위험 구역이다. 되돌리기 어려운 동작만 모아 빨간 테두리 패널에 둔다.
 * 주인은 다른 멤버에게 주인을 넘기거나 멤버를 내보낼 수 있고, 멤버는 스스로 나갈 수 있다.
 * 모두 그 줄 아래에서 한 번 더 확인한 뒤 진행한다. 할 수 있는 동작이 없으면 패널을 그리지 않는다.
 */
import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import styled from "@emotion/styled";
import type { MemberRole } from "../../api/fridge";
import type { FridgeMember } from "../../api/fridgeShare";
import { playSound } from "../../sound/soundEffects";
import { getShareErrorMessage } from "./shareFormat";
import { Avatar, Feedback, OutlineButton, PanelTitle, PrimaryButton, getAvatarTone } from "./shareStyles";

type DangerZoneProps = {
  members: FridgeMember[];
  myRole: MemberRole;
  onRemove: (member: FridgeMember) => Promise<void>;
  onTransfer: (member: FridgeMember) => Promise<void>;
  onLeave: () => Promise<void>;
};

type DangerAction = "transfer" | "remove" | "leave";

const actionCopy: Record<DangerAction, { title: string; description: string; button: string }> = {
  transfer: {
    title: "주인 넘기기",
    description: "다른 멤버가 주인이 되고, 나는 멤버가 돼요.",
    button: "주인 넘기기",
  },
  remove: {
    title: "멤버 내보내기",
    description: "내보내면 지금 초대 코드도 함께 못 쓰게 돼요.",
    button: "내보내기",
  },
  leave: {
    title: "냉장고 나가기",
    description: "다시 들어오려면 초대 코드를 받아야 해요.",
    button: "나가기",
  },
};

const failureMessage: Record<DangerAction, string> = {
  remove: "멤버를 내보내지 못했어요. 잠시 후 다시 시도해 주세요.",
  transfer: "주인을 넘기지 못했어요. 잠시 후 다시 시도해 주세요.",
  leave: "냉장고에서 나가지 못했어요. 잠시 후 다시 시도해 주세요.",
};

function getConfirmText(action: DangerAction, target: FridgeMember | null) {
  if (action === "leave") return "이 냉장고에서 나갈까요? 다시 들어오려면 초대 코드를 받아야 해요.";
  if (!target) return action === "transfer" ? "주인을 넘길 멤버를 골라 주세요." : "내보낼 멤버를 골라 주세요.";
  const { nickname } = target;
  if (action === "transfer") {
    return `${nickname} 님에게 주인을 넘길까요? 나는 멤버가 되고, 초대 코드·내보내기·피드 공개는 ${nickname} 님만 할 수 있어요.`;
  }
  return `${nickname} 님을 냉장고에서 내보낼까요? 지금 초대 코드도 함께 못 쓰게 돼요.`;
}

// 주인이 나가면 냉장고를 관리할 사람이 없어지므로 멤버만 나갈 수 있다. 주인 혼자면 넘기거나 내보낼 사람이 없다.
function getActions(myRole: MemberRole, hasOthers: boolean): DangerAction[] {
  if (myRole === "OWNER") return hasOthers ? ["transfer", "remove"] : [];
  return ["leave"];
}

function DangerZone({ members, myRole, onRemove, onTransfer, onLeave }: DangerZoneProps) {
  const titleId = useId();
  const pickerName = useId();
  const others = members.filter((member) => !member.isMe);
  const actions = getActions(myRole, others.length > 0);
  const [confirming, setConfirming] = useState<DangerAction | null>(null);
  // 고를 멤버가 한 명뿐이면 미리 골라 두고, 여럿이면 직접 고르게 한다.
  const [targetId, setTargetId] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [removedNickname, setRemovedNickname] = useState("");
  const triggerRefs = useRef(new Map<DangerAction, HTMLButtonElement>());

  if (actions.length === 0) return null;

  const target = others.find((member) => member.userId === targetId) ?? null;
  const needsTarget = confirming === "transfer" || confirming === "remove";

  const openConfirm = (action: DangerAction) => {
    setConfirming(action);
    setTargetId(others.length === 1 ? others[0].userId : null);
    setErrorMessage("");
    setRemovedNickname("");
  };

  const focusTrigger = (action: DangerAction) => {
    // 확인 영역이 사라지면 포커스가 갈 곳을 잃으므로 처음 누른 버튼으로, 그 버튼도 없으면 멤버 카드 제목으로 옮긴다.
    requestAnimationFrame(() => {
      const trigger = triggerRefs.current.get(action);
      (trigger ?? document.getElementById("share-member-title"))?.focus();
    });
  };

  const cancelConfirm = () => {
    if (isBusy || confirming === null) return;
    const action = confirming;
    setConfirming(null);
    setErrorMessage("");
    focusTrigger(action);
  };

  const handleConfirm = async () => {
    if (isBusy || confirming === null) return;
    if (needsTarget && !target) return;
    const action = confirming;
    setIsBusy(true);
    setErrorMessage("");
    try {
      if (action === "leave") await onLeave();
      else if (action === "transfer" && target) {
        // 넘기면 내 역할이 바뀌어 공유 화면을 새로 그리므로 이 패널의 상태는 더 바꾸지 않는다.
        await onTransfer(target);
        playSound("success");
        return;
      } else if (target) {
        await onRemove(target);
        setRemovedNickname(target.nickname);
        focusTrigger(action);
      }
      playSound("delete");
      setConfirming(null);
    } catch (error) {
      playSound("error");
      setErrorMessage(getShareErrorMessage(error, failureMessage[action]));
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") cancelConfirm();
  };

  return (
    <Zone aria-labelledby={titleId}>
      <PanelTitle id={titleId}>위험 구역</PanelTitle>
      <Rows>
        {actions.map((action) => {
          const copy = actionCopy[action];
          return (
            <li key={action}>
              <Row>
                <Label>
                  <strong>{copy.title}</strong>
                  <span>{copy.description}</span>
                </Label>
                <DangerButton
                  ref={(node) => {
                    if (node) triggerRefs.current.set(action, node);
                    else triggerRefs.current.delete(action);
                  }}
                  type="button"
                  onClick={() => openConfirm(action)}
                  // 확인을 띄운 동안에는 다른 버튼을 눌러 확인 대상이 바뀌지 않게 막는다.
                  disabled={confirming !== null}
                >
                  {copy.button}
                </DangerButton>
              </Row>

              {confirming === action && (
                <Confirm role="group" aria-label={`${copy.title} 확인`} onKeyDown={handleConfirmKeyDown}>
                  {needsTarget && others.length > 1 && (
                    <Picker role="radiogroup" aria-label={action === "transfer" ? "주인을 넘길 멤버" : "내보낼 멤버"}>
                      {others.map((member) => (
                        <PickerOption key={member.userId} $checked={member.userId === targetId}>
                          <input
                            type="radio"
                            name={pickerName}
                            value={member.userId}
                            checked={member.userId === targetId}
                            onChange={() => setTargetId(member.userId)}
                            disabled={isBusy}
                          />
                          <SmallAvatar aria-hidden="true" $tone={getAvatarTone(member.nickname)}>
                            {member.nickname.slice(0, 1)}
                          </SmallAvatar>
                          <span>{member.nickname}</span>
                        </PickerOption>
                      ))}
                    </Picker>
                  )}
                  <p>{getConfirmText(action, needsTarget ? target : null)}</p>
                  <ConfirmButtons>
                    {/* 실수로 진행하지 않도록 취소에 먼저 포커스를 둔다. */}
                    <ConfirmOutline type="button" onClick={cancelConfirm} aria-disabled={isBusy || undefined} autoFocus>
                      닫기
                    </ConfirmOutline>
                    <ConfirmPrimary
                      type="button"
                      onClick={handleConfirm}
                      aria-disabled={isBusy || (needsTarget && !target) || undefined}
                    >
                      {isBusy ? "처리하는 중..." : copy.button}
                    </ConfirmPrimary>
                  </ConfirmButtons>
                  {errorMessage && (
                    <Feedback $error role="alert">
                      {errorMessage}
                    </Feedback>
                  )}
                </Confirm>
              )}

              {action === "remove" && removedNickname && confirming === null && (
                <Feedback role="status">{removedNickname} 님을 내보냈어요.</Feedback>
              )}
            </li>
          );
        })}
      </Rows>
    </Zone>
  );
}

export default DangerZone;

const Zone = styled.section`
  min-width: 0;
  border: 1px solid var(--danger);
  border-radius: 16px;
  background: var(--surface);
`;

const Rows = styled.ul`
  list-style: none;
  border-top: 1px solid var(--border);
  padding: 0 20px;
  display: grid;

  > li {
    padding: 16px 0;
    display: grid;
    gap: 12px;
  }

  > li + li {
    border-top: 1px solid var(--border-soft);
  }
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`;

const Label = styled.p`
  min-width: 0;
  display: grid;
  gap: 2px;

  strong {
    font-size: 15px;
    line-height: 22px;
    font-weight: 600;
  }

  span {
    color: var(--text-muted);
    font-size: 14px;
    line-height: 20px;
  }
`;

// 빨간 테두리 알약. 글자는 흰 바탕에서도 읽히도록 빨강에 본문색을 조금 섞는다.
const DangerButton = styled(OutlineButton)`
  flex: none;
  min-height: 36px;
  padding: 0 16px;
  border-color: var(--danger);
  color: color-mix(in srgb, var(--danger) 75%, var(--text));
  font-size: 14px;

  &:hover:not(:disabled):not([aria-disabled="true"]) {
    background: color-mix(in srgb, var(--danger) 8%, var(--surface));
  }
`;

const Confirm = styled.div`
  border-radius: 12px;
  background: var(--surface-soft);
  padding: 16px;
  display: grid;
  gap: 12px;

  p {
    font-size: 14px;
    line-height: 21px;
  }
`;

const Picker = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const PickerOption = styled.label<{ $checked: boolean }>`
  position: relative;
  min-width: 0;
  max-width: 100%;
  min-height: 40px;
  border-radius: 9999px;
  background: var(--surface);
  box-shadow: inset 0 0 0 ${(props) => (props.$checked ? "2px var(--text)" : "1px var(--border)")};
  padding: 0 14px 0 6px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  span:last-of-type {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* 동그란 라디오 대신 테두리로 고른 것을 보여 주고, 키보드 포커스는 칩 바깥 선으로 알린다. */
  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  &:has(input:focus-visible) {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const SmallAvatar = styled(Avatar)`
  width: 28px;
  height: 28px;
  font-size: 13px;
`;

const ConfirmButtons = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;

const ConfirmOutline = styled(OutlineButton)`
  min-height: 36px;
  padding: 0 16px;
  font-size: 14px;
`;

const ConfirmPrimary = styled(PrimaryButton)`
  min-height: 36px;
  padding: 0 16px;
  font-size: 14px;
`;
