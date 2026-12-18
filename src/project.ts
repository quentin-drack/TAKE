import { cameraPose } from "./stage";
import { defaults } from "./shots";
import * as T from "three";
export const kinds = {
  person: "Character",
  car: "Car",
  bottle: "Perfume",
  cube: "Cube",
  ball: "Sphere",
  column: "Cylinder",
  ring: "Ring",
  wall: "Wall",
  rock: "Rock",
  tree: "Pine",
  asset: "Import",
};
export type Kind = keyof typeof kinds;
export type V = [number, number, number];
export type Pose = { p: V; r: V; s: V; j: number[] };
export type Item = {
  id: string;
  name: string;
  kind: Kind;
  color: string;
  hidden: boolean;
  asset: string;
  clip: number;
  keys: Record<number, Pose>;
};
export type Project = {
  groups?: import("./selection").Group[];
  version: 2;
  name: string;
  items: Item[];
  path: V[];
  target: string;
  aim: V;
  env: number;
  back: string;
  duration: number;
  ratio: number;
  fov: number;
  ease: boolean;
  reverse: boolean;
  clay: boolean;
  light: number;
  angle: number;
  ground: string;
  sky: string;
  motion: number[][];
  strength: number;
};
export type FileData = { name: string; data: string };
export type Assets = Record<string, FileData[]>;
export const vec = (a: V) => new T.Vector3(...a);
export const uid = () =>
  crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
