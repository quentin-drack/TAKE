import { groupBase, transform, resetGroup, type Base } from "./selection";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import {
  type V,
  type Project,
  type Pose,
  sample,
  renderPose,
  snapshot as copyScene,
  vec,
} from "./project";
import { build, images } from "./assets";
import { world } from "./stage";
const rad = Math.PI / 180;
export type Mode = "edit" | "draw" | "camera";
function dunes() {
  const group = new T.Group();
  const mat = new T.MeshStandardMaterial({
    color: "#c37958",
    flatShading: true,
  });
  const geo = new T.PlaneGeometry(200, 200, 76, 76).rotateX(-Math.PI / 2);
  const attr = geo.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i),
      z = attr.getZ(i),
      r = Math.hypot(x, z);
    attr.setY(
      i,
      Math.min(1, Math.max(0, (r - 10) / 20)) *
        (4.4 +
          3 * Math.sin(x * 0.31) * Math.cos(z * 0.32) +
          1.85 * Math.sin(z * 0.6 + x * 0.23)) -
        0.06,
    );
  }
  geo.computeVertexNormals();
  group.add(new T.Mesh(geo, mat));
  const sky = new T.Mesh(
    new T.SphereGeometry(195, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;void main(){vec3 v=normalize(dir);vec3 col=mix(vec3(1.,.51,.25),vec3(.11,.18,.38),smoothstep(.0,.48,v.y));float d=distance(v,normalize(vec3(-.72,.26,-.64)));col+=vec3(1.,.6,.32)*(.35*exp(-d*4.)+1.9*(1.-smoothstep(.10,.103,d)));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -10;
  group.add(sky);
  return group;
}
export function viewport(
  host: HTMLElement,
  monitor: HTMLCanvasElement,
  get: () => {
    s: Project;
    f: number;
    selected: string;
    ids: string[];
    allowGroup: boolean;
    mode: Mode;
    point: number;
    grid: boolean;
  },
  actions: {
    select: (id: string, multi: boolean) => void;
    start: () => void;
    commitGroup: (before: Project) => void;
    modify: (pose: Pose) => void;
    end: () => void;
    path: (points: V[], index: number) => void;
    pick: (idx: number) => void;
    notice: (msg: string) => void;
  },
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const dom = renderer.domElement;
  host.prepend(dom);
  dom.className = "stageGL";
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.05, 480),
    edit = new T.PerspectiveCamera(45, 1, 0.05, 600),
    top = new T.OrthographicCamera(-12, 12, 10, -10, 0.02, 500);
  edit.position.set(7.7, 6.1, 10.4);
  top.position.set(0, 100, 0);
  top.up.set(0, 0, -1);
  top.lookAt(0, 0, 0);
  const orbit = new OrbitControls(edit, dom);
  orbit.target.set(0, 1.4, 0);
  orbit.minDistance = 0.3;
  orbit.maxDistance = 160;
  orbit.maxPolarAngle = Math.PI * 0.499;
  orbit.update();
  const plan = new OrbitControls(top, dom);
  plan.enableRotate = false;
  plan.enabled = false;
  plan.minZoom = 0.12;
  plan.maxZoom = 10;
  plan.mouseButtons.LEFT = null as any;
  plan.mouseButtons.RIGHT = T.MOUSE.PAN;
  plan.touches.ONE = null as any;
  const helpers = new T.Group(),
    objects = new T.Group(),
    floor = new T.Mesh(
      new T.PlaneGeometry(250, 250).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial(),
    ),
    sun = new T.DirectionalLight("#ffdec2", 3),
    ambient = new T.HemisphereLight("#fff8ed", "#dac7de", 1.45);
  floor.receiveShadow = true;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 0.1,
    far: 90,
  });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.0002;
  const backgrounds = [new T.Group(), dunes()];
  scene.add(floor, ambient, sun, helpers, objects, ...backgrounds);
  const grid = new T.GridHelper(100, 100, 0xffdb9c, 0xe9ebee);
  grid.position.y = 0.038;
  grid.material.transparent = true;
  grid.material.opacity = 0.23;
  const gizmo = new TransformControls(edit, dom);
  gizmo.size = 0.83;
  const cameraIcon = new T.Group(),
    lime = new T.MeshBasicMaterial({ color: 0xc2fa61 }),
    dark = new T.MeshBasicMaterial({ color: 0x20251d });
  cameraIcon.add(
    new T.Mesh(new T.BoxGeometry(0.52, 0.34, 0.37), lime),
    new T.Mesh(
      new T.CylinderGeometry(0.21, 0.12, 0.27, 12)
        .rotateX(-Math.PI / 2)
        .translate(0, 0, -0.27),
      dark,
    ),
  );
  const wire = new T.LineSegments(
    new T.EdgesGeometry(
      new T.ConeGeometry(0.7, 0.95, 4)
        .rotateY(Math.PI / 4)
        .rotateX(Math.PI / 2)
        .translate(0, 0, -0.62),
    ),
    new T.LineBasicMaterial({ color: 0xd9fc9f }),
  );
  cameraIcon.add(wire);
  const handles = new T.Group(),
    route = new T.Mesh(new T.BufferGeometry(), lime);
  const stroke = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xffffff, depthTest: false }),
  );
  stroke.renderOrder = 10;
  const pivot = new T.Group();
  scene.add(pivot);
  let gesture: Base | undefined,
    snapshot: Project | undefined,
    changedGroup = false,
    aborted = false;
  const outlines: T.Box3Helper[] = [];
  const selection = new T.Box3Helper(new T.Box3(), 0xc2fa61);
  helpers.add(
    grid,
    gizmo.getHelper(),
    route,
    cameraIcon,
    handles,
    selection,
    stroke,
  );
  const actors = new Map<string, ReturnType<typeof build>>();
  const clay = new T.MeshStandardMaterial({
    color: "#d0cecc",
    roughness: 1,
    side: T.DoubleSide,
  });
  const dot = new T.SphereGeometry(0.129, 16, 12),
    white = new T.MeshBasicMaterial({ color: 0xf8ffef, depthTest: false }),
    hot = new T.MeshBasicMaterial({ color: 0xff9f31, depthTest: false });
  let curve: T.CatmullRomCurve3 | undefined,
    pathKey = "",
    scheduled = 0,
    exporting = false;
  let offline = false,
    interrupted = false;
  const gl = renderer.getContext();
  function checkFrame() {
    if (interrupted || offline || gl.isContextLost())
      throw Error(
        "Graphics interrupted. Wait for the 3D view to return and restart the export. You can still edit the scene.",
      );
  }
  dom.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    offline = true;
    if (exporting) interrupted = true;
    actions.notice(
      "3D view paused · Restoring graphics. You can save the project.",
    );
  });
  dom.addEventListener("webglcontextrestored", () => {
    offline = false;
    invalidate();
    actions.notice("3D view restored.");
  });
  const invalidate = () => {
    if (!scheduled && !exporting && !offline)
      scheduled = requestAnimationFrame(() => {
        scheduled = 0;
        if (!exporting && !offline) paint();
      });
  };
  const extent = (p: V[]) => {
    const box = new T.Box3().setFromPoints(p.map(vec)),
      c = box.getCenter(new T.Vector3()),
      d = box.getSize(new T.Vector3());
    top.position.set(c.x, 100, c.z);
    plan.target.set(c.x, 0, c.z);
    top.zoom = Math.max(
      0.12,
      Math.min(
        3,
        18 /
          Math.max(
            4,
            d.z + 3,
            ((d.x + 3) * host.clientHeight) / Math.max(1, host.clientWidth),
          ),
      ),
    );
    plan.update();
  };
  function fit() {
    const { mode, s, selected } = get();
    if (mode === "draw") {
      extent([...s.path, ...s.items.map((o) => o.keys[0].p)]);
      invalidate();
      return;
    }
    const bounds = new T.Box3();
    for (const id of get().ids) {
      const o = actors.get(id)?.root;
      if (o?.visible) bounds.expandByObject(o);
    }
    const b = bounds.isEmpty() ? new T.Box3().setFromObject(objects) : bounds,
      c = b.getCenter(new T.Vector3()),
      len = b.getSize(new T.Vector3()).length();
    orbit.target.copy(c);
    edit.position
      .copy(c)
      .add(new T.Vector3(0.69, 0.58, 1).multiplyScalar(Math.max(4, len)));
    orbit.update();
    invalidate();
  }
  function reconcile() {
    const { s } = get();
    const desired = new Map(s.items.map((o) => [o.id, o]));
    for (const [id, m] of actors) {
      const o = desired.get(id);
      if (!o || o.asset !== m.asset || o.kind !== m.kind) {
        objects.remove(m.root);
        actors.delete(id);
        m.release();
        if (!m.asset)
          m.root.traverse((v) => {
            if (v instanceof T.Mesh) {
              v.geometry.dispose();
              v.material.dispose();
            }
          });
      }
    }
    for (const o of s.items)
      if (!actors.has(o.id)) {
        const m = build(o);
        actors.set(o.id, m);
        objects.add(m.root);
      }
    if ((s.env === 2 || s.env === 3) && !backgrounds[s.env]) {
      const v = world(s.env === 2 ? 0 : 2).group;
      scene.add(v);
      backgrounds[s.env] = v;
    }
    invalidate();
  }
  function update(s: Project, f: number) {
    const u = f / (24 * s.duration);
    for (const o of s.items)
      actors.get(o.id)?.apply(o, renderPose(o, f), f / 24);
    const str = JSON.stringify(s.path);
    if (str !== pathKey) {
      pathKey = str;
      curve =
        s.path.length > 1 ? new T.CatmullRomCurve3(s.path.map(vec)) : undefined;
      route.geometry.dispose();
      route.geometry = curve
        ? new T.TubeGeometry(
            curve,
            Math.max(100, s.path.length * 6),
            0.036,
            7,
            false,
          )
        : new T.BufferGeometry();
      handles.clear();
      s.path.forEach((v, i) => {
        const a = new T.Mesh(dot, white);
        a.position.fromArray(v);
        a.userData.index = i;
        a.renderOrder = 11;
        handles.add(a);
      });
    }
    const n = s.reverse ? 1 - u : u;
    const t = s.ease ? n * n * (3 - 2 * n) : n;
    camera.position.copy(curve ? curve.getPointAt(t) : vec(s.path[0]));
    const dest = vec(s.aim),
      target = actors.get(s.target);
    if (target) {
      dest.add(target.root.position);
      dest.y += target.height * target.root.scale.y * 0.5;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(dest);
    if (s.motion.length) {
      const f0 = u * (s.motion.length - 1),
        i = Math.floor(f0);
      const [x, y, z, r] = s.motion[i].map(
        (v, j) =>
          (T.MathUtils.lerp(
            v,
            s.motion[Math.min(i + 1, s.motion.length - 1)][j],
            f0 - i,
          ) *
            s.strength) /
          100,
      );
      camera.rotateY(T.MathUtils.clamp(x * 1.1, -2, 2));
      camera.rotateX(T.MathUtils.clamp(y * 0.8, -1.45, 1.45));
      camera.rotateZ(T.MathUtils.clamp(r, -Math.PI, Math.PI));
      camera.translateZ(
        -camera.position.distanceTo(dest) * T.MathUtils.clamp(z, -1.5, 0.82),
      );
    }
    camera.aspect = [16 / 9, 9 / 16, 1][s.ratio];
    camera.fov = s.fov;
    camera.updateProjectionMatrix();
    cameraIcon.position.copy(camera.position);
    cameraIcon.quaternion.copy(camera.quaternion);
    sun.position.set(
      24 * Math.cos(s.angle * rad),
      24,
      24 * Math.sin(s.angle * rad),
    );
    sun.intensity = s.light;
    floor.material.color.set(s.env === 1 ? "#bd795d" : s.ground);
    floor.visible = s.env < 2 || s.env === 4;
    backgrounds.forEach((bg, i) => (bg.visible = i === s.env));
    scene.background =
      s.env === 4 && images.has(s.back)
        ? images.get(s.back)!
        : new T.Color(s.sky);
  }
  function output(c: HTMLCanvasElement, s: Project) {
    helpers.visible = false;
    if (s.clay) {
      scene.overrideMaterial = clay;
      scene.background = new T.Color("#eaeaea");
    }
    try {
      renderer.render(scene, camera);
      checkFrame();
      c.getContext("2d")!.drawImage(dom, 0, 0, c.width, c.height);
      checkFrame();
    } finally {
      scene.overrideMaterial = null;
    }
  }
  function paint() {
    if (!host.clientWidth || !host.clientHeight || exporting) return;
    const { s, f, selected, mode, point, grid: showGrid } = get();
    const w = host.clientWidth,
      h = host.clientHeight,
      a = w / h,
      scale = Math.min(1.65, devicePixelRatio);
    const large = mode === "camera";
    const width = large ? Math.min(w, h * [16 / 9, 9 / 16, 1][s.ratio]) : w,
      height = large ? width / [16 / 9, 9 / 16, 1][s.ratio] : h;
    const x = Math.round(width * scale),
      y = Math.round(height * scale);
    if (dom.width !== x || dom.height !== y) {
      renderer.setSize(x, y, false);
      dom.style.width = width + "px";
      dom.style.height = height + "px";
    }
    const drawing = mode === "draw";
    orbit.enabled = mode === "edit" && !gizmo.dragging;
    plan.enabled = drawing;
    helpers.visible = !large;
    grid.visible = showGrid || drawing;
    cameraIcon.visible = !drawing;
    route.visible = !!(s.path.length > 1);
    const chosen = actors.get(selected);
    const ids = get().ids;
    const group = ids.length > 1;
    update(s, f);
    if (group && !large && !gizmo.dragging) {
      pivot.position.copy(groupBase(s, ids, f).center);
      pivot.rotation.set(0, 0, 0);
      pivot.scale.setScalar(1);
    }
    const attach =
      mode === "edit"
        ? group
          ? get().allowGroup
            ? pivot
            : null
          : chosen?.root.visible
            ? chosen.root
            : null
        : null;
    if (!attach && gizmo.object) gizmo.detach();
    if (attach && gizmo.object !== attach) gizmo.attach(attach);
    gizmo.enabled = !!attach;
    selection.visible = !group && !!chosen?.root.visible;
    if (chosen && !large && !group) selection.box.setFromObject(chosen.root);
    const count = group ? ids.length : 0;
    while (outlines.length < count) {
      const h = new T.Box3Helper(new T.Box3(), 0xc0f466);
      helpers.add(h);
      outlines.push(h);
    }
    while (outlines.length > count) {
      const h = outlines.pop()!;
      helpers.remove(h);
      h.dispose();
    }
    outlines.forEach((h, i) => {
      const a = actors.get(ids[i]);
      h.visible = !!a?.root.visible;
      if (a && !large && h.visible) h.box.setFromObject(a.root);
    });
    handles.children.forEach((v, i) => {
      (v as T.Mesh).material = point === i ? hot : white;
      v.scale.setScalar(drawing ? 1.52 / top.zoom : 1);
    });
    edit.aspect = a;
    edit.updateProjectionMatrix();
    top.left = -10 * a;
    top.right = 10 * a;
    top.updateProjectionMatrix();
    if (large) {
      scene.overrideMaterial = s.clay ? clay : null;
      if (s.clay) scene.background = new T.Color("#efefef");
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
    } else {
      const back = scene.background,
        ar = camera.aspect;
      const mw = ar < 1 ? 240 : 440,
        mh = Math.round(mw / ar);
      if (monitor.width !== mw || monitor.height !== mh) {
        monitor.width = mw;
        monitor.height = mh;
      }
      // Render the sensor into an aspect-correct viewport before the editor view.
      const vw = Math.min(x, y * ar),
        vh = vw / ar;
      renderer.setViewport(0, 0, vw, vh);
      helpers.visible = false;
      scene.overrideMaterial = s.clay ? clay : null;
      if (s.clay) scene.background = new T.Color("#efefef");
      renderer.render(scene, camera);
      monitor.getContext("2d")!.drawImage(dom, 0, y - vh, vw, vh, 0, 0, mw, mh);
      renderer.setViewport(0, 0, x, y);
      scene.background = back;
      helpers.visible = true;
      scene.overrideMaterial = null;
      renderer.render(scene, drawing ? top : edit);
    }
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function pointer(e: PointerEvent) {
    const r = dom.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      get().mode === "draw" ? top : edit,
    );
  }
  let startX = 0,
    startY = 0,
    drag = -2,
    raw: V[] = [],
    moving = false,
    changed = false;
  function ground(e: PointerEvent, y: number) {
    pointer(e);
    const v = new T.Vector3();
    ray.ray.intersectPlane(plane, v);
    v.y = y;
    return v.toArray() as V;
  }
  dom.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || exporting) return;
    startX = e.clientX;
    startY = e.clientY;
    moving = gizmo.dragging;
    if (get().mode !== "draw") return;
    pointer(e);
    const hit = ray.intersectObjects(handles.children, false)[0];
    drag = hit ? hit.object.userData.index : -1;
    dom.setPointerCapture(e.pointerId);
    const { s } = get();
    if (drag < 0) {
      raw = [ground(e, s.path[0][1])];
      stroke.visible = true;
      stroke.geometry.dispose();
      stroke.geometry = new T.BufferGeometry().setFromPoints(raw.map(vec));
    } else {
      actions.pick(drag);
    }
  });
  dom.addEventListener("pointermove", (e) => {
    if (!e.isPrimary || drag === -2 || get().mode !== "draw") return;
    const { s } = get();
    if (drag >= 0) {
      if (!changed) actions.start();
      s.path[drag] = ground(e, s.path[drag][1]);
      changed = true;
    } else {
      const p = ground(e, raw[0][1]);
      if (vec(p).distanceTo(vec(raw.at(-1)!)) > 0.1 / top.zoom) {
        raw.push(p);
        stroke.geometry.dispose();
        stroke.geometry = new T.BufferGeometry().setFromPoints(raw.map(vec));
      }
    }
    invalidate();
  });
  function up(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    if (get().mode === "draw" && drag !== -2) {
      if (drag === -1) {
        stroke.visible = false;
        if (raw.length > 1) {
          const smooth = new T.CatmullRomCurve3(raw.map(vec));
          const points = smooth
            .getSpacedPoints(
              Math.min(
                45,
                Math.max(2, Math.round((smooth.getLength() * top.zoom) / 1.35)),
              ),
            )
            .map((v) => v.toArray() as V);
          actions.path(points, 0);
        } else actions.path([...get().s.path, raw[0]], get().s.path.length);
      } else if (changed) actions.end();
      changed = false;
      drag = -2;
      invalidate();
      return;
    }
    if (
      get().mode !== "edit" ||
      moving ||
      Math.hypot(startX - e.clientX, startY - e.clientY) > 5
    )
      return;
    pointer(e);
    const hit = ray.intersectObjects(objects.children, true).find((h) => {
      let v: T.Object3D | null = h.object;
      while (v) {
        if (!v.visible) return false;
        v = v.parent;
      }
      return true;
    });
    let root = hit?.object;
    while (root && root.parent !== objects) root = root.parent!;
    actions.select(root?.userData.key || "", e.shiftKey);
  }
  dom.addEventListener("pointerup", up);
  dom.addEventListener("pointercancel", () => {
    if (gesture) {
      aborted = true;
      resetGroup(gesture);
      gizmo.reset();
    }
    if (changed) actions.end();
    changed = false;
    drag = -2;
    stroke.visible = false;
    invalidate();
  });
  gizmo.addEventListener("dragging-changed", (e) => {
    moving = true;
    orbit.enabled = !e.value;
    if (e.value) {
      aborted = false;
      if (gizmo.object === pivot) {
        const { s, ids, f } = get();
        snapshot = copyScene(s);
        gesture = groupBase(s, ids, f);
        changedGroup = false;
      } else actions.start();
    } else if (gesture) {
      if (!aborted && changedGroup && snapshot) actions.commitGroup(snapshot);
      else resetGroup(gesture);
      gesture = undefined;
      snapshot = undefined;
      invalidate();
    } else actions.end();
  });
  gizmo.addEventListener("objectChange", () => {
    if (!gizmo.dragging || !gizmo.object || aborted) return;
    if (gesture) {
      const offset = pivot.position.clone().sub(gesture.center).toArray() as V;
      const turn = pivot.rotation
        .toArray()
        .slice(0, 3)
        .map((n) => Number(n) / rad) as V;
      const values = pivot.scale.toArray();
      const factor = Math.max(
        0.01,
        values.reduce((v, x) => (Math.abs(x - 1) > Math.abs(v - 1) ? x : v), 1),
      );
      try {
        changedGroup = transform(gesture, { offset, turn, factor });
      } catch {
        resetGroup(gesture);
        changedGroup = false;
      }
      invalidate();
      return;
    }
    const { s, selected, f } = get(),
      o = s.items.find((o) => o.id === selected);
    if (!o) return;
    const v = sample(o, f),
      m = gizmo.object;
    v.p = m.position.toArray() as V;
    v.r = [m.rotation.x / rad, m.rotation.y / rad, m.rotation.z / rad];
    v.s = m.scale.toArray().map((x) => Math.max(0.01, x)) as V;
    actions.modify(v);
    invalidate();
  });
  orbit.addEventListener("change", invalidate);
  plan.addEventListener("change", invalidate);
  gizmo.addEventListener("change", invalidate);
  new ResizeObserver(invalidate).observe(host);
  function begin(c: HTMLCanvasElement) {
    interrupted = false;
    checkFrame();
    exporting = true;
    renderer.setSize(c.width, c.height, false);
  }
  function frame(c: HTMLCanvasElement, s: Project, f: number) {
    checkFrame();
    update(s, f);
    output(c, s);
  }
  function finish() {
    exporting = false;
    if (!offline) renderer.setSize(1, 1, false);
    invalidate();
  }
  return {
    invalidate,
    targetPoint() {
      const { s } = get(),
        t = actors.get(s.target);
      const pt = vec(s.aim);
      if (t) {
        pt.add(t.root.position);
        pt.y += t.height * t.root.scale.y * 0.5;
      }
      return pt.toArray() as V;
    },
    cancelGroup() {
      if (!gesture) return false;
      aborted = true;
      resetGroup(gesture);
      gizmo.reset();
      invalidate();
      return true;
    },
    reconcile,
    fit,
    actors,
    gizmo,
    begin,
    frame,
    finish,
    edit,
    orbit,
    extent,
  };
}
