/*
 * 내리는 눈을 메인 스레드 밖에서 그리는 웹 워커다. SnowfallCanvas가 넘긴 OffscreenCanvas에 그리므로,
 * 눈이 내리는 동안에도 메인 스레드는 매 프레임 캔버스를 다시 올리는 일 없이 화면 조작에 쓰인다.
 */
import { createSnowfall, type SnowMessage } from "./snowfall";

type WorkerMessage = { kind: "canvas"; canvas: OffscreenCanvas } | SnowMessage;

let snowfall: ReturnType<typeof createSnowfall> | null = null;

self.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
  const message = event.data;
  if (message.kind === "canvas") {
    const context = message.canvas.getContext("2d");
    if (context) snowfall = createSnowfall(context);
    return;
  }
  snowfall?.receive(message);
});
