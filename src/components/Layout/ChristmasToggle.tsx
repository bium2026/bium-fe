/*
 * 헤더에서 크리스마스 테마를 켜고 끄는 버튼이다. 라이트·다크와 따로 겹쳐 걸린다.
 * 켠 값은 christmasStore가 <html data-christmas>로 걸어, GlobalStyle의 크리스마스 토큰과 장식이 나타난다.
 */
import styled from "@emotion/styled";
import { TreePine } from "lucide-react";
import { useChristmasStore } from "../../store/christmasStore";

function ChristmasToggle() {
  const enabled = useChristmasStore((state) => state.enabled);
  const setEnabled = useChristmasStore((state) => state.setEnabled);

  // 켜짐·꺼짐은 aria-pressed로 알리므로 이름은 바꾸지 않는다(이름까지 바뀌면 화면 읽기에서 다른 버튼처럼 들린다).
  return (
    <Button
      type="button"
      aria-label="크리스마스 테마"
      aria-pressed={enabled}
      title="크리스마스 테마"
      onClick={() => setEnabled(!enabled)}
    >
      <TreePine size={16} aria-hidden="true" />
    </Button>
  );
}

export default ChristmasToggle;

// 옆의 테마·효과음 버튼과 같은 크기·테두리로 맞추고, 켜져 있으면 테두리와 아이콘을 크리스마스 초록으로 칠한다.
const Button = styled.button`
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  display: grid;
  place-items: center;
  cursor: pointer;

  &[aria-pressed="true"] {
    border-color: var(--primary);
    color: var(--primary);
  }

  &:hover {
    background: var(--surface-soft);
  }

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;
