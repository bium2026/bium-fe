/*
 * 헤더에서 지금 보고 있는 냉장고를 보여 주고, 내가 속한 다른 냉장고로 바꾸는 버튼이다.
 * 내가 주인인 냉장고와 초대 코드로 참여한 냉장고가 함께 나오고, 목록 아래에서 초대 코드로 새 냉장고에 참여할 수 있다.
 */
import { useEffect, useId, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Check, ChevronDown, Refrigerator, UserPlus } from "lucide-react";
import { useMatch, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import type { Fridge } from "../../api/fridge";
import { joinFridge } from "../../api/fridgeShare";
import Chip from "../Common/Chip";
import JoinFridgeModal from "../Share/JoinFridgeModal";
import { useAuthStore } from "../../store/authStore";
import { pickFridge, useFridgeStore } from "../../store/fridgeStore";

function FridgeSwitcher() {
  const menuId = useId();
  const navigate = useNavigate();
  const isRecipeDetail = useMatch("/recipes/:recipeId") !== null;
  const list = useFridgeStore((state) => state.list);
  const selectedFridgeId = useFridgeStore((state) => state.selectedFridgeId);
  const selectFridge = useFridgeStore((state) => state.selectFridge);
  const loadFridges = useFridgeStore((state) => state.loadFridges);
  const addFridge = useFridgeStore((state) => state.addFridge);
  const [isOpen, setIsOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    loadFridges();
  }, [loadFridges]);

  // 목록 밖을 누르면 닫는다.
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  // 냉장고 목록을 불러오지 못하면 각 화면이 오류를 보여 주므로 헤더에서는 버튼을 숨긴다.
  if (list.status !== "success") return null;
  // 속한 냉장고가 하나도 없어도 초대 코드로 참여할 수 있게 버튼은 그대로 보여 준다.
  const current = pickFridge(list.fridges, selectedFridgeId);

  const close = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleSelect = (fridge: Fridge) => {
    // 레시피 응답에는 냉장고 id가 없고 서버는 요리 차감·부족 재료 담기를 레시피가 속한 냉장고 기준으로 한다.
    // 상세를 그대로 두면 헤더는 바꾼 냉장고인데 이전 냉장고의 레시피가 남으므로, 바꾼 냉장고의 목록으로 보낸다.
    // 뒤로 가기로 이전 냉장고의 상세에 다시 들어가지 않게 replace로 옮긴다.
    if (isRecipeDetail && fridge.id !== current?.id) navigate("/recipes", { replace: true });
    selectFridge(fridge.id);
    close();
  };

  const openJoin = () => {
    setIsOpen(false);
    setIsJoinOpen(true);
  };

  // 응답으로 받은 냉장고를 목록에 바로 넣어, 목록을 다시 받지 않고도 '보러 가기'로 그 냉장고를 고를 수 있게 한다.
  // 실패하면 모달이 오류를 보여 주도록 그대로 던진다.
  const handleJoin = async (code: string) => {
    const requestSession = useAuthStore.getState().sessionId;
    try {
      const fridge = await joinFridge(code);
      // 기다리는 사이 로그아웃했거나 다른 계정으로 바뀌었으면, 이전 계정이 참여한 냉장고를 지금 계정의 목록에 넣지 않는다.
      if (useAuthStore.getState().sessionId !== requestSession) throw new Error("로그인한 계정이 바뀌었어요.");
      addFridge(fridge);
      return fridge;
    } catch (error) {
      // 다른 기기에서 이미 참여한 냉장고면 헤더 목록에 없을 수 있어 서버 목록을 다시 받는다.
      if (error instanceof ApiError && error.code === "ALREADY_FRIDGE_MEMBER") loadFridges();
      throw error;
    }
  };

  const handleOpenFridge = (fridge: Fridge) => {
    setIsJoinOpen(false);
    selectFridge(fridge.id);
    navigate("/fridge");
  };

  return (
    <Root
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) close();
      }}
    >
      <Trigger
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={current ? `지금 보는 냉장고 ${current.name}, 다른 냉장고로 바꾸기` : "속한 냉장고 없음, 초대 코드로 참여하기"}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <Refrigerator size={16} aria-hidden="true" />
        <TriggerName>{current?.name ?? "냉장고 없음"}</TriggerName>
        <ChevronDown size={16} aria-hidden="true" />
      </Trigger>

      {isOpen && (
        <Popover id={menuId}>
          <PopoverTitle>내 냉장고</PopoverTitle>
          <Options>
            {list.fridges.map((fridge) => {
              const isCurrent = fridge.id === current?.id;
              return (
                <li key={fridge.id}>
                  <Option type="button" aria-current={isCurrent || undefined} onClick={() => handleSelect(fridge)}>
                    <OptionName>{fridge.name}</OptionName>
                    <RoleBadge size="sm" $owner={fridge.role === "OWNER"}>{fridge.role === "OWNER" ? "주인" : "멤버"}</RoleBadge>
                    <CheckMark aria-hidden="true">{isCurrent && <Check size={16} />}</CheckMark>
                  </Option>
                </li>
              );
            })}
          </Options>
          {list.fridges.length === 0 && <Hint>아직 속한 냉장고가 없어요. 받은 초대 코드로 참여해 보세요.</Hint>}
          {list.fridges.length === 1 && <Hint>초대 코드로 다른 냉장고에 참여하면 여기서 바꿔 볼 수 있어요.</Hint>}
          <JoinButton type="button" onClick={openJoin}>
            <UserPlus size={16} aria-hidden="true" />
            초대 코드로 참여
          </JoinButton>
        </Popover>
      )}

      <JoinFridgeModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        // 모달을 연 목록 버튼은 이미 사라져서, 닫히면 헤더의 냉장고 버튼으로 포커스를 돌려놓는다.
        returnFocusRef={triggerRef}
        onJoin={handleJoin}
        onOpenFridge={handleOpenFridge}
      />
    </Root>
  );
}

