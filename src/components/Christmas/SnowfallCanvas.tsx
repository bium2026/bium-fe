/*
 * 크리스마스 테마에서 화면 전체에 내리는 눈이다. 화면에 고정한 canvas 한 장에 그린다(움직임과 그리기는 snowfall.ts).
 * 캔버스를 웹 워커(snowfallWorker)로 넘길 수 있는 브라우저에서는 워커가 그려, 메인 스레드는 매 프레임 눈을 그리고
 * 캔버스를 다시 올리는 일에서 벗어난다. 넘길 수 없으면 메인 스레드에서 같은 코드로 그린다.
 * 이 컴포넌트는 화면 크기·테마 색·모바일 여부·움직임 줄이기·탭 숨김을 지켜보고 바뀔 때만 그리는 쪽에 알린다.
 * 클릭을 막지 않고(pointer-events: none) 화면 읽기에서 빠진다(aria-hidden).
 * 라이트에서는 흰 눈송이에 옅은 푸른 테두리(--snow-edge)를 둘러 흰 바탕 위에서도 부드럽게 보이게 한다.
 * 움직임 줄이기를 켠 사용자에게는 멈춘 눈송이만 한 번 그린다.
 */
import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { createSnowfall, type SnowMessage, type SnowSettings } from "./snowfall";

const MOBILE_QUERY = "(max-width: 760px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function SnowfallCanvas() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mobileQuery = window.matchMedia(MOBILE_QUERY);
    const reducedQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    let canvas: HTMLCanvasElement | null = null;
    let send: (message: SnowMessage) => void = () => undefined;
    let dispose: () => void = () => undefined;
    let width = 0;
    let height = 0;
    let color = "";
    let edge = "";

    // 캔버스를 워커로 넘기면 되돌릴 수 없어서, 그리는 쪽을 정할 때(효과가 다시 돌 때, 워커가 실패할 때)마다 새 캔버스를 만든다.
    const createCanvas = () => {
      canvas?.remove();
      canvas = document.createElement("canvas");
      root.appendChild(canvas);
      return canvas;
    };

    // 워커를 못 쓰거나 워커가 실패하면 같은 코드로 메인 스레드에서 그린다.
    const drawOnMainThread = () => {
      dispose();
      const context = createCanvas().getContext("2d");
      if (!context) {
        send = () => undefined;
        dispose = () => undefined;
        return;
      }
      const snowfall = createSnowfall(context);
      send = snowfall.receive;
      dispose = snowfall.stop;
    };

    // 모듈 워커를 만들 수 있을 때만 캔버스를 넘긴다(만들다 실패하는 브라우저도 있다).
    const drawInWorker = () => {
      const target = createCanvas();
      if (typeof target.transferControlToOffscreen !== "function" || typeof Worker !== "function") return false;
      let worker: Worker;
      try {
        worker = new Worker(new URL("./snowfallWorker.ts", import.meta.url), { type: "module" });
      } catch {
        return false;
      }
      const offscreen = target.transferControlToOffscreen();
      worker.postMessage({ kind: "canvas", canvas: offscreen }, [offscreen]);
      worker.addEventListener("error", () => {
        drawOnMainThread();
        sendSettings();
        handleVisibility();
      });
      send = (message) => worker.postMessage(message);
      dispose = () => worker.terminate();
      return true;
    };

    // 눈 색과 테두리 색은 테마 토큰(--snow, --snow-edge)에서 읽는다. 라이트·다크나 크리스마스 색이 바뀌면 다시 읽는다.
    const readColor = () => {
      const style = getComputedStyle(document.documentElement);
      color = style.getPropertyValue("--snow").trim() || "#ffffff";
      edge = style.getPropertyValue("--snow-edge").trim() || "transparent";
    };

    const sendSettings = () => {
      // 캔버스가 실제로 차지한 크기(고정 캔버스라 세로 스크롤 막대를 뺀 화면 크기)를 쓴다.
      width = root.clientWidth;
      height = root.clientHeight;
      const settings: SnowSettings = {
        width,
        height,
        dpr: Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1.5 : 2),
        count: reducedQuery.matches ? 30 : mobileQuery.matches ? 40 : 90,
        color,
        edge,
        still: reducedQuery.matches,
      };
      send({ kind: "settings", settings });
    };

    const handleVisibility = () => send({ kind: "visible", visible: !document.hidden });

    // 창을 다른 배율의 모니터로 옮기는 등 화면 배율만 바뀌면 크기 변화가 없으므로, 지금 배율을 벗어날 때를 따로 지켜본다.
    let resolutionQuery: MediaQueryList | null = null;
    const watchResolution = () => {
      resolutionQuery?.removeEventListener("change", handleResolution);
      resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      resolutionQuery.addEventListener("change", handleResolution);
    };
    function handleResolution() {
      watchResolution();
      sendSettings();
    }

    // 창 resize 이벤트는 모바일 주소창이 오르내릴 때도 잦게 오므로, 캔버스 크기가 실제로 바뀔 때만 다시 잡는다.
    const sizeObserver = new ResizeObserver(() => {
      if (root.clientWidth === width && root.clientHeight === height) return;
      sendSettings();
    });

    const themeObserver = new MutationObserver(() => {
      readColor();
      sendSettings();
    });

    if (!drawInWorker()) drawOnMainThread();
    readColor();
    sendSettings();
    handleVisibility();
    watchResolution();

    sizeObserver.observe(root);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedQuery.addEventListener("change", sendSettings);
    mobileQuery.addEventListener("change", sendSettings);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-christmas"] });

    return () => {
      dispose();
      canvas?.remove();
      sizeObserver.disconnect();
      resolutionQuery?.removeEventListener("change", handleResolution);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedQuery.removeEventListener("change", sendSettings);
      mobileQuery.removeEventListener("change", sendSettings);
      themeObserver.disconnect();
    };
  }, []);

  return <Root ref={rootRef} aria-hidden="true" />;
}

export default SnowfallCanvas;

// 화면 아래 눈 언덕(28) 위, 헤더(30) 아래로 내린다. 눈이 헤더 뒤로 지나가서 헤더 안 팝오버(냉장고 바꾸기·계정 메뉴)를 덮지 않는다.
// 모달(<dialog>)은 맨 위 층이라 눈에 가리지 않는다.
const Root = styled.div`
  position: fixed;
  inset: 0;
  z-index: 29;
  pointer-events: none;
  user-select: none;

  & > canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
`;
