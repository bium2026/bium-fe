/*
 * 피드 카드와 내 냉장고 패널이 함께 쓰는 구역별 재료 줄이다.
 * 냉장실·냉동실·실온을 한 줄씩 두고, 작은 구역 색 점과 재료 수, 앞에서부터 재료 이름 몇 개를 보여 준다.
 * 다 못 보여 준 재료는 '+n'으로 센다.
 */
import styled from "@emotion/styled";
import type { FeedStorages } from "../../api/feed";
import { feedStorages, getZoneDotColor } from "./feedFormat";
import { ScreenReaderText } from "./feedStyles";

type FridgeShelvesProps = {
  storages: FeedStorages;
  // 냉장고 이름. 화면 읽기 프로그램에 어느 냉장고의 재료인지 알려 준다.
  label: string;
  // 내 냉장고 패널처럼 좁은 자리에서는 줄마다 이름을 덜 보여 준다.
  compact?: boolean;
};

function FridgeShelves({ storages, label, compact = false }: FridgeShelvesProps) {
  const maxNames = compact ? 3 : 4;

  return (
    <Rows aria-label={`${label} 구역별 재료`}>
      {feedStorages.map(({ key, meta }) => {
        const storage = storages[key];
        const shown = storage.items.slice(0, maxNames).map((item) => item.name);
        const hiddenCount = storage.count - shown.length;
        return (
          <Row key={key}>
            <Dot aria-hidden="true" $tone={meta.tone} />
            <ZoneLabel>{meta.title}</ZoneLabel>
            <Count>
              <span aria-hidden="true">{storage.count}</span>
              <ScreenReaderText>{storage.count}개</ScreenReaderText>
            </Count>
            <Names $empty={storage.count === 0}>{storage.count === 0 ? "비어 있어요" : shown.join(", ")}</Names>
            {hiddenCount > 0 && storage.count > 0 && (
              <More>
                <span aria-hidden="true">+{hiddenCount}</span>
                <ScreenReaderText>외 {hiddenCount}개</ScreenReaderText>
              </More>
            )}
          </Row>
        );
      })}
    </Rows>
  );
}

export default FridgeShelves;

const Rows = styled.ul`
  list-style: none;
  display: grid;
  gap: 10px;
`;

// 줄마다 점·구역 이름·수 칸 폭을 고정해 재료 이름이 같은 세로선에서 시작한다.
// 이름 칸은 남는 폭까지만 늘고 넘치면 말줄임으로 줄여, 넓은 카드에서도 '+n'이 이름 바로 뒤에 붙는다.
const Row = styled.li`
  min-width: 0;
  display: grid;
  grid-template-columns: 8px 44px 20px minmax(0, max-content) max-content;
  justify-content: start;
  align-items: center;
  column-gap: 8px;
  font-size: 14px;
  line-height: 1.4;
`;

const Dot = styled.span<{ $tone: string }>`
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: ${(props) => getZoneDotColor(props.$tone)};
`;

const ZoneLabel = styled.span`
  white-space: nowrap;
  color: var(--text-muted);
  font-weight: 600;
`;

const Count = styled.span`
  color: var(--text-subtle);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
`;

const Names = styled.span<{ $empty: boolean }>`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${(props) => (props.$empty ? "var(--text-subtle)" : "var(--text)")};
`;

const More = styled.span`
  min-height: 20px;
  border-radius: 9999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`;