export default FridgeSwitcher;

const Root = styled.div`
  position: relative;
  justify-self: end;
  min-width: 0;
  max-width: 100%;
`;

const Trigger = styled.button`
  max-width: 100%;
  min-height: 36px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  padding: 0 10px 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 480;
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  /* 320px 폰에서도 헤더 첫 줄 버튼 다섯 개 옆에 이름이 몇 글자 보이게, 여백을 줄이고 펼침 화살표(마지막 아이콘)를 숨긴다. */
  @media (max-width: 400px) {
    padding: 0 8px 0 10px;
    gap: 4px;

    & > svg:last-child {
      display: none;
    }
  }
`;

const TriggerName = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Popover = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 40;
  width: min(260px, calc(100vw - 24px));
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
  padding: 8px;
  display: grid;
  gap: 4px;
`;

const PopoverTitle = styled.p`
  padding: 6px 8px 2px;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 540;
`;

const Options = styled.ul`
  list-style: none;
  display: grid;
  gap: 2px;
`;

const Option = styled.button`
  width: 100%;
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text);
  padding: 0 8px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 20px;
  align-items: center;
  gap: 8px;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover,
  &[aria-current="true"] {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: -2px;
  }
`;

const OptionName = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 480;
`;

// 주인·멤버 모두 테두리 칩으로 두고, 주인만 본문 색 글자로 조금 더 진하게 보인다.
const RoleBadge = styled(Chip)<{ $owner: boolean }>`
  flex: none;
  color: ${(props) => (props.$owner ? "var(--text)" : "var(--text-muted)")};
`;
const CheckMark = styled.span`
  display: grid;
  place-items: center;
`;

const JoinButton = styled.button`
  min-height: 42px;
  border: 0;
  border-top: 1px solid var(--border-soft);
  border-radius: 0 0 10px 10px;
  background: transparent;
  color: var(--text);
  padding: 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 540;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: -2px;
  }
`;

const Hint = styled.p`
  border-top: 1px solid var(--border-soft);
  padding: 8px 8px 4px;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.5;
  word-break: keep-all;
`;
