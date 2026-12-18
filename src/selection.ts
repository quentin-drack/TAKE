import { Box3, Euler, Quaternion, Vector3 } from "three";
import {
  sample,
  setPose,
  uid,
  vec,
  type V,
  type Project,
  type Pose,
} from "./project";
export type Group = { id: string; name: string; members: string[] };
export type Delta = { offset?: V; turn?: V; factor?: number };
export function removeMembers(s: Project, ids: string[]) {
  const removed = new Set(ids);
  if (s.groups)
    s.groups = s.groups
      .map((g) => ({
        ...g,
        members: g.members.filter((x) => !removed.has(x)),
      }))
      .filter((g) => g.members.length);
}
export function makeGroup(s: Project, group: Group, transfer = false) {
  const available = new Set(s.items.map((o) => o.id));
  if (
    !group.name.trim() ||
    s.groups?.some((g) => g.id === group.id) ||
    !group.members.length ||
    new Set(group.members).size !== group.members.length ||
    group.members.some((id) => !available.has(id))
  )
    throw Error("Invalid group");
  if (
    !transfer &&
    s.groups?.some((g) => g.members.some((id) => group.members.includes(id)))
  )
    throw Error("These objects already belong to a group.");
  removeMembers(s, group.members);
  (s.groups ??= []).push(group);
}
export function groupById(s: Project, id: string) {
  const g = s.groups?.find((x) => x.id === id);
  if (!g) throw Error("Group not found");
  return g;
}
export function duplicate(s: Project, ids: string[]) {
  const copies = new Map<string, string>(),
    chosen = new Set(ids);
  for (const item of s.items.filter((i) => chosen.has(i.id))) {
    const o = structuredClone(item);
    o.name += " · copy";
    o.id = uid();
    copies.set(item.id, o.id);
    for (const pose of Object.values(o.keys)) pose.p[0] += 1.5;
    s.items.push(o);
  }
  for (const g of [...(s.groups || [])])
    if (g.members.every((id) => copies.has(id)))
      makeGroup(s, {
        id: uid(),
        name: g.name + " · copy",
        members: g.members.map((id) => copies.get(id)!),
      });
  return [...copies.values()];
}
export function groupBase(s: Project, ids: string[], frame: number) {
  if (frame < 0 || frame > 24 * s.duration || !ids.length)
    throw Error("Invalid selection or frame");
  const box = new Box3();
  const objects = new Map(s.items.map((o) => [o.id, o]));
  const poses = ids.map((id) => {
    const item = objects.get(id);
    if (!item) throw Error("Object not found");
    const pose = sample(item, frame);
    box.expandByPoint(vec(pose.p));
    return { item, pose, key: item.keys[frame] };
  });
  return { poses, center: box.getCenter(new Vector3()), frame };
}
export type Base = ReturnType<typeof groupBase>;
export function resetGroup(b: Base) {
  for (const { item, key } of b.poses) {
    setPose(item, b.frame, key);
  }
}
const rad = Math.PI / 180;
const rotation = (v: V) =>
  new Quaternion().setFromEuler(
    new Euler(v[0] * rad, v[1] * rad, v[2] * rad, "XYZ"),
  );
export function transform(
  b: Base,
  { offset = [0, 0, 0], turn = [0, 0, 0], factor = 1 }: Delta,
) {
  if (
    !Number.isFinite(factor) ||
    factor <= 0 ||
    ![...offset, ...turn].every(Number.isFinite)
  )
    throw Error("Invalid transform");
  const q = rotation(turn),
    shift = vec(offset);
  const poses = b.poses.map(({ pose }) => {
    const next: Pose = structuredClone(pose);
    next.p = vec(pose.p)
      .sub(b.center)
      .multiplyScalar(factor)
      .applyQuaternion(q)
      .add(b.center)
      .add(shift)
      .toArray();
    if (turn.some(Boolean)) {
      const r = new Euler().setFromQuaternion(
        q.clone().multiply(rotation(pose.r)),
        "XYZ",
      );
      next.r = [r.x / rad, r.y / rad, r.z / rad];
    }
    next.s = pose.s.map((x) => x * factor) as V;
    if (
      [...next.p, ...next.s].some(
        (x) => !Number.isFinite(x) || Math.abs(x) > 99999,
      )
    )
      throw Error("Transform out of range");
    return next;
  });
  let changed = false;
  b.poses.forEach(({ item, pose, key }, i) => {
    const next = poses[i];
    if (
      [...next.p, ...next.s, ...next.r].some(
        (x, n) => Math.abs(x - [...pose.p, ...pose.s, ...pose.r][n]) > 1e-8,
      )
    ) {
      setPose(item, b.frame, next);
      changed = true;
    } else setPose(item, b.frame, key);
  });
  return changed;
}
