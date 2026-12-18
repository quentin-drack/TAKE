import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  type FileData,
  type Item,
  type Assets,
  type Pose,
  type V,
  vec,
} from "./project";
import { models } from "./subjects";
import { makeCar } from "./car";
export const meshFile = /\.(glb|gltf|obj|stl|fbx)$/i;
export function read(file: File) {
  return new Promise<FileData>((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok({ name: file.name, data: String(reader.result) });
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(file);
  });
}
const base = (str: string) =>
  decodeURIComponent(str).replaceAll("\\", "/").split("/").pop()!.toLowerCase();
// Avoid Array.from on a multi-megabyte binary string and its transient
// array of boxed values. Older browsers decode aligned base64 blocks.
export function decodeBytes(data: string) {
  const base64 = data.slice(data.indexOf(",") + 1);
  const native = (
    Uint8Array as typeof Uint8Array & {
      fromBase64?: (s: string) => Uint8Array<ArrayBuffer>;
    }
  ).fromBase64;
  if (native) return native.call(Uint8Array, base64);
  const out = new Uint8Array(Math.ceil((base64.length * 3) / 4));
  let at = 0;
  for (let i = 0; i < base64.length; i += 65536) {
    const block = atob(base64.slice(i, i + 65536));
    for (let j = 0; j < block.length; j++) out[at++] = block.charCodeAt(j);
  }
  return at === out.length ? out : out.slice(0, at);
}
export async function loadModel(files: FileData[]) {
  const main = files.find((v) => meshFile.test(v.name));
  if (!main) throw Error("Missing 3D model.");
  const ext = main.name.toLowerCase().split(".").pop();
  const bytes = decodeBytes(main.data).buffer;
  const manager = new T.LoadingManager();
  let missing = "";
  manager.setURLModifier((url) => {
    if (/^(data:|blob:)/i.test(url)) return url;
    const local = files.find((f) => base(f.name) === base(url));
    if (!local) {
      missing = base(url);
      throw Error("Missing companion file " + missing);
    }
    return local.data;
  });
  let obj: T.Object3D,
    clips: T.AnimationClip[] = [];
  if (ext === "obj") {
    const loader = new OBJLoader(manager),
      mtl = files.find((f) => /\.mtl$/i.test(f.name));
    if (mtl)
      loader.setMaterials(
        new MTLLoader(manager).parse(
          new TextDecoder().decode(decodeBytes(mtl.data)),
          "",
        ),
      );
    obj = loader.parse(new TextDecoder().decode(bytes));
  } else if (ext === "stl") {
    obj = new T.Mesh(
      new STLLoader(manager).parse(bytes),
      new T.MeshStandardMaterial({ color: "#dedad3" }),
    );
  } else if (ext === "fbx") {
    obj = new FBXLoader(manager).parse(bytes, "");
    clips = obj.animations;
  } else {
    const gltf = await new GLTFLoader(manager).parseAsync(bytes, "");
    obj = gltf.scene;
    clips = gltf.animations;
  }
  if (missing) throw Error("Also select " + missing);
  const box = new T.Box3().setFromObject(obj),
    dim = box.getSize(new T.Vector3()),
    longest = Math.max(dim.x, dim.y, dim.z);
  if (!Number.isFinite(longest) || longest < 1e-7)
    throw Error("No usable geometry in this model.");
  const center = box.getCenter(new T.Vector3());
  center.y = box.min.y;
  const wrap = new T.Group(),
    offset = new T.Group();
  offset.add(obj);
  offset.position.copy(center.negate());
  wrap.add(offset);
  wrap.scale.setScalar(2 / longest);
  obj.traverse((v) => {
    if (v instanceof T.Light) v.visible = false;
  });
  return { wrap, clips };
}
export const cache = new Map<string, Awaited<ReturnType<typeof loadModel>>>();
export const images = new Map<string, T.Texture>();
export async function hydrate(assets: Assets) {
  for (const [id, files] of Object.entries(assets)) {
    if (cache.has(id) || images.has(id)) continue;
    if (files.some((f) => meshFile.test(f.name)))
      cache.set(id, await loadModel(files));
    else {
      const im = await new T.TextureLoader().loadAsync(files[0].data);
      im.colorSpace = T.SRGBColorSpace;
      images.set(id, im);
    }
  }
}
export function build(o: Item) {
  const root = new T.Group();
  root.userData.key = o.id;
  let shade: T.MeshPhongMaterial | T.MeshStandardMaterial =
    new T.MeshStandardMaterial({ roughness: 0.5 });
  let release = () => {};
  let motion = (t: number, a: Item, j: number[], p: V) => {};
  let clips: string[] = [];
  if (o.kind === "asset") {
    const src = cache.get(o.asset)!;
    const instance = clone(src.wrap);
    root.add(instance);
    const mixer = new T.AnimationMixer(instance.children[0].children[0]);
    release = () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(mixer.getRoot());
      instance.traverse((n) => {
        if (n instanceof T.SkinnedMesh) n.skeleton.dispose();
      });
    };
    clips = src.clips.map((c, i) => c.name || "Clip " + (i + 1));
    let current = -1;
    motion = (t, a) => {
      if (current !== a.clip) {
        mixer.stopAllAction();
        current = a.clip;
        if (src.clips[current]) mixer.clipAction(src.clips[current]).play();
      }
      if (current >= 0) mixer.setTime(t);
    };
  } else if (o.kind === "person" || o.kind === "bottle") {
    const model = models();
    if (o.kind === "bottle") {
      root.add(model.product);
      shade = model.lacquer;
    } else {
      root.add(model.person);
      shade = model.cloth;
      clips = ["Walk", "Run"];
      motion = (t, a, j) => {
        model.pose(t * (a.clip === 1 ? 3.8 : 1.35), a.clip + 1);
        [...model.arms, ...model.legs, ...model.knees].forEach(
          (v, i) => (v.rotation.z += (j[i] * Math.PI) / 180),
        );
      };
    }
  } else if (o.kind === "car") {
    const car = makeCar();
    root.add(car.car);
    shade = car.paint;
    motion = (t, a, j, p) => {
      const d = vec(p).sub(vec(a.keys[0].p));
      car.wheels.forEach((w) => (w.rotation.z = -Math.hypot(d.x, d.z) / 0.395));
    };
  } else if (o.kind === "tree") {
    root.add(
      new T.Mesh(
        new T.CylinderGeometry(0.11, 0.15, 1.35).translate(0, 0.675, 0),
        new T.MeshStandardMaterial({ color: 0x513527 }),
      ),
    );
    for (let i = 0; i < 3; i++)
      root.add(
        new T.Mesh(
          new T.ConeGeometry(0.92 - i * 0.16, 1.55, 9).translate(
            0,
            1.33 + i * 0.55,
            0,
          ),
          shade,
        ),
      );
  } else {
    const geometry =
      o.kind === "cube"
        ? new T.BoxGeometry(1.5, 1.5, 1.5).translate(0, 0.75, 0)
        : o.kind === "wall"
          ? new T.BoxGeometry(4, 3, 0.2).translate(0, 1.5, 0)
          : o.kind === "ring"
            ? new T.TorusGeometry(1, 0.085, 14, 80).translate(0, 1.085, 0)
            : o.kind === "column"
              ? new T.CylinderGeometry(0.75, 0.75, 2, 48).translate(0, 1, 0)
              : o.kind === "rock"
                ? new T.DodecahedronGeometry(1, 0)
                    .scale(1, 0.92, 0.75)
                    .translate(0, 0.55, 0)
                : new T.SphereGeometry(0.85, 40, 28).translate(0, 0.85, 0);
    if (o.kind === "ring") {
      shade.emissive.set(0xff7121);
      shade.emissiveIntensity = 0.33;
    }
    root.add(new T.Mesh(geometry, shade));
  }
  root.traverse((v) => {
    if (v instanceof T.Mesh) {
      v.castShadow = true;
      v.receiveShadow = true;
    }
  });
  const height = new T.Box3().setFromObject(root).getSize(new T.Vector3()).y;
  function apply(i: Item, v: Pose, seconds: number) {
    root.visible = !i.hidden;
    root.position.fromArray(v.p);
    root.scale.fromArray(v.s);
    root.rotation.set(...(v.r.map((v) => (v * Math.PI) / 180) as V));
    shade.color.set(i.color);
    motion(seconds, i, v.j, v.p);
    root.updateMatrixWorld();
  }
  return { root, clips, release, apply, height, asset: o.asset, kind: o.kind };
}

export function disposeUnused(keep: Set<string>) {
  for (const [id, tex] of images)
    if (!keep.has(id)) {
      images.delete(id);
      tex.dispose();
    }
  for (const [id, entry] of cache)
    if (!keep.has(id)) {
      cache.delete(id);
      const freed = new Set<unknown>();
      const dispose = (x: { dispose(): void }) => {
        if (!freed.has(x)) {
          freed.add(x);
          x.dispose();
        }
      };
      entry.wrap.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Line ||
          obj instanceof T.Points
        ) {
          dispose(obj.geometry);
          for (const mat of [obj.material].flat()) {
            for (const value of Object.values(mat))
              if (value instanceof T.Texture) dispose(value);
            dispose(mat);
          }
        }
      });
    }
  return cache.size + images.size;
}
export function reuse(files: FileData[], store: Assets) {
  return Object.keys(store).find(
    (id) =>
      store[id].length === files.length &&
      store[id].every(
        (v, i) => v.name === files[i].name && v.data === files[i].data,
      ),
  );
}
