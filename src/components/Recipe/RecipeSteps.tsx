/*
 * 레시피 상세의 조리 순서 목록이다.
 * 단계를 누르면 '지금 단계'로 강조하고, 오른쪽 체크박스로 마친 단계를 표시한다.
 * 요리하는 동안만 쓰는 표시라 서버나 저장소에 남기지 않고, 새로고침하거나 다른 레시피로 가면 처음부터다.
 */
import { useState } from "react";
import styled from "@emotion/styled";
import { Check } from "lucide-react";

type RecipeStepsProps = {
  steps: string[];
};

function RecipeSteps({ steps }: RecipeStepsProps) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [doneIndexes, setDoneIndexes] = useState<Set<number>>(() => new Set());

  const handleDoneChange = (index: number, checked: boolean) => {
    const next = new Set(doneIndexes);
    if (checked) next.add(index);
    else next.delete(index);
    setDoneIndexes(next);
    // 지금 단계를 마치면 그 뒤의 아직 안 한 단계로 넘어간다. 남은 단계가 없으면 강조를 끈다.
    if (checked && index === currentIndex) {
      const nextIndex = steps.findIndex((_, stepIndex) => stepIndex > index && !next.has(stepIndex));
      setCurrentIndex(nextIndex === -1 ? null : nextIndex);
    }
  };

  return (
    <StepList>
      {/* AI가 같은 문장을 두 번 줄 수 있어 순서를 key에 넣는다. */}
      {steps.map((step, index) => {
        const isCurrent = index === currentIndex;
        const isDone = doneIndexes.has(index);
        return (
          <StepItem key={`${index}-${step}`} $current={isCurrent}>
            <StepButton
              type="button"
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => setCurrentIndex(isCurrent ? null : index)}
            >
              <StepNumber $current={isCurrent} $done={isDone} aria-hidden="true">
                {isDone ? <Check size={18} strokeWidth={2.5} /> : index + 1}
              </StepNumber>
              <StepText>
                <VisuallyHidden>{`${index + 1}단계${isDone ? ", 완료" : ""}: `}</VisuallyHidden>
                {step}
              </StepText>
            </StepButton>
            <DoneCheck>
              <input
                type="checkbox"
                aria-label={`${index + 1}단계 완료`}
                checked={isDone}
                onChange={(event) => handleDoneChange(index, event.target.checked)}
              />
            </DoneCheck>
          </StepItem>
        );
      })}
    </StepList>
  );
}

export default RecipeSteps;

// 강조된 단계의 바탕이 패널 안쪽 여백까지 퍼지도록 좌우를 당겨, 글자는 패널 제목과 줄을 맞춘다.
const StepList = styled.ol`
  list-style: none;
  margin: 0 -12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const StepItem = styled.li<{ $current: boolean }>`
  border: 1px solid ${(props) => (props.$current ? "var(--border)" : "transparent")};
  border-radius: 12px;
  background: ${(props) => (props.$current ? "var(--surface-soft)" : "transparent")};
  display: flex;
  align-items: flex-start;
  gap: 4px;
  transition: background 0.15s ease, border-color 0.15s ease;
`;

const StepButton = styled.button`
  flex: 1;
  min-width: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  padding: 12px 0 12px 12px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
`;

const StepNumber = styled.span<{ $current: boolean; $done: boolean }>`
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background: ${(props) =>
    props.$current ? "var(--primary)" : props.$done ? "var(--block-mint)" : "var(--block-lime)"};
  color: ${(props) => (props.$current ? "var(--on-primary)" : "var(--text)")};
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
`;

const StepText = styled.span`
  padding-top: 4px;
  min-width: 0;
  font-size: 16px;
  line-height: 1.6;
  overflow-wrap: anywhere;
`;

const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

// 체크박스는 20px이지만 손가락으로 누르기 쉽게 40px 칸 전체를 누를 수 있게 한다.
const DoneCheck = styled.label`
  flex: none;
  width: 40px;
  height: 40px;
  margin: 8px 8px 0 0;
  border-radius: 9999px;
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--surface-soft);
  }

  &:has(input:focus-visible) {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--primary);
    cursor: inherit;
  }

  input:focus-visible {
    outline: none;
  }
`;
