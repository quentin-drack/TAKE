import { unpack, bundle, uid, type Assets, type Project } from "./project";
type Pack = ReturnType<typeof bundle>;
export type Shot = {
  id: string;
  rev: number;
  data: Pack;
  locked: boolean;
  archived?: boolean;
  lastSave?: string;
};
export type Board = {
  active: string;
  paused: boolean;
  shots: Shot[];
  cut?: string[];
  sequenceRevision: number;
};
export function checkOrder(
  shots: { id: string; archived?: boolean }[],
  order: string[],
  all = false,
) {
  if (
    !Array.isArray(order) ||
    new Set(order).size !== order.length ||
    (all && order.length !== shots.length) ||
    order.some((id) => !shots.some((s) => s.id === id && (all || !s.archived)))
  )
    throw Error("Missing, archived or duplicate shots. Reload the sequence.");
}
export function effective(b: Board) {
  return b.cut ?? b.shots.filter((s) => !s.archived).map((s) => s.id);
}
export function changeOrder(
  board: Board,
  rev: number,
  action: string,
  ids: string[],
) {
  if (board.sequenceRevision !== rev)
    throw Error("Sequence changed elsewhere. Reload before continuing.");
  const current = board.shots;
  if (action === "order") {
    checkOrder(current, ids, true);
    return {
      ...board,
      shots: ids.map((id) => current.find((o) => o.id === id)!),
    };
  }
  if (action === "select") {
    checkOrder(current, ids);
    return { ...board, cut: [...ids] };
  }
  if (!["archive", "restore"].includes(action) || !ids.length)
    throw Error("Selection required");
  if (ids.some((id) => !current.find((sh) => sh.id === id)))
    throw Error("Shot not found");
  const archive = action === "archive";
  const shots = current.map((sh) =>
    ids.includes(sh.id) ? { ...sh, archived: archive } : sh,
  );
  const cut = effective(board).filter((id) => !archive || !ids.includes(id));
  const idx = shots.findIndex((sh) => sh.id === board.active);
  const active =
    shots.slice(idx).find((sh) => !sh.archived)?.id ||
    shots
      .slice(0, idx)
      .reverse()
      .find((sh) => !sh.archived)?.id ||
    board.active;
  return { ...board, shots, active, cut };
}
export function validateBoard(b: Board) {
  if (
    !Array.isArray(b?.shots) ||
    !b.shots.length ||
    typeof b.paused !== "boolean" ||
    !b.shots.some((s) => s.id === b.active)
  )
    throw Error("Incomplete sequence");
  if (
    b.sequenceRevision !== undefined &&
    (!Number.isSafeInteger(b.sequenceRevision) || b.sequenceRevision < 1)
  )
    throw Error("Incompatible sequence revision");
  const keys = new Set<string>();
  for (const s of b.shots) {
    if (
      !s.id ||
      typeof s.id !== "string" ||
      keys.has(s.id) ||
      typeof s.locked !== "boolean" ||
      !Number.isSafeInteger(s.rev) ||
      s.rev < 1 ||
      (s.archived !== undefined && typeof s.archived !== "boolean")
    )
      throw Error("Incompatible shot");
    keys.add(s.id);
    const p = unpack(s.data);
    if (p.scene.target && !p.scene.items.some((i) => i.id === p.scene.target))
      throw Error("Missing target · " + p.scene.name);
  }
  if (b.cut !== undefined) checkOrder(b.shots, b.cut);
}
export const bytes = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length;
export function renderList(b: Board, order = effective(b)) {
  checkOrder(b.shots, order);
  const shots = order.map((id) => b.shots.find((x) => x.id === id)!);
  if (!shots.length) throw Error("Select at least one shot.");
  const seconds = shots.reduce((a, s) => a + s.data.scene.duration, 0);
  if (seconds > 100)
    throw Error(
      seconds +
        " s · 100 s limit. Split the sequence or uncheck " +
        [...shots].sort(
          (a, b) => b.data.scene.duration - a.data.scene.duration,
        )[0].data.scene.name +
        ".",
    );
  const mixed = shots.filter(
    (s) => s.data.scene.ratio !== shots[0].data.scene.ratio,
  );
  if (mixed.length)
    throw Error(
      "Different aspect ratio · " +
        mixed.map((s) => s.data.scene.name).join(", ") +
        ". Uncheck the shot or adjust a copy.",
    );
  const packs = shots.map((o) => o.data);
  const total = packs.reduce((acc, p) => acc + bytes(p) + 1, 1);
  if (total > 125 * 1024 * 1024)
    throw Error(
      "125 MiB limit. Split the sequence or remove " +
        [...packs].sort((a, b) => bytes(b) - bytes(a))[0].scene.name +
        ".",
    );
  return { seconds, packs };
}
// Portable productions use a single media pool, without any local paths or permissions.
export function portable(b: Board) {
  const assets: Assets = {};
  const shots = b.shots.map(({ id, data, locked, archived }) => {
    const scene = structuredClone(data.scene);
    const ref = (key: string) => {
      if (!key) return "";
      const files = data.assets[key];
      const found = Object.keys(assets).find(
        (k) =>
          assets[k].length === files.length &&
          assets[k].every(
            (v, i) => v.name === files[i].name && v.data === files[i].data,
          ),
      );
      if (found) return found;
      const next = uid();
      assets[next] = files;
      return next;
    };
    scene.back = ref(scene.back);
    for (const o of scene.items) o.asset = ref(o.asset);
    return { id, scene, locked, archived: !!archived };
  });
  return {
    format: "take-sequence",
    version: 1,
    active: b.active,
    cut: effective(b),
    shots,
    assets,
  };
}
export function restoreProduction(raw: any): Board {
  let b: Board;
  if (raw?.format === "take-sequence") {
    if (
      raw.version !== 1 ||
      !Array.isArray(raw.shots) ||
      !raw.assets ||
      !Array.isArray(raw.cut)
    )
      throw Error("Incompatible sequence version");
    b = {
      shots: raw.shots.map((x: any) => ({
        id: x.id,
        rev: 1,
        locked: x.locked,
        archived: x.archived,
        data: bundle(x.scene, raw.assets),
      })),
      active: raw.active,
      paused: false,
      cut: raw.cut,
      sequenceRevision: 1,
    };
  } else if (
    !raw?.format &&
    Array.isArray(raw?.shots) &&
    raw.shots.every((o: any) => o.data?.scene)
  )
    b = raw;
  else
    throw Error(
      "Choose a .take-sequence.json project or a TAKE sequence.json file.",
    );
  validateBoard(b);
  const mapping = new Map(b.shots.map((s) => [s.id, uid()]));
  const media = new Map<string, string>();
  const shots = b.shots.map((s) => {
    const scene = structuredClone(s.data.scene),
      assets: Assets = {};
    function importRef(k: string) {
      if (!k) return "";
      const key = raw.format ? k : s.id + "/" + k;
      const id = media.get(key) ?? uid();
      media.set(key, id);
      assets[id] = s.data.assets[k];
      return id;
    }
    scene.back = importRef(scene.back);
    for (const o of scene.items) o.asset = importRef(o.asset);
    return {
      id: mapping.get(s.id)!,
      locked: s.locked,
      archived: !!s.archived,
      data: { scene, assets },
      rev: 1,
    };
  });
  return {
    shots,
    paused: false,
    active: mapping.get(b.active)!,
    cut: effective(b).map((id) => mapping.get(id)!),
    sequenceRevision: 1,
  };
}
