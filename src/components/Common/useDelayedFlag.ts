import { useEffect, useState } from "react";

// flag가 delayMs 동안 계속 true일 때만 true가 된다. 빨리 끝나는 로딩에서 스켈레톤이 깜빡이지 않게 쓴다.
function useDelayedFlag(flag: boolean, delayMs: number) {
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    if (!flag) return;
    const timer = window.setTimeout(() => setPassed(true), delayMs);
    return () => {
      window.clearTimeout(timer);
      setPassed(false);
    };
  }, [flag, delayMs]);

  // flag가 false로 바뀐 렌더에서 바로 false가 되도록, 지난 값만 믿지 않고 flag와 함께 본다.
  return flag && passed;
}

export default useDelayedFlag;

// 첫 로딩이 이보다 빨리 끝나면 스켈레톤 없이 바로 내용을 그린다.
export const SKELETON_DELAY_MS = 1000;
