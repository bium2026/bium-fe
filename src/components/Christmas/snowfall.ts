/*
 * 내리는 눈의 움직임과 그리기다. 화면 쪽(SnowfallCanvas)이 크기·색·눈송이 수를 정해 넘기면 받은 캔버스에 매 프레임 그린다.
 * 같은 코드를 웹 워커(snowfallWorker)와, 캔버스를 워커로 넘길 수 없는 브라우저의 메인 스레드에서 함께 쓴다.
 * 눈송이마다 깊이(먼·중간·가까운 3겹)가 있어 가까울수록 크고 빠르고 진하다.
 * 바람은 눈송이마다 몇 초에 한 번 새 목표값을 뽑고 천천히 따라가며, 좌우로 살랑이는 흔들림을 더한다.
 * 느린 기기에서 프레임이 밀리면(3초 평균 한 프레임이 24ms 넘게) 눈송이 수를 단계적으로 절반까지 줄인다.
 */

export type SnowSettings = {
  // 캔버스가 화면에서 차지하는 CSS 크기와, 그 위에 그릴 해상도 배율
  width: number;
  height: number;
  dpr: number;
  count: number;
  color: string;
  edge: string;
  // 움직임 줄이기면 멈춘 눈송이만 한 번 그린다.
  still: boolean;
};

export type SnowMessage = { kind: "settings"; settings: SnowSettings } | { kind: "visible"; visible: boolean };

type SnowContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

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

// 프레임 시간을 재는 구간(ms)과, 이 구간 평균 프레임 시간이 넘으면 눈송이를 줄이는 기준(ms)
const BUDGET_WINDOW = 3000;
const SLOW_FRAME = 24;
const MIN_DENSITY = 0.5;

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

// 워커에서 requestAnimationFrame을 쓸 수 없는 브라우저는 약 60fps 타이머로 대신한다.
const requestFrame =
  typeof requestAnimationFrame === "function"
    ? (callback: (time: number) => void) => requestAnimationFrame(callback)
    : (callback: (time: number) => void) => setTimeout(() => callback(performance.now()), 16);
const cancelFrame = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout;

export function createSnowfall(context: SnowContext) {
  const flakes: Flake[] = [];
  let settings: SnowSettings = { width: 0, height: 0, dpr: 1, count: 0, color: "#ffffff", edge: "transparent", still: false };
  let visible = true;
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let density = 1;
  let windowTime = 0;
  let windowFrames = 0;

  const fitCount = () => {
    const count = settings.still ? settings.count : Math.round(settings.count * density);
    while (flakes.length < count) flakes.push(createFlake(settings.width, settings.height));
    flakes.length = count;
  };

  const draw = () => {
    context.clearRect(0, 0, settings.width, settings.height);
    context.fillStyle = settings.color;
    context.strokeStyle = settings.edge;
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
    const { width, height } = settings;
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

  // 한 구간 평균 프레임 시간이 기준을 넘으면 눈송이를 4분의 1씩, 처음의 절반까지 줄인다.
  // 화면을 처음 그리거나 데이터를 받는 순간의 한두 번 긴 멈춤(100ms 넘게)은 기기가 느린 탓이 아니므로 세지 않는다.
  const watchBudget = (frameMs: number) => {
    if (frameMs > 100) return;
    windowTime += frameMs;
    windowFrames += 1;
    if (windowTime < BUDGET_WINDOW) return;
    if (windowTime / windowFrames > SLOW_FRAME && density > MIN_DENSITY) {
      density = Math.max(MIN_DENSITY, density * 0.75);
      fitCount();
    }
    windowTime = 0;
    windowFrames = 0;
  };

  const tick = (time: number) => {
    if (lastTime) watchBudget(time - lastTime);
    // 탭을 오래 비웠다 돌아와도 눈송이가 순간이동하지 않게 한 프레임은 50ms까지만 센다.
    const dt = lastTime ? Math.min(time - lastTime, 50) / 1000 : 0;
    lastTime = time;
    step(dt);
    draw();
    frame = requestFrame(tick);
  };

  const stop = () => {
    if (frame) cancelFrame(frame);
    frame = 0;
  };

  const start = () => {
    stop();
    if (!visible) return;
    if (settings.still) {
      draw();
      return;
    }
    lastTime = 0;
    windowTime = 0;
    windowFrames = 0;
    frame = requestFrame(tick);
  };

  const update = (next: SnowSettings) => {
    const resized = next.width !== settings.width || next.height !== settings.height || next.dpr !== settings.dpr;
    // 멈춘 눈송이는 저절로 퍼지지 않으므로, 창 크기가 바뀌면 자리를 새 크기 비율만큼 늘이거나 줄여 화면 전체에 고르게 둔다.
    if (next.still && settings.width > 0 && settings.height > 0) {
      const sx = next.width / settings.width;
      const sy = next.height / settings.height;
      for (const flake of flakes) {
        flake.x *= sx;
        flake.y *= sy;
      }
    }
    settings = next;
    if (resized) {
      context.canvas.width = Math.round(next.width * next.dpr);
      context.canvas.height = Math.round(next.height * next.dpr);
      // 캔버스 크기를 바꾸면 변환이 초기화되므로 매번 다시 건다.
      context.setTransform(next.dpr, 0, 0, next.dpr, 0, 0);
    }
    fitCount();
    if (frame) {
      // 움직이는 중에는 다음 프레임이 새 값으로 그린다.
      if (settings.still) start();
      return;
    }
    start();
  };

  const receive = (message: SnowMessage) => {
    if (message.kind === "settings") {
      update(message.settings);
      return;
    }
    visible = message.visible;
    if (visible) start();
    else stop();
  };

  return { receive, stop };
}