export const neutral = (p: V = [0, 0, 0]): Pose => ({
  p,
  r: [0, 0, 0],
  s: [1, 1, 1],
  j: [0, 0, 0, 0, 0, 0],
});
export function item(
  kind: Kind,
  p: V = [0, 0, 0],
  color = "#ff5925",
  scale: V = [1, 1, 1],
): Item {
  return {
    kind,
    id: uid(),
    color,
    hidden: false,
    name: kinds[kind],
    asset: "",
    clip: -1,
    keys: { 0: { ...neutral(p), s: scale } },
  };
}
// Key tables and committed poses are shared across undo, autosave and edits.
// Replace a table on write. Only sample() returns a mutable pose.
export function snapshot(s: Project): Project {
  const { items, ...settings } = s;
  return {
    ...structuredClone(settings),
    items: items.map((item) => ({ ...item })),
  };
}
export function setPose(item: Item, frame: number, pose?: Pose) {
  const table = { ...item.keys };
  if (pose) table[frame] = pose;
  else delete table[frame];
  item.keys = table;
}
const instants = new WeakMap<Item["keys"], number[]>();
export function renderPose(o: Item, f: number): Pose {
  const table = o.keys;
  if (table[f]) return table[f];
  let keys = instants.get(table);
  if (!keys) {
    keys = Object.keys(table).map(Number);
    instants.set(table, keys);
  }
  let lo = 0,
    hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (keys[mid] < f) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) return table[keys[0]];
  if (lo === keys.length) return table[keys[lo - 1]];
  const a = keys[lo - 1],
    b = keys[lo],
    u = (f - a) / (b - a);
  const left = table[a],
    right = table[b];
  const mix = (k: keyof Pose) =>
    left[k].map((x, i) => x + (right[k][i] - x) * u);
  return { p: mix("p") as V, r: mix("r") as V, s: mix("s") as V, j: mix("j") };
}
export function sample(o: Item, f: number): Pose {
  const v = renderPose(o, f);
  return { p: [...v.p], r: [...v.r], s: [...v.s], j: [...v.j] };
}
export function route(index: number, center: V = [0, 0, 0]) {
  return Array.from({ length: 6 }, (_, i) => {
    const { angle, r, y } = cameraPose({ ...defaults, shot: index }, i / 5);
    return [
      center[0] + Math.sin(angle) * r,
      center[1] + y,
      center[2] + Math.cos(angle) * r,
    ] as V;
  });
}
export function template(n: number): Project {
  const a = item("person"),
    b = item("ring", [-1.12, 0, -2.36], "#ffe490", [2.4, 2.4, 2.4]),
    c = item("rock", [4.2, 0, -3.9], "#985843", [1.85, 2.4, 1.8]);
  a.keys[0].r[1] = -48;
  b.name = "Portal";
  c.name = "Cliff";
  const o: Project = {
    version: 2,
    name: "First contact",
    items: [
      a,
      b,
      c,
      item("rock", [-4.1, 0, 0.2], "#bf6e50", [1.3, 1.1, 1.1]),
      item("rock", [2.6, 0, -1.8], "#bc7056"),
    ],
    path: [
      [4.8, 1.58, 4.2],
      [3, 1.72, 5.1],
      [1.2, 1.8, 5.4],
      [-1.2, 1.92, 5.6],
      [-3, 1.96, 5.15],
      [-4.8, 2, 4.3],
    ],
    target: a.id,
    aim: [0, 0, 0],
    env: 1,
    back: "",
    duration: 6,
    ratio: 0,
    fov: 38,
    ease: true,
    reverse: false,
    clay: false,
    light: 3,
    angle: 48,
    ground: "#abb2bd",
    sky: "#d9e2f1",
    motion: [],
    strength: 100,
  };
  if (n === 0) {
    o.items = [];
    o.target = "";
    o.aim = [0, 1, 0];
    o.env = 0;
    o.name = "Free scene";
  }
  if (n === 2) {
    const auto = item("car", [-3, 0, 0]);
    auto.keys[144] = { ...neutral([3, 0, 0]) };
    o.items = [auto];
    o.target = auto.id;
    o.env = 2;
    o.path = route(4);
    o.name = "Alpine road";
  }
  if (n === 3) {
    const prod = item("bottle", [0, 0.6, 0], "#ffbc47");
    o.items = [
      prod,
      item("column", [0, 0, 0], "#996e44", [2, 0.3, 2]),
      item("wall", [0, 0, -4], "#463663", [5, 3, 1]),
    ];
    o.target = prod.id;
    o.env = 0;
    o.ground = "#655979";
    o.sky = "#b5aaeb";
    o.path = route(1);
    o.name = "Perfume studio";
    o.fov = 27;
  }
  if (n === 4) {
    o.items = [a];
    o.name = "Night walk";
    o.env = 3;
    a.clip = 0;
    a.keys[0].p = [-3.8, 0, 0];
    a.keys[0].r[1] = 0;
    a.keys[144] = neutral([3.8, 0, 0]);
    o.path = route(3);
  }
  return o;
}
export function bundle(s: Project, assets: Assets) {
  const refs = new Set(
    [s.back, ...s.items.map((o) => o.asset)].filter(Boolean),
  );
  return {
    scene: s,
    assets: Object.fromEntries([...refs].map((id) => [id, assets[id]])),
  };
}
export const shotLimit = 128 * 1024 * 1024;
export const tooLarge =
  "Shot exceeds 128 MiB. Reduce texture sizes or open it in standalone TAKE.html.";
