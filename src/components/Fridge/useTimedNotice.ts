import { useEffect, useRef, useState } from "react";

// 잠깐 보여 주고 visibleMs가 지나면 지우는 안내 문구다.
// 새 안내는 이전 안내를 바꾸고, 같은 문구가 다시 와도 사라지는 시간을 처음부터 다시 센다. 빈 문구를 주면 바로 지운다.
function useTimedNotice(visibleMs: number) {
  const [notice, setNotice] = useState("");
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const showNotice = (message: string) => {
    window.clearTimeout(timerRef.current);
    setNotice(message);
    if (message) {
      timerRef.current = window.setTimeout(() => setNotice(""), visibleMs);
    }
  };

  return [notice, showNotice] as const;
}

export default useTimedNotice;
