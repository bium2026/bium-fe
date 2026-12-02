/*
 * 피드 옆의 내 냉장고 카드다. 지금 보고 있는 냉장고를 피드에 공개하거나 숨기고,
 * 공개 여부와 상관없이 그 냉장고가 피드에서 받은 좋아요·코멘트 수와 재료 수를 늘 보여 준다.
 * 공개하면 다른 사용자가 재료와 주인 닉네임을 볼 수 있어서, 냉장고 주인만 공개 여부를 바꿀 수 있다.
 */
import { useEffect, useId, useState } from "react";
import styled from "@emotion/styled";
import { ChevronRight, Heart, MessageCircle } from "lucide-react";
import { Link } from "react-router";
import { ApiError } from "../../api/client";
import { getFeedFridge, type FeedFridge } from "../../api/feed";
import { changeFridgeVisibility, type Fridge } from "../../api/fridge";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";
import { getFeedErrorMessage } from "./feedFormat";
import { OutlineButton, Skeleton } from "./feedStyles";
import { playSound } from "../../sound/soundEffects";

type MyFridgeCardProps = {
  // 공개 여부를 바꾸면 저장한 냉장고 목록이 달라질 수 있어 피드 목록을 다시 불러온다.
  onChange: () => void;
};

type Message = { text: string; error: boolean };

