import {
  groupBase,
  makeGroup,
  groupById,
  transform,
  removeMembers,
  duplicate,
} from "../src/selection";
import { retime } from "../src/retime";
import { z } from "zod";
import {
  item,
  route,
  template,
  sample,
  snapshot,
  setPose,
  unpack,
  type Project,
  type FileData,
  type V,
  type Assets,
  bundle,
  uid,
} from "../src/project";
export type Pack = ReturnType<typeof bundle>;
const coord = z.number().min(-5000).max(5000),
  vec = z
    .array(coord)
    .length(3)
    .transform((v) => v as V);
const size = z.number().min(0.001).max(5000);
const angle = z.number().min(-180).max(180);
const name = z.string().trim().min(1).max(80);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,70}$/);
const rgb = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const frame = z.int().min(0).max(1440);
const pose = {
  position: vec.optional(),
  rotation: vec.optional().describe("Euler XYZ in degrees"),
  scale: z
    .array(size)
    .length(3)
    .transform((v) => v as V)
    .optional(),
  joints: z
    .array(angle)
    .length(6)
    .optional()
    .describe("Person only. Right/left arms, thighs, knees, degrees"),
};
const props = {
  name: name.optional(),
  color: rgb.optional(),
  hidden: z.boolean().optional(),
  clip: z
    .int()
    .min(-1)
    .optional()
    .describe("Person: -1 still, 0 walk, 1 run. Imported: clip index or -1"),
};
const kind = z.enum([
  "person",
  "car",
  "bottle",
  "cube",
  "ball",
  "column",
  "ring",
  "wall",
  "rock",
  "tree",
]);
const presets = [
  "orbit",
  "dolly",
  "chase",
  "crane",
  "side",
  "overhead",
  "vertigo",
  "flyby",
  "low",
  "wide",
] as const;
const scenes = ["empty", "portal", "alps", "product", "night"] as const;
const env = ["studio", "canyon", "alps", "tokyo"] as const;
const formats = ["16:9", "9:16", "1:1"] as const;
export const modelFiles = /\.(glb|gltf|obj|stl|fbx)$/i;
export const visualFiles = /\.(png|jpe?g|webp)$/i;
export const allowed =
  /\.(glb|gltf|obj|stl|fbx|mtl|bin|png|jpe?g|webp|take\.json|mp4|mov|webm)$/i;
export const file = z
  .string()
  .min(1)
  .max(255)
  .refine(
    (v) => !/[\/\\\0]/.test(v) && !v.startsWith(".") && allowed.test(v),
    "Filename inside imports only",
  );
export const spec = z.enum(scenes);
export const steps = z
  .array(
    z.discriminatedUnion("op", [
      z.strictObject({
        op: z.literal("settings"),
        name: name.optional(),
        duration: z
          .int()
          .min(1)
          .max(60)
          .optional()
          .describe("seconds; retimes existing keys"),
        ratio: z.enum(formats).optional(),
        environment: z.enum(env).optional(),
        ground: rgb.optional(),
        sky: rgb.optional(),
        light: z.number().min(0).max(8).optional(),
        sun: angle.optional(),
        clay: z.boolean().optional(),
      }),
      z.strictObject({
        op: z.literal("group"),
        id,
        name,
        members: z.array(id).min(1),
        transfer: z.boolean().default(false),
      }),
      z.strictObject({ op: z.literal("rename_group"), id, name }),
      z.strictObject({ op: z.literal("ungroup"), id }),
      z.strictObject({ op: z.literal("copy_group"), id }),
      z.strictObject({
        op: z.literal("transform_group"),
        id,
        frame,
        offset: vec.optional(),
        turn: vec.optional(),
        factor: size.optional(),
      }),
      z.strictObject({ op: z.literal("add"), id, kind, ...props, ...pose }),
      z.strictObject({
        op: z.literal("import"),
        id,
        files: z
          .array(file)
          .min(1)
          .max(80)
          .describe(
            "One 3D model followed by its textures and sidecars in imports/",
          ),
        ...props,
        ...pose,
      }),
      z.strictObject({ op: z.literal("background"), image: file }),
      z.strictObject({
        op: z.literal("duplicate"),
        id,
        newId: id,
        ...props,
        ...pose,
      }),
      z.strictObject({ op: z.literal("object"), id, ...props }),
      z.strictObject({ op: z.literal("key"), id, frame, ...pose }),
      z.strictObject({ op: z.literal("remove_key"), id, frame }),
      z.strictObject({ op: z.literal("remove"), id }),
      z.strictObject({
        op: z.literal("camera"),
        path: z
          .array(vec)
          .min(1)
          .max(200)
          .optional()
          .describe(
            "Camera XYZ positions, 1 fixed or smooth spline. XZ floor, Y up.",
          ),
        preset: z.enum(presets).optional(),
        target: z
          .union([id, z.null()])
          .optional()
          .describe("ID to follow, null for fixed world aim"),
        aim: vec
          .optional()
          .describe("Target offset or absolute look-at when no target"),
        fov: z.number().min(15).max(100).optional(),
        reverse: z.boolean().optional(),
        ease: z.boolean().optional(),
        videoInfluence: z.number().min(0).max(150).optional(),
        clearTracking: z.boolean().optional(),
      }),
      z.strictObject({
        op: z.literal("point"),
        index: z.int().min(0),
        position: vec,
      }),
    ]),
  )
  .max(300);
