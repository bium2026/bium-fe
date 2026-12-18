/*
 * 냉장고 공유 화면의 패널과 버튼이 함께 쓰는 스타일이다.
 */
import styled from "@emotion/styled";
import Chip from "../Common/Chip";
import { christmasSnowCap } from "../Christmas/christmasSnowCap";

export const Panel = styled.section`
  ${christmasSnowCap()}
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  padding: 24px;
  display: grid;
  /* 입력칸처럼 기본 폭이 있는 요소가 좁은 화면에서 패널 밖으로 밀어내지 않게 한다. */
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;

  @media (max-width: 760px) {
    padding: 20px;
  }
`;

export const PanelHeader = styled.div`
  display: grid;
  gap: 4px;

  h2 {
    font-size: 18px;
    line-height: 26px;
    font-weight: 700;
  }

  p {
    color: var(--text-muted);
    font-size: 14px;
    line-height: 1.5;
  }
`;

// 오른쪽 칸의 멤버·초대·참여 패널. 제목 아래를 구분선으로 나눈다.
export const SidePanel = styled.section`
  ${christmasSnowCap()}
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
`;

export const PanelTitle = styled.h2`
  padding: 20px 20px 16px;
  font-size: 18px;
  line-height: 26px;
  font-weight: 700;
`;

export const PanelBody = styled.div`
  border-top: 1px solid var(--border);
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
`;

const buttonBase = `
  min-height: 44px;
  border-radius: 9999px;
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  /* 요청 중에는 aria-disabled로 막아 눌렀던 버튼에서 포커스가 빠지지 않게 한다. */
  &:disabled,
  &[aria-disabled="true"] {
    cursor: not-allowed;
    border-color: transparent;
    background: var(--disabled-bg);
    color: var(--disabled-text);
  }
`;

export const PrimaryButton = styled.button`
  ${buttonBase}
  border: 0;
  background: var(--primary);
  color: var(--on-primary);
`;

export const OutlineButton = styled.button`
  ${buttonBase}
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);

  &:hover:not(:disabled):not([aria-disabled="true"]) {
    background: var(--surface-soft);
  }
`;

// 목록 줄 오른쪽에 붙는 작은 보조 버튼(내보내기, 되돌리기 등)
export const SmallButton = styled(OutlineButton)`
  min-height: 32px;
  padding: 0 12px;
  font-size: 13px;
`;

export const Feedback = styled.p<{ $error?: boolean }>`
  border-radius: 12px;
  background: ${(props) =>
    props.$error
      ? "color-mix(in srgb, var(--danger) 12%, transparent)"
      : "color-mix(in srgb, var(--success) 12%, transparent)"};
  color: var(--text);
  padding: 12px 14px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
`;

// 주인·멤버 모두 테두리 칩으로 두고, 주인만 본문 색 글자로 조금 더 진하게 보인다.
export const RoleTag = styled(Chip)<{ $owner: boolean }>`
  flex: none;
  color: ${(props) => (props.$owner ? "var(--text)" : "var(--text-muted)")};
`;
const avatarTones = [
  "var(--block-lilac)",
  "var(--block-mint)",
  "var(--block-cream)",
  "var(--block-coral)",
  "var(--block-pink)",
  "var(--block-lime)",
];

// 활동 기록과 멤버 목록에서 같은 사람이 같은 색으로 보이도록 닉네임으로 색을 고른다.
export function getAvatarTone(nickname: string) {
  let hash = 0;
  for (const char of nickname) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % avatarTones.length;
  return avatarTones[hash];
}

export const Avatar = styled.span<{ $tone: string }>`
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  background: ${(props) => props.$tone};
  color: var(--text);
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
`;

export const ScreenReaderText = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
