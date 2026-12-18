import { seek } from "./export";
// Estimate global translation, in-plane rotation and zoom from robust block matches.
const W = 144,
  H = 96;
const median = (x: number[]) => x.sort((a, b) => a - b)[x.length >> 1] || 0;
function delta(a: Uint8Array, b: Uint8Array) {
  const matches: number[][] = [];
  for (let y = 14; y < H - 13; y += 12)
    for (let x = 14; x < W - 13; x += 12) {
      const i = y * W + x;
      let contrast = 0;
      for (let k = -3; k <= 3; k++)
        contrast +=
          Math.abs(a[i + k] - a[i + k + W * 3]) +
          Math.abs(a[i + W * k] - a[i + W * k + 3]);
      if (contrast < 55) continue;
      let score = Infinity,
        u = 0,
        v = 0;
      for (let dy = -9; dy <= 9; dy++)
        for (let dx = -9; dx <= 9; dx++) {
          let err = 0.04 * (dx * dx + dy * dy);
          const d = dy * W + dx;
          for (let k = i - 3 * W; k <= i + 3 * W && err < score; k += W)
            for (let l = k - 3; l <= k + 3; l++)
              err += Math.abs(a[l] - b[l + d]);
          if (err < score) {
            score = err;
            u = dx;
            v = dy;
          }
        }
      if (score < 1400) matches.push([x - W / 2, y - H / 2, u, v]);
    }
  if (matches.length < 5) return null;
  const mx = median(matches.map((z) => z[2])),
    my = median(matches.map((z) => z[3]));
  const good = matches.filter(
    ([x, y, u, v]) => Math.hypot(u - mx, v - my) < 4.8,
  );
  if (good.length < 5) return null;
  const mean = (idx: number) =>
    good.reduce((s, m) => s + m[idx], 0) / good.length;
  const [x0, y0, u0, v0] = [0, 1, 2, 3].map(mean);
  let denom = 0,
    zoom = 0,
    spin = 0,
    xx = 0,
    yy = 0,
    xy = 0,
    uv = 0,
    vu = 0,
    ux = 0,
    vy = 0;
  for (const [x, y, u, v] of good) {
    const i = x - x0,
      j = y - y0;
    xx += i * i;
    yy += j * j;
    xy += i * j;
    uv += j * (u - u0);
    vu += i * (v - v0);
    ux += i * (u - u0);
    vy += j * (v - v0);
    denom += i * i + j * j;
    zoom += i * (u - u0) + j * (v - v0);
  }
  // Roll should induce opposite gradients on the two axes. Parallax often only affects one.
  const det = xx * yy - xy * xy;
  if (det > 1) {
    const vertical = (vu * yy - vy * xy) / det,
      horizontal = (uv * xx - ux * xy) / det;
    if (vertical * horizontal < 0)
      spin =
        Math.sign(vertical) *
        Math.min(Math.abs(vertical), Math.abs(horizontal));
  }
  return [u0 / W, v0 / H, zoom / denom, spin];
}
export async function track(
  file: File,
  report: (t: number) => void,
  cancel: () => boolean,
) {
  const video = document.createElement("video"),
    url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    await new Promise<void>((ok, fail) => {
      video.onloadeddata = () => ok();
      video.onerror = () => fail(Error("Cannot read video"));
      video.src = url;
    });
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration < 0.4 || duration > 60)
      throw Error("Choose a clip between 0.4 and 60 seconds long.");
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const frames = Math.ceil(duration * 12),
      traj = [[0, 0, 0, 0]];
    let prev: Uint8Array | undefined,
      count = 0;
    for (let i = 0; i <= frames; i++) {
      if (cancel()) throw Error("Analysis canceled");
      await seek(video, (i * duration) / frames);
      ctx.drawImage(video, 0, 0, W, H);
      const pixels = ctx.getImageData(0, 0, W, H).data;
      const gray = Uint8Array.from(
        { length: W * H },
        (_, idx) =>
          (pixels[4 * idx] + pixels[4 * idx + 1] * 2 + pixels[4 * idx + 2]) / 4,
      );
      if (prev) {
        const d = delta(prev, gray);
        if (d) count++;
        traj.push(traj.at(-1)!.map((n, k) => n + (d?.[k] || 0)));
      }
      prev = gray;
      report(i / frames);
    }
    if (count < frames * 0.25)
      throw Error(
        "Too few stable points. Try an uninterrupted shot with more detail.",
      );
    return {
      duration: Math.max(1, Math.round(duration)),
      motion: traj.map((m, i) =>
        m.map(
          (v, k) =>
            (2 * v +
              traj[Math.max(0, i - 1)][k] +
              traj[Math.min(frames, i + 1)][k]) /
            4,
        ),
      ),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