function MyFridgeCard({ onChange }: MyFridgeCardProps) {
  const titleId = useId();
  const descriptionId = useId();
  const list = useFridgeStore((state) => state.list);
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const updateFridge = useFridgeStore((state) => state.updateFridge);
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  // 냉장고 목록은 헤더가 불러온다. 목록을 받기 전·받지 못했을 때·속한 냉장고가 없을 때도 이유를 알려 준다.
  if (list.status !== "success") {
    if (list.status !== "error") return <Skeleton aria-hidden="true" $height={200} />;
    return (
      <Card aria-labelledby={titleId}>
        <Title id={titleId}>내 냉장고</Title>
        <Note role="alert">
          <strong>냉장고 목록을 불러오지 못했어요.</strong>
          잠시 후 다시 시도해 주세요. 목록을 불러오면 공개 여부를 바꿀 수 있어요.
        </Note>
        <SmallButton type="button" onClick={() => loadFridges()}>
          다시 시도
        </SmallButton>
      </Card>
    );
  }

  const fridge = pickFridge(list.fridges, selectedFridgeId);
  if (!fridge) {
    return (
      <Card aria-labelledby={titleId}>
        <Title id={titleId}>내 냉장고</Title>
        <Note>
          <strong>아직 속한 냉장고가 없어요.</strong>
          헤더 오른쪽 냉장고 버튼에서 받은 초대 코드로 참여할 수 있어요.
        </Note>
      </Card>
    );
  }

  const isOwner = fridge.role === "OWNER";
  const isDisabled = !isOwner || isSaving;

  const handleToggle = async () => {
    if (isDisabled) return;
    setIsSaving(true);
    setMessage(null);
    try {
      const updated = await changeFridgeVisibility(fridge.id, !fridge.isPublic);
      updateFridge(updated);
      playSound(updated.isPublic ? "toggleOn" : "toggleOff");
      setMessage({
        text: updated.isPublic ? "피드에 공개했어요. 이제 다른 사람이 구경할 수 있어요." : "피드에서 숨겼어요. 이제 멤버만 볼 수 있어요.",
        error: false,
      });
      onChange();
    } catch (error) {
      playSound("error");
      setMessage({
        text: getFeedErrorMessage(error, "공개 여부를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요."),
        error: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 주인이 아니면 스위치가 왜 안 눌리는지만 한 줄로 알린다.
  const description = isOwner ? null : "냉장고 주인만 공개 여부를 바꿀 수 있어요.";

  return (
    <Card aria-labelledby={titleId}>
      <Title id={titleId}>내 냉장고</Title>
      {/* 공개 여부가 바뀌면 미리보기를 다시 불러와 바뀐 모습을 보여 준다. */}
      <MyFridgePreview key={`${fridge.id}-${fridge.isPublic}`} fridge={fridge} onFridgeRetry={loadFridges} />

      <Controls>
        <Switch
          type="button"
          role="switch"
          aria-checked={fridge.isPublic}
          aria-disabled={isDisabled}
          aria-describedby={description ? descriptionId : undefined}
          onClick={handleToggle}
          $on={fridge.isPublic}
        >
          {isSaving ? "바꾸는 중" : "피드에 공개"}
          <span aria-hidden="true" className="track" />
        </Switch>
        {description && <p id={descriptionId}>{description}</p>}
      </Controls>
      {message && (
        <Feedback role={message.error ? "alert" : "status"} $error={message.error}>
          {message.text}
        </Feedback>
      )}
      <PreviewLink to={`/feed/${fridge.id}`} aria-label={`${fridge.name} 구경하기`}>
        {fridge.isPublic ? "보이는 모습" : "미리보기"}
        <ChevronRight size={18} aria-hidden="true" />
      </PreviewLink>
    </Card>
  );
}

export default MyFridgeCard;

type PreviewState =
  | { status: "loading" }
  // isFridgeGone: 그사이 그 냉장고에서 나갔거나 내보내져 같은 냉장고로는 계속 실패하는 경우
  | { status: "error"; message: string; isFridgeGone: boolean }
  | { status: "success"; fridge: FeedFridge };

function MyFridgePreview({ fridge, onFridgeRetry }: { fridge: Fridge; onFridgeRetry: () => Promise<void> }) {
  const [preview, setPreview] = useState<PreviewState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    getFeedFridge(fridge.id).then(
      (detail) => {
        if (!ignore) setPreview({ status: "success", fridge: detail.fridge });
      },
      (error: unknown) => {
        if (!ignore) {
          setPreview({
            status: "error",
            message: getFeedErrorMessage(error, "미리보기를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."),
            isFridgeGone: error instanceof ApiError && error.code === "FRIDGE_NOT_FOUND",
          });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [fridge.id, attempt]);

  const nameRow = (
    <NameRow>
      <NameText>
        <strong>{fridge.name}</strong>
        {preview.status === "success" && <span>재료 {preview.fridge.itemCount}개</span>}
      </NameText>
      <StatusPill $public={fridge.isPublic}>
        <span aria-hidden="true" />
        {fridge.isPublic ? "공개 중" : "나만 보기"}
      </StatusPill>
    </NameRow>
  );

  if (preview.status === "loading") {
    return (
      <>
        {nameRow}
        <Skeleton aria-hidden="true" $height={24} />
      </>
    );
  }

  if (preview.status === "error") {
    return (
      <>
        {nameRow}
        <PreviewError role="alert">
          <p>{preview.message}</p>
          <SmallButton
            type="button"
            onClick={async () => {
              setPreview({ status: "loading" });
              // 냉장고에서 나가졌으면 같은 냉장고를 또 불러도 같은 오류라, 냉장고 목록부터 새로 받는다.
              // 고른 냉장고가 목록에서 빠지면 카드가 다른 냉장고로 이 미리보기를 새로 그린다.
              if (preview.isFridgeGone) await onFridgeRetry();
              setAttempt((prev) => prev + 1);
            }}
          >
            다시 시도
          </SmallButton>
        </PreviewError>
      </>
    );
  }

  // 피드 카드의 좋아요·코멘트 표시와 같은 아이콘과 크기로, 받은 반응을 한 줄에 보여 준다.
  const summary = preview.fridge;
  return (
    <>
      {nameRow}
      <Reactions aria-label="받은 반응">
        <li>
          <Heart size={18} aria-hidden="true" />
          좋아요 <strong>{summary.likeCount}</strong>
        </li>
        <li>
          <MessageCircle size={18} aria-hidden="true" />
          코멘트 <strong>{summary.commentCount}</strong>
        </li>
      </Reactions>
    </>
  );
}

const Card = styled.section`
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;

  @media (max-width: 760px) {
    padding: 16px;
  }
`;

const Title = styled.h2`
  border-bottom: 1px solid var(--border);
  padding-bottom: 14px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.3px;
`;

const NameRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

`;

// 냉장고 이름 옆에 재료 수를 부가 정보로 작게 붙인다.
const NameText = styled.p`
  min-width: 0;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: 8px;

  strong {
    min-width: 0;
    font-size: 16px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  span {
    font-size: 13px;
    color: var(--text-subtle);
    white-space: nowrap;
  }
`;

const Note = styled.p`
  display: grid;
  gap: 4px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);

  strong {
    font-size: 15px;
    font-weight: 600;
    color: var(--text);
  }
`;

// 공개 중이면 점을 성공 색으로, 나만 보기면 회색으로 칠한다.
const StatusPill = styled.span<{ $public: boolean }>`
  flex: none;
  min-height: 26px;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;

  span {
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: ${(props) => (props.$public ? "var(--success)" : "var(--text-subtle)")};
  }
`;

// 아이콘은 보조 글자 색, 숫자만 본문 색으로 둔다.
const Reactions = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;

  li {
    min-height: 24px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
    font-size: 14px;
    font-weight: 600;
  }

  strong {
    color: var(--text);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
`;

const SmallButton = styled(OutlineButton)`
  width: fit-content;
  min-height: 36px;
  padding: 0 16px;
  font-size: 14px;
`;

const Controls = styled.div`
  border-top: 1px solid var(--border);
  padding-top: 12px;
  display: grid;
  gap: 2px;

  p {
    font-size: 13px;
    line-height: 1.5;
    color: var(--text-muted);
  }
`;

// 줄 전체가 눌리는 스위치다. 글자는 왼쪽, 손잡이가 움직이는 막대는 오른쪽에 둔다.
const Switch = styled.button<{ $on: boolean }>`
  width: 100%;
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--text);
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;

  .track {
    width: 44px;
    height: 26px;
    flex: none;
    border-radius: 9999px;
    background: ${(props) => (props.$on ? "var(--success)" : "var(--text-subtle)")};
    position: relative;
    transition: background 0.24s ease;
  }

  .track::after {
    content: "";
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--surface);
    position: absolute;
    top: 2px;
    left: ${(props) => (props.$on ? "20px" : "2px")};
    transition: left 0.24s ease;
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.5;
  }

  @media (prefers-reduced-motion: reduce) {
    .track,
    .track::after {
      transition: none;
    }
  }
`;

const Feedback = styled.p<{ $error: boolean }>`
  border-radius: 12px;
  background: color-mix(in srgb, ${(props) => (props.$error ? "var(--danger)" : "var(--success)")} 12%, transparent);
  color: var(--text);
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.5;
`;

const PreviewLink = styled(Link)`
  border-top: 1px solid var(--border);
  padding-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;

  svg {
    color: var(--text-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const PreviewError = styled.div`
  display: grid;
  justify-items: start;
  gap: 8px;
  font-size: 14px;
  color: var(--text-muted);
`;
