import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  canEncodeVideo,
} from "mediabunny";
import { transition } from "./stage";
import { type Take } from "./shots";
export const fps = 24;
export function size(s: Take, h: number) {
  const w = (h / 9) * 16;
  return s.ratio === 2 ? [h, h] : s.ratio ? [h, w] : [w, h];
}
export function seek(v: HTMLVideoElement, time: number) {
  const at = Math.min(Math.max(0, time), Math.max(0, v.duration - 0.045));
  if (!v.seeking && Math.abs(v.currentTime - at) < 0.001)
    return Promise.resolve();
  return new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => end(true), 8000);
    function end(bad = false) {
      clearTimeout(timer);
      v.onseeked = null;
      bad ? fail(Error("Cannot play video")) : ok();
    }
    v.onseeked = () => end();
    v.currentTime = at;
  });
}
export async function combine(
  c: HTMLCanvasElement,
  s: Take,
  t: number,
  pair: HTMLVideoElement[],
) {
  const delta = (t - s.cut / 100) * s.duration,
    v = pair[delta < 0 ? 0 : 1],
    w = c.width,
    h = c.height;
  await seek(v, delta < 0 ? v.duration + delta : delta);
  const ctx = c.getContext("2d")!,
    k = Math.max(w / v.videoWidth, h / v.videoHeight);
  ctx.drawImage(
    v,
    (w - v.videoWidth * k) / 2,
    (h - v.videoHeight * k) / 2,
    v.videoWidth * k,
    v.videoHeight * k,
  );
  transition(ctx, s.shot, delta, w, h, s.reverse);
}
export async function encode(
  canvas: HTMLCanvasElement,
  duration: number,
  frame: (time: number) => Promise<void>,
  progress: (p: number) => void,
  cancel: () => boolean,
) {
  const bitrate = canvas.width * canvas.height > 1100000 ? 10500000 : 5200000;
  if (
    !(await canEncodeVideo("avc", {
      width: canvas.width,
      height: canvas.height,
      bitrate,
    }))
  )
    throw Error(
      "H.264 unavailable. Try a recent Chrome or Safari version on localhost, HTTPS or a local file.",
    );
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(canvas, {
    codec: "avc",
    bitrate,
    keyFrameInterval: 1,
  });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  try {
    const n = Math.round(duration * fps);
    for (let i = 0; i < n; i++) {
      if (cancel()) throw Error("Export canceled");
      await frame(i / fps / duration);
      await source.add(i / fps, 1 / fps);
      if (i % 3 === 0) {
        progress((i + 1) / n);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    await output.finalize();
    return new Blob([output.target.buffer!], { type: "video/mp4" });
  } catch (e) {
    if (output.state === "started") await output.cancel();
    throw e;
  }
}
