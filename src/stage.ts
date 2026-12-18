import { models } from "./subjects";
import * as T from "three";
import { makeCar, batch, box, quad } from "./car";
import { paints, rate, type Take } from "./shots";
const pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos;
export function world(id: number) {
  const group = new T.Group(),
    along = new T.Group();
  group.add(along);
  let seed = 145;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const flat = (color: number) =>
    new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  const sky = new T.Mesh(
    new T.SphereGeometry(370, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color([0x146089, 0x296f9a, 0x16143e][id]) },
        mid: { value: new T.Color([0xffc48d, 0xffce98, 0xf07389][id]) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;uniform vec3 top,mid;
 void main(){vec3 dir=normalize(v);float h=dir.y;
 vec3 c=mix(mid,top,smoothstep(.03,.61,h));float d=distance(dir,normalize(vec3(-.25,.25,-1.)));
 c+=vec3(1.,.53,.21)*(.33*exp(-d*4.)+.36*exp(-d*16.)+2.*(1.-smoothstep(.059,.061,d)));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -5;
  group.add(sky);
  if (id !== 2) {
    for (let layer = 0; layer < 3; layer++) {
      const parts: T.BufferGeometry[] = [],
        faces: T.BufferGeometry[] = [],
        snow: T.BufferGeometry[] = [];
      const r = [170, 97, 64][layer];
      let last: number[] = [],
        lastBase: number[] = [],
        lastSnow: number[] = [];
      for (let i = 0; i <= 320; i++) {
        const a = (i / 320) * pi * 2;
        const h =
          id === 0
            ? r *
              (0.11 +
                0.095 * (1 + sin(a * 7 + layer)) +
                0.04 * cos(17 * a) +
                0.035 * sin(a * 31) +
                0.052 * rand()) *
              [1, 0.68, 0.32][layer]
            : r *
              (0.085 +
                Math.floor((sin(a * 9 + layer) + cos(a * 13) + 2) * 1.5) *
                  0.045) *
              [1, 0.76, 0.35][layer];
        const radius = r + rand() * r * 0.12;
        const top = [radius * sin(a), h, radius * cos(a)],
          base = [r * 0.73 * sin(a), -5, r * 0.73 * cos(a)];
        const cap = top.map(
          (k, j) => k + (base[j] - k) * (0.035 + rand() * 0.19),
        );
        if (i) {
          (i % 4 === 0 || last[1] < h ? faces : parts).push(
            quad(last, top, base, lastBase),
          );
          if (id === 0 && layer === 0 && h > 36)
            snow.push(quad(last, top, cap, lastSnow));
        }
        last = top;
        lastBase = base;
        lastSnow = cap;
      }
      batch(
        group,
        parts,
        flat(
          (id
            ? [0xe99762, 0xbb5c42, 0x893831]
            : [0xad95a1, 0x576a7f, 0x204453])[layer],
        ),
      );
      batch(
        group,
        faces,
        flat(
          (id
            ? [0xf4b064, 0xdc7340, 0xa74729]
            : [0xe2a997, 0x737890, 0x285366])[layer],
        ),
      );
      if (snow.length) batch(group, snow, flat(0xffe6ce));
    }
  } else {
    const towers: T.BufferGeometry[] = [],
      lit: T.BufferGeometry[] = [],
      pink: T.BufferGeometry[] = [],
      blue: T.BufferGeometry[] = [];
    for (let i = 0; i < 154; i++) {
      let a = i * 2.4,
        r = 34 + rand() * 66,
        x = sin(a) * r,
        z = cos(a) * r,
        h = 6 + rand() * 32;
      towers.push(box(x, h / 2 - 2, z, 7, h, 7));
      (i % 2 ? pink : blue).push(
        box(x + 3.51, h * 0.5, z + 3.51, 0.13, h * 0.87, 0.13),
      );
      for (let j = 0; j < h - 3; j += 1.35)
        if (rand() > 0.36) lit.push(box(x, j, z, 7.04, 0.12, 7.04));
    }
    batch(group, towers, flat(0x252044));
    batch(group, lit, flat(0x86609c));
    batch(group, pink, flat(0xff3f86));
    batch(group, blue, flat(0x38dcff));
  }
  const ground = [0x398598, 0xf0a965, 0x473b73][id];
  batch(group, [box(0, -2.1, 0, 320, 0.1, 320)], flat(ground));
  const glints: T.BufferGeometry[] = [];
  for (let j = 0; j < 620; j++)
    glints.push(
      box(
        rand() * 150 - 75,
        -2,
        rand() * 85 - 42,
        rand() * 2.2 + 0.2,
        0.01,
        0.095,
      ),
    );
  batch(group, glints, flat([0x80b1b1, 0xf4b971, 0xa55d90][id]));
  batch(
    group,
    [box(0, -0.55, 0, 350, 1.1, 11.8)],
    flat([0x424652, 0x604e50, 0x2a233f][id]),
  );
  const lines: T.BufferGeometry[] = [],
    rail: T.BufferGeometry[] = [],
    gold: T.BufferGeometry[] = [],
    posts: T.BufferGeometry[] = [],
    black: T.BufferGeometry[] = [],
    pine: T.BufferGeometry[] = [],
    pine2: T.BufferGeometry[] = [];
  for (let side of [-1, 1]) {
    lines.push(box(0, 0.006, 5.08 * side, 350, 0.01, 0.095));
    gold.push(box(0, 0.005, side * 2.72, 350, 0.01, 0.055));
    rail.push(
      box(0, 0.44, 5.67 * side, 350, 0.12, 0.1),
      box(0, 0.65, 5.67 * side, 350, 0.04, 0.055),
    );
    for (let k = -52; k < 78; k++) {
      let x = k * 4;
      posts.push(box(x, 0.33, 5.67 * side, 0.105, 0.66, 0.135));
      black.push(box(x, 0.46, side * 5.61, 0.12, 0.07, 0.05));
      if (id === 0 && k % 6 < 3) {
        const h = rand() * 6 + 2.7,
          z = side * (11 + rand() * 12);
        for (let l = 0; l < 3; l++)
          (k % 2 ? pine : pine2).push(
            new T.ConeGeometry((0.19 - 0.034 * l) * h, h * 0.57, 6).translate(
              x + sin(k),
              h * (0.35 + l * 0.196) - 1.4,
              z,
            ),
          );
        pine.push(box(x + sin(k), -0.7, z, 0.24, 3, 0.24));
      } else if (id === 1 && k % 3 === 0) {
        let z = (rand() * 9 + 12) * side;
        pine.push(
          new T.DodecahedronGeometry(1 + rand() * 3)
            .scale(1.5, 1.2, 1.3)
            .translate(x, -2, z),
        );
      } else if (id === 2 && k % 3 === 0) {
        posts.push(
          box(x, 3, side * 5.8, 0.12, 6, 0.12),
          box(x, 6, side * 4.85, 0.13, 0.1, 2),
        );
        black.push(box(x, 5.91, side * 4.55, 0.18, 0.1, 1.4));
      }
    }
  }
  const grit: T.BufferGeometry[] = [];
  for (let i = 0; i < 1800; i++)
    grit.push(
      box(
        rand() * 260 - 60,
        0.003,
        rand() * 10 - 5,
        rand() * 0.14 + 0.025,
        0.003,
        0.027,
      ),
    );
  batch(along, grit, flat([0x53545c, 0x725759, 0x392946][id]));
  batch(group, lines, flat(0xffeed9));
  batch(group, gold, flat(0xffb946));
  batch(group, rail, flat(id === 2 ? 0xa87afc : 0xa5998f));
  batch(along, posts, flat(0x313344));
  batch(along, black, flat(id === 2 ? 0x52efff : 0xff7848));
  if (pine.length)
    batch(
      along,
      pine,
      new T.MeshLambertMaterial({ color: id === 1 ? 0xbd5937 : 0x11373b }),
    );
  if (pine2.length)
    batch(along, pine2, new T.MeshLambertMaterial({ color: 0x1c4851 }));
  return { group, along, sky };
}
export function cameraPose(s: Take, t: number) {
  const u = s.reverse ? 1 - t : t,
    p =
      u < 0
        ? 0.45 * u
        : u > 1
          ? 1 + 0.45 * (u - 1)
          : 0.45 * u + 0.55 * u * u * (3 - 2 * u),
    a = s.intensity / 100,
    k = (p - 0.5) * a;
  let angle = 0.86 - k * 3.35,
    r = 6.9,
    y = 1.42 + 0.63 * p,
    aim = 0.77,
    f = 37;
  switch (s.shot) {
    case 1:
      angle = 1.19 - 0.4 * k;
      r = 6.15 + (1 - p) * a * 8;
      y = 1.15;
      break;
    case 2:
      angle = -1.52 + k * 1.53;
      r = 6.35 + cos(p * pi) * 0.48;
      y = 1.33 + 0.36 * sin(p * pi);
      break;
    case 3:
      angle = 0.55 + k * 0.57;
      r = 7.8;
      y = 1.1 + p * 15 * a;
      break;
    case 4:
      angle = k * 2;
      r = 7.7;
      y = 1.2;
      break;
    case 5:
      angle = k * 3.5;
      r = 1.3;
      y = 10.4;
      break;
    case 6:
      angle = -1.07;
      r = 9.8 - k * 9;
      f = (2 * Math.atan((Math.tan(0.32) * 7.5) / r) * 180) / pi;
      y = 1.65;
      break;
    case 7:
      angle = k * 4;
      r = 7 + 1.6 * cos(p * pi * 2);
      y = 2.3 + 6.6 * sin(pi * p);
      break;
    case 8:
      angle = 1.1 + k * 1.5;
      y = 0.27;
      r = 5.1;
      f = 47;
      aim = 0.65;
      break;
    case 9:
      r = 6 + 14 * p * a;
      angle = -0.6 - 1.6 * k;
      y = 1.75 + 6.5 * p * a;
      break;
    case 10:
      angle = -0.52 + k * 1.3;
      y = 1.35;
      r = 7.7;
      break;
    case 11:
      angle = 1.24 - k * 0.95;
      r = 6.3;
      y = 1;
      break;
    case 12:
      angle = 0.7 - k * 3.4;
      r = 7.2;
      y = 1.2 + p * 4 * a;
      break;
  }
  return { angle, r, y, aim, f };
}
export function stage() {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  });
  const { person, product, cloth, lacquer, pose } = models();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.04, 500);
  const { car, wheels, paint } = makeCar(),
    sets = [world(0), world(1), world(2)];
  const sun = new T.DirectionalLight(0xffe3c2, 2.4);
  sun.position.set(6, 8, 3);
  scene.add(
    car,
    person,
    product,
    new T.HemisphereLight(0xfffaff, 0x9996a3, 1.7),
    sun,
    ...sets.map((s) => s.group),
  );
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 48).rotateX(-pi / 2),
    new T.MeshBasicMaterial({
      color: 0x0d0e18,
      transparent: true,
      opacity: 0.76,
    }),
  );
  shadow.scale.set(2.62, 1, 1.25);
  shadow.position.set(-0.12, 0.02, -0.05);
  scene.add(shadow);
  const clay = new T.MeshLambertMaterial({
    color: 0xb0b1b3,
    side: T.DoubleSide,
    flatShading: true,
  });
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { alpha: false })!;
  function render(s: Take, t: number, w: number, h: number, side = 0) {
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    if (renderer.domElement.width !== w || renderer.domElement.height !== h)
      renderer.setSize(w, h, false);
    const offset = t - s.cut / 100,
      id = side
        ? side === 1
          ? s.world
          : s.end
        : s.shot >= 10 && offset >= 0
          ? s.end
          : s.world;
    sets.forEach((v, i) => {
      v.group.visible = i === id;
    });
    car.visible = s.subject === 0;
    person.visible = s.subject === 1;
    product.visible = s.subject === 2;
    const travel =
      (s.subject === 0
        ? rate[s.speed]
        : s.subject === 1
          ? [0, 1.35, 3.8][s.speed]
          : 0) *
      t *
      s.duration;
    if (person.visible) pose(travel, s.speed);
    cloth.color.set(paints[s.color]);
    lacquer.color.set(paints[s.color]);
    shadow.scale.set(
      [2.5, 0.5, 0.82][s.subject],
      1,
      [1.22, 0.38, 0.8][s.subject],
    );
    shadow.position.x = s.subject === 2 ? 0 : -0.08;
    sets[id].along.position.x = -travel;
    sets[id].sky.visible = !s.clay;
    scene.background = new T.Color(0xe1e3e5);
    scene.overrideMaterial = s.clay ? clay : null;
    paint.color.set(paints[s.color]);
    wheels.forEach((v) => (v.rotation.z = -travel / 0.395));
    let { r, y, aim, angle, f } = cameraPose(s, t);
    if (s.subject !== 0) {
      r *= 0.83;
      y = 0.86 + (y - 0.8) * 0.83;
      aim = 0.86;
    }
    if (s.subject === 2) angle -= 0.74;

    camera.aspect = w / h;
    camera.fov =
      (2 *
        Math.atan(
          Math.tan((f * pi) / 360) * Math.max(1, 1.62 / camera.aspect),
        ) *
        180) /
      pi;
    camera.position.set(sin(angle) * r, y, cos(angle) * r);
    camera.lookAt(0, aim, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, 0, 0);
    const v = ctx.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.2,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.54,
    );
    v.addColorStop(0, "#0000");
    v.addColorStop(1, "#080c1a55");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
    if (s.shot >= 10 && !side)
      transition(ctx, s.shot, offset * s.duration, w, h, s.reverse);
    return canvas;
  }
  return { render, canvas };
}
export function transition(
  c: CanvasRenderingContext2D,
  shot: number,
  seconds: number,
  w: number,
  h: number,
  reverse: boolean,
) {
  const d = Math.max(0, Math.abs(seconds) - 1 / 48);
  if (shot === 10 && d < 0.6) {
    const x = w * (-0.14 + (reverse ? 1 : -1) * seconds * 2.55);
    const g = c.createLinearGradient(x, 0, x + w * 1.28, 0);
    [
      "#16182700",
      "#34323a",
      "#10111a",
      "#181822",
      "#39313a",
      "#16182700",
    ].forEach((a, i) => g.addColorStop([0, 0.021, 0.34, 0.79, 0.98, 1][i], a));
    c.fillStyle = g;
    c.fillRect(x, 0, w * 1.28, h);
  } else if (shot === 11 && d < 0.74) {
    const u = Math.max(0, (d - 0.1) / 0.64) ** 1.5,
      r = Math.hypot(w, h) * 0.67;
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
    g.addColorStop(0, "rgba(9,8,14," + Math.max(0, 1 - u * 10) + ")");
    g.addColorStop(u, "rgba(9,8,14," + Math.max(0, 1 - u ** 6) + ")");
    g.addColorStop(1, "rgba(9,8,14," + Math.max(0, 1 - u ** 6) + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else if (shot === 12 && d < 0.46) {
    c.fillStyle = "rgba(255,249,233," + (1 - d / 0.46) ** 2 + ")";
    c.fillRect(0, 0, w, h);
  }
}
