/*
 * 크리스마스 테마에서 화면 전체에 내리는 눈이다. 화면에 고정한 canvas 한 장에 그린다.
 * 눈송이마다 깊이(먼·중간·가까운 3겹)가 있어 가까울수록 크고 빠르고 진하다.
 * 바람은 눈송이마다 몇 초에 한 번 새 목표값을 뽑고 천천히 따라가며, 좌우로 살랑이는 흔들림을 더한다.
 * 클릭을 막지 않고(pointer-events: none) 화면 읽기에서 빠진다(aria-hidden).
 * 라이트에서는 흰 눈송이에 옅은 푸른 테두리(--snow-edge)를 둘러 흰 바탕 위에서도 부드럽게 보이게 한다.
 * 움직임 줄이기를 켠 사용자에게는 멈춘 눈송이만 한 번 그린다.
 */
import { useEffect, useRef } from "react";
import styled from "@emotion/styled";

type Flake = {
  x: number;
  y: number;
  radius: number;
  speed: number;
  wind: number;
  windTarget: number;
  windTimer: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  layer: 0 | 1 | 2;
};

// 먼·중간·가까운 겹의 비율, 반지름(px), 낙하 속도(px/s), 흔들림 폭(px), 투명도
const LAYERS = [
  { share: 0.5, radius: [0.9, 1.5], speed: [20, 35], sway: [6, 10], alpha: 0.45 },
  { share: 0.35, radius: [1.5, 2.3], speed: [35, 60], sway: [9, 14], alpha: 0.68 },
  { share: 0.15, radius: [2.5, 3.6], speed: [60, 95], sway: [12, 20], alpha: 0.9 },
] as const;

const MOBILE_QUERY = "(max-width: 760px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function pickLayer(): 0 | 1 | 2 {
  const roll = Math.random();
  if (roll < LAYERS[0].share) return 0;
  if (roll < LAYERS[0].share + LAYERS[1].share) return 1;
  return 2;
}

function resetFlake(flake: Flake, width: number, height: number, fromTop: boolean) {
  const layer = pickLayer();
  const spec = LAYERS[layer];
  flake.layer = layer;
  flake.radius = random(spec.radius[0], spec.radius[1]);
  flake.speed = random(spec.speed[0], spec.speed[1]);
  flake.swayAmp = random(spec.sway[0], spec.sway[1]);
  flake.swayFreq = random((Math.PI * 2) / 5, (Math.PI * 2) / 2);
  flake.phase = random(0, Math.PI * 2);
  flake.x = random(0, width);
  flake.y = fromTop ? random(-40, -4) : random(0, height);
  flake.wind = random(-5, 15);
  flake.windTarget = flake.wind;
  flake.windTimer = random(3, 5);
}

function createFlake(width: number, height: number): Flake {
  const flake: Flake = {
    x: 0,
    y: 0,
    radius: 1,
    speed: 30,
    wind: 0,
    windTarget: 0,
    windTimer: 4,
    swayAmp: 8,
    swayFreq: 1,
    phase: 0,
    layer: 0,
  };
  resetFlake(flake, width, height, false);
  return flake;
}

function SnowfallCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const mobileQuery = window.matchMedia(MOBILE_QUERY);
    const reducedQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const flakes: Flake[] = [];
    let width = 0;
    let height = 0;
    let color = "";
    let edge = "";
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;

    // 눈 색과 테두리 색은 테마 토큰(--snow, --snow-edge)에서 읽는다. 라이트·다크나 크리스마스 색이 바뀌면 다시 읽는다.
    const readColor = () => {
      const style = getComputedStyle(document.documentElement);
      color = style.getPropertyValue("--snow").trim() || "#ffffff";
      edge = style.getPropertyValue("--snow-edge").trim() || "transparent";
    };

    const targetCount = () => (mobileQuery.matches ? 40 : 90);

    const resize = () => {
      // 캔버스 요소가 실제로 차지한 크기(고정 캔버스라 세로 스크롤 막대를 뺀 화면 크기)를 쓴다.
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      // 캔버스 크기를 바꾸면 변환이 초기화되므로 매번 다시 건다.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = reducedQuery.matches ? 30 : targetCount();
      while (flakes.length < count) flakes.push(createFlake(width, height));
      flakes.length = count;
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      context.strokeStyle = edge;
      context.lineWidth = 0.8;
      // 같은 투명도끼리 한 path로 모아 겹마다 fill과 테두리를 한 번씩만 한다.
      for (let layer = 0; layer < LAYERS.length; layer += 1) {
        context.globalAlpha = LAYERS[layer].alpha;
        context.beginPath();
        for (const flake of flakes) {
          if (flake.layer !== layer) continue;
          const x = flake.x + Math.sin(elapsed * flake.swayFreq + flake.phase) * flake.swayAmp;
          context.moveTo(x + flake.radius, flake.y);
          context.arc(x, flake.y, flake.radius, 0, Math.PI * 2);
        }
        context.fill();
        context.stroke();
      }
      context.globalAlpha = 1;
    };

    const step = (dt: number) => {
      elapsed += dt;
      for (const flake of flakes) {
        flake.windTimer -= dt;
        if (flake.windTimer <= 0) {
          flake.windTarget = random(-5, 15);
          flake.windTimer = random(3, 5);
        }
        // 목표 바람을 천천히 따라가 바람이 불었다 잦아드는 느낌을 낸다(60fps 기준 lerp 0.015).
        flake.wind += (flake.windTarget - flake.wind) * Math.min(1, 0.015 * dt * 60);
        flake.y += flake.speed * dt;
        flake.x += flake.wind * dt;
        if (flake.y - flake.radius > height) resetFlake(flake, width, height, true);
        else if (flake.x < -30) flake.x += width + 60;
        else if (flake.x > width + 30) flake.x -= width + 60;
      }
    };

    const tick = (time: number) => {
      // 탭을 오래 비웠다 돌아와도 눈송이가 순간이동하지 않게 한 프레임은 50ms까지만 센다.
      const dt = lastTime ? Math.min(time - lastTime, 50) / 1000 : 0;
      lastTime = time;
      step(dt);
      draw();
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const start = () => {
      stop();
      if (reducedQuery.matches) {
        draw();
        return;
      }
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const handleResize = () => {
      resize();
      if (!frame) draw();
    };

    // 창 resize 이벤트는 모바일 주소창이 오르내릴 때도 잦게 오므로, 캔버스 크기가 실제로 바뀔 때만 다시 잡는다.
    const sizeObserver = new ResizeObserver(() => {
      if (canvas.clientWidth === width && canvas.clientHeight === height) return;
      handleResize();
    });

    const handleReducedChange = () => {
      resize();
      start();
    };

    const themeObserver = new MutationObserver(() => {
      readColor();
      if (!frame) draw();
    });

    readColor();
    resize();
    start();

    sizeObserver.observe(canvas);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedQuery.addEventListener("change", handleReducedChange);
    mobileQuery.addEventListener("change", handleResize);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-christmas"] });

    return () => {
      stop();
      sizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedQuery.removeEventListener("change", handleReducedChange);
      mobileQuery.removeEventListener("change", handleResize);
      themeObserver.disconnect();
    };
  }, []);

  return <Canvas ref={canvasRef} aria-hidden="true" />;
}

export default SnowfallCanvas;

// 화면 아래 눈 언덕(28) 위, 헤더(30) 아래로 내린다. 눈이 헤더 뒤로 지나가서 헤더 안 팝오버(냉장고 바꾸기·계정 메뉴)를 덮지 않는다.
// 모달(<dialog>)은 맨 위 층이라 눈에 가리지 않는다.
const Canvas = styled.canvas`
  position: fixed;
  inset: 0;
  z-index: 29;
  width: 100%;
  height: 100%;
  pointer-events: none;
  user-select: none;
`;