export function initial(index: z.infer<typeof spec>, name: string): Pack {
  const s = template(scenes.indexOf(index));
  s.name = name;
  return { scene: s, assets: {} };
}
function assign(o: any, values: Record<string, unknown>) {
  for (const [k, v] of Object.entries(values)) if (v !== undefined) o[k] = v;
}
export function edit(
  source: Pack,
  actions: z.infer<typeof steps>,
  read: (name: string) => FileData,
): Pack {
  const s = snapshot(source.scene),
    assets: Assets = { ...source.assets };
  const find = (id: string) => {
    const o = s.items.find((o) => o.id === id);
    if (!o) throw Error("Unknown object " + id);
    return o;
  };
  for (const a of actions) {
    switch (a.op) {
      case "settings":
        if (a.duration !== undefined && a.duration !== s.duration) {
          Object.assign(s, retime(s, a.duration));
        }
        assign(s, {
          name: a.name,
          ratio: a.ratio && formats.indexOf(a.ratio),
          env: a.environment && env.indexOf(a.environment),
          ground: a.ground,
          sky: a.sky,
          light: a.light,
          angle: a.sun,
          clay: a.clay,
        });
        break;
      case "background":
        if (!visualFiles.test(a.image)) throw Error("Expected PNG/JPEG/WebP");
        s.back = uid();
        assets[s.back] = [read(a.image)];
        s.env = 4;
        break;
      case "point":
        if (!s.path[a.index]) throw Error("Unknown path index");
        s.path[a.index] = a.position;
        break;
      case "camera": {
        if (a.path && a.preset) throw Error("Choose a path or a preset");
        if (a.target !== undefined) {
          s.target = a.target ? find(a.target).id : "";
          s.aim = a.target ? [0, 0, 0] : [0, 1, 0];
        }
        if (a.preset)
          s.path = route(
            presets.indexOf(a.preset),
            s.target ? find(s.target).keys[0].p : [0, 0, 0],
          );
        assign(s, {
          path: a.path,
          aim: a.aim,
          fov: a.fov,
          reverse: a.reverse,
          ease: a.ease,
          strength: a.videoInfluence,
        });
        if (a.clearTracking) s.motion = [];
        break;
      }
      case "group":
        makeGroup(
          s,
          { id: a.id, name: a.name, members: a.members },
          a.transfer,
        );
        break;
      case "rename_group":
        groupById(s, a.id).name = a.name;
        break;
      case "ungroup":
        groupById(s, a.id);
        s.groups = s.groups?.filter((g) => g.id !== a.id);
        break;
      case "copy_group":
        duplicate(s, groupById(s, a.id).members);
        break;
      case "transform_group":
        transform(groupBase(s, groupById(s, a.id).members, a.frame), a);
        break;
      case "remove":
        removeMembers(s, [a.id]);
        find(a.id);
        s.items = s.items.filter((i) => i.id !== a.id);
        if (s.target === a.id) {
          s.target = "";
          s.aim = [0, 1, 0];
        }
        break;
      case "remove_key": {
        const o = find(a.id);
        if (!a.frame || !o.keys[a.frame]) throw Error("Missing or initial key");
        setPose(o, a.frame);
        break;
      }
      default: {
        const o =
          a.op === "add"
            ? item(a.kind)
            : a.op === "import"
              ? item("asset")
              : a.op === "duplicate"
                ? structuredClone(find(a.id))
                : find(a.id);
        if (a.op === "add" || a.op === "import" || a.op === "duplicate") {
          const ref = a.op === "duplicate" ? a.newId : a.id;
          if (s.items.some((i) => i.id === ref))
            throw Error("Duplicate object " + ref);
          o.id = ref;
          s.items.push(o);
          if (a.op === "import") {
            if (
              !modelFiles.test(a.files[0]) ||
              a.files
                .slice(1)
                .some((f) => !/\.(mtl|bin|png|webp|jpe?g)$/i.test(f))
            )
              throw Error(
                "Expected one 3D model, then textures and supporting files",
              );
            o.name = a.files[0];
            o.asset = uid();
            assets[o.asset] = a.files.map(read);
          }
        }
        if (a.op !== "key") {
          if (
            a.clip !== undefined &&
            a.clip !== -1 &&
            o.kind !== "asset" &&
            (o.kind !== "person" || a.clip > 1)
          )
            throw Error("Invalid animation clip");
          assign(o, {
            name: a.name,
            color: a.color,
            hidden: a.hidden,
            clip: a.clip,
          });
        }
        if (a.op !== "object") {
          const k = a.op === "key" ? a.frame : 0;
          if (k > s.duration * 24) throw Error("Key outside the shot");
          if (a.joints && o.kind !== "person")
            throw Error("Only the built-in person has pose controls");
          const v = sample(o, k);
          assign(v, { p: a.position, r: a.rotation, s: a.scale, j: a.joints });
          setPose(o, k, v);
        }
      }
    }
  }
  if (s.items.length > Math.max(5000, source.scene.items.length))
    throw Error("Maximum 5000 objects. Reduce the shot before adding more.");
  return unpack(bundle(s, assets));
}
