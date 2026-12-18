/*
 * 냉장고 몸체·문 윗변의 둥근 윤곽을 따라 눈과 가랜드를 그리기 위한 계산이다.
 * 장식 뿌리 요소를 부모 윗변에 left 0, right 0으로 붙이면, 그 폭과 부모의 실제 위 모서리 둥글기(getComputedStyle)를 읽어
 * 화면 폭·모바일 둥글기가 바뀌어도 윤곽에 딱 맞게 다시 그린다.
 */
import { useEffect, useRef, useState } from "react";

export type OutlinePoint = {
  x: number;
  y: number;
  // 바깥쪽을 향한 단위 법선. 윗변에서는 (0, -1)이다.
  nx: number;
  ny: number;
};

export type TopOutline = {
  // 왼쪽 옆면이 시작되는 점(왼쪽 위 모서리 곡선의 아래 끝)에서 오른쪽 옆면까지의 길이
  length: number;
  // 왼쪽 모서리 곡선이 끝나는 길이와 오른쪽 모서리 곡선이 시작되는 길이
  flatStart: number;
  flatEnd: number;
  at: (s: number) => OutlinePoint;
};

// 위 모서리 둘이 원호(가로·세로 둥글기가 같다)인 상자의 윗변 윤곽. y는 아래로 늘고 윗변이 0이다.
export function topOutline(width: number, leftRadius: number, rightRadius: number): TopOutline {
  const leftArc = (Math.PI / 2) * leftRadius;
  const flat = Math.max(0, width - leftRadius - rightRadius);
  const rightArc = (Math.PI / 2) * rightRadius;

  const at = (s: number): OutlinePoint => {
    if (s < leftArc && leftRadius > 0) {
      const angle = Math.PI + s / leftRadius;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      return { x: leftRadius + leftRadius * nx, y: leftRadius + leftRadius * ny, nx, ny };
    }
    if (s <= leftArc + flat || rightRadius <= 0) {
      return { x: leftRadius + Math.min(s - leftArc, flat), y: 0, nx: 0, ny: -1 };
    }
    const angle = Math.PI * 1.5 + Math.min(s - leftArc - flat, rightArc) / rightRadius;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    return { x: width - rightRadius + rightRadius * nx, y: rightRadius + rightRadius * ny, nx, ny };
  };

  return { length: leftArc + flat + rightArc, flatStart: leftArc, flatEnd: leftArc + flat, at };
}

// 같은 그림이 그릴 때마다 바뀌지 않도록 정해진 씨앗에서 0~1 사이 값을 차례로 뽑는다.
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

type ParentShape = { width: number; leftRadius: number; rightRadius: number; compact: boolean };

// 뿌리 요소의 폭과 부모의 위 모서리 둥글기를 재고, 크기가 바뀔 때마다 다시 잰다.
export function useParentShape<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shape, setShape] = useState<ParentShape>({ width: 0, leftRadius: 0, rightRadius: 0, compact: false });

  useEffect(() => {
    const root = ref.current;
    const parent = root?.parentElement;
    if (!root || !parent) return;
    const update = () => {
      const style = getComputedStyle(parent);
      const next = {
        width: Math.round(root.clientWidth),
        leftRadius: parseFloat(style.borderTopLeftRadius) || 0,
        rightRadius: parseFloat(style.borderTopRightRadius) || 0,
        compact: window.matchMedia("(max-width: 760px)").matches,
      };
      // 처음 관찰할 때처럼 같은 윤곽으로 다시 불리면 이전 값을 그대로 돌려줘 장식을 다시 그리지 않는다.
      setShape((prev) =>
        prev.width === next.width &&
        prev.leftRadius === next.leftRadius &&
        prev.rightRadius === next.rightRadius &&
        prev.compact === next.compact
          ? prev
          : next,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return { ref, shape };
}