// Count the JSON envelope and media separately to avoid allocating a second
// full copy of the largest imports. Media are base64 data URLs.
export function checkImport(pack: ReturnType<typeof bundle>) {
  const assets: Assets = {};
  let size = 0;
  for (const [id, files] of Object.entries(pack.assets)) {
    assets[id] = files.map((file) => {
      size += file.data.length;
      if (size > shotLimit) throw Error(tooLarge);
      return { ...file, data: "" };
    });
  }
  if (
    size + new Blob([JSON.stringify({ scene: pack.scene, assets })]).size >
    shotLimit
  )
    throw Error(tooLarge);
}
export function unpack(input: unknown) {
  const { scene: s, assets: a } = input as ReturnType<typeof bundle>;
  const num = (n: number) => Number.isFinite(n) && Math.abs(n) < 100000;
  const triple = (t: V) => Array.isArray(t) && t.length === 3 && t.every(num);
  const id = (v: string) =>
    typeof v === "string" &&
    /^[\w-]{1,80}$/.test(v) &&
    !Object.hasOwn(Object.prototype, v);
  const color = (x: string) =>
    typeof x === "string" && /^#[a-f0-9]{6}$/i.test(x);
  const asset = (v: string) =>
    !v ||
    (id(v) &&
      Object.hasOwn(a, v) &&
      Array.isArray(a[v]) &&
      a[v].length > 0 &&
      a[v].every(
        (f) => typeof f.name === "string" && /^data:[^,]*;base64,/.test(f.data),
      ));
  const bad = () => {
    throw Error("This file does not contain a compatible TAKE Studio scene.");
  };
  if (
    !s ||
    s.version !== 2 ||
    !a ||
    !Number.isFinite(s.fov) ||
    s.fov < 1 ||
    s.fov > 150 ||
    typeof s.name !== "string" ||
    !Number.isInteger(s.duration) ||
    s.duration < 1 ||
    s.duration > 60 ||
    ![0, 1, 2].includes(s.ratio) ||
    ![0, 1, 2, 3, 4].includes(s.env) ||
    !triple(s.aim) ||
    !asset(s.back) ||
    !color(s.sky) ||
    !color(s.ground) ||
    ![s.light, s.fov, s.angle, s.strength].every(num) ||
    !Array.isArray(s.path) ||
    !s.path.length ||
    !s.path.every(triple) ||
    !Array.isArray(s.items) ||
    !Array.isArray(s.motion) ||
    !s.motion.every((m) => Array.isArray(m) && m.length === 4 && m.every(num))
  )
    bad();
  const ids = new Set();
  for (const o of s.items) {
    if (
      !id(o.id) ||
      typeof o.kind !== "string" ||
      typeof o.asset !== "string" ||
      ids.has(o.id) ||
      !Object.hasOwn(kinds, o.kind) ||
      typeof o.name !== "string" ||
      !color(o.color) ||
      !num(o.clip) ||
      !asset(o.asset) ||
      !o.keys[0] ||
      (o.kind === "asset" && !o.asset)
    )
      bad();
    ids.add(o.id);
    for (const [f, v] of Object.entries(o.keys))
      if (
        !/^\d+$/.test(f) ||
        +f > 24 * s.duration ||
        !triple(v.p) ||
        !triple(v.r) ||
        !triple(v.s) ||
        !Array.isArray(v.j) ||
        v.j.length !== 6 ||
        !v.j.every(num)
      )
        bad();
  }
  if (s.groups !== undefined) {
    if (!Array.isArray(s.groups)) bad();
    const assigned = new Set<string>(),
      groups = new Set<string>();
    for (const g of s.groups) {
      if (
        !g ||
        !id(g.id) ||
        groups.has(g.id) ||
        typeof g.name !== "string" ||
        !g.name.trim() ||
        !Array.isArray(g.members) ||
        !g.members.length
      )
        bad();
      groups.add(g.id);
      for (const m of g.members) {
        if (!ids.has(m) || assigned.has(m)) bad();
        assigned.add(m);
      }
    }
  }
  if (s.back && !a[s.back][0].data.startsWith("data:image/")) bad();
  if (
    s.items.some(
      (o) =>
        o.kind === "asset" &&
        !a[o.asset].some((f) => /\.(gltf|glb|obj|stl|fbx)$/i.test(f.name)),
    )
  )
    bad();
  return { scene: s, assets: a };
}
let activeDB: IDBDatabase | undefined;
export function db() {
  return new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open("take-studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("projects");
    req.onsuccess = () => {
      const db = req.result;
      activeDB = db;
      db.onversionchange = () => {
        db.close();
        activeDB = undefined;
      };
      db.onclose = () => {
        activeDB = undefined;
      };
      ok(db);
    };
    req.onerror = () => fail(req.error);
  });
}
export async function storage(
  key: string,
  op: "read" | "write" | "delete" | "list",
  value?: unknown,
) {
  const d = activeDB ?? (await db());
  return new Promise<any>((ok, fail) => {
    const tx = d.transaction(
        "projects",
        op === "read" || op === "list" ? "readonly" : "readwrite",
      ),
      st = tx.objectStore("projects");
    const r =
      op === "list"
        ? st.getAllKeys()
        : op === "read"
          ? st.get(key)
          : op === "delete"
            ? st.delete(key)
            : st.put(value, key);
    tx.oncomplete = () => {
      ok(r.result);
    };
    tx.onabort = () => {
      fail(tx.error);
    };
  });
}
