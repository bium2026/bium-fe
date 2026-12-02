/*
 * 줄 전체가 눌리는 스위치다. 글자는 왼쪽, 손잡이가 움직이는 막대는 오른쪽에 둔다.
 * 앱의 켜고 끄기 스위치는 모두 이것을 쓴다(피드의 '피드에 공개', 알림 설정, 레시피의 '곧 먹어야 할 재료 먼저').
 * 쓰는 쪽에서 role="switch"·aria-checked를 주고, 글자 뒤에 <span aria-hidden="true" className="track" />을 넣는다.
 */
import styled from "@emotion/styled";

export const Switch = styled.button<{ $on: boolean }>`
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

  /* 흐리게 하지 않고 누를 수 없는 회색으로 바꾼다. 비활성 fieldset 안에 있을 때(:disabled)도 같다. */
  &[aria-disabled="true"],
  &:disabled {
    cursor: not-allowed;
    color: var(--disabled-text);

    .track {
      background: var(--disabled-bg);
      box-shadow: inset 0 0 0 1px var(--border);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .track,
    .track::after {
      transition: none;
    }
  }
`;
