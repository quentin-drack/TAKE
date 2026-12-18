import type { Project } from "./project";
function conflict(s: Project, n: number) {
  for (const obj of s.items) {
    const dest = new Map<number, number>();
    for (const k of Object.keys(obj.keys)) {
      const at = Math.round((+k * n) / s.duration),
        old = dest.get(at);
      if (old !== undefined)
        return { id: obj.id, name: obj.name, old, frame: +k, at };
      dest.set(at, +k);
    }
  }
}
export class Collision extends Error {
  readonly suggestion: number;
  constructor(
    details: NonNullable<ReturnType<typeof conflict>>,
    suggestion: number,
  ) {
    super(
      details.name +
        " (" +
        details.id +
        ") · frames " +
        details.old +
        " and " +
        details.frame +
        " overlap at frame " +
        details.at +
        ". Nearest compatible duration · " +
        suggestion +
        " s. For video, choose a clip of this length.",
    );
    this.suggestion = suggestion;
  }
}
export function retime(s: Project, n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 60)
    throw Error("Duration out of range");
  if (n === s.duration) return s;
  const hit = conflict(s, n);
  if (hit) {
    const best = Array.from({ length: 60 }, (_, i) => i + 1)
      .sort((a, b) => Math.abs(a - n) - Math.abs(b - n))
      .find((t) => !conflict(s, t))!;
    throw new Collision(hit, best);
  }
  const items = s.items.map((o) => ({
    ...o,
    keys: Object.fromEntries(
      Object.entries(o.keys).map(([k, v]) => [
        Math.round((+k * n) / s.duration),
        v,
      ]),
    ),
  }));
  return { ...s, items, duration: n };
}
