import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return new T.BoxGeometry(w, h, d).translate(x, y, z);
}
export function batch(
  parent: T.Object3D,
  parts: T.BufferGeometry[],
  material: T.Material,
) {
  const geom = mergeGeometries(
    parts.map((g) => {
      const b = g.index ? g.toNonIndexed() : g;
      b.deleteAttribute("uv");
      return b;
    }),
  );
  const obj = new T.Mesh(geom, material);
  parent.add(obj);
  return obj;
}
export function quad(a: number[], b: number[], c: number[], d: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([...a, ...b, ...c, ...c, ...d, ...a], 3),
  );
  g.computeVertexNormals();
  return g;
}
export function makeCar() {
  const car = new T.Group(),
    wheels: T.Group[] = [];
  const paint = new T.MeshPhongMaterial({
    color: 0xff4515,
    shininess: 30,
    specular: 0x966d50,
    side: T.DoubleSide,
  });
  const black = new T.MeshPhongMaterial({
      color: 0x151720,
      side: T.DoubleSide,
    }),
    chrome = new T.MeshPhongMaterial({ color: 0xc2bbb0, shininess: 55 }),
    rim = new T.MeshPhongMaterial({ color: 0xc38d46, shininess: 40 });
  const glass = new T.MeshPhongMaterial({
    color: 0x132c40,
    specular: 0x8dbdd5,
    shininess: 12,
    side: T.DoubleSide,
  });
  const body: T.BufferGeometry[] = [],
    windows: T.BufferGeometry[] = [],
    trim: T.BufferGeometry[] = [],
    silver: T.BufferGeometry[] = [],
    lights: T.BufferGeometry[] = [],
    tail: T.BufferGeometry[] = [];
  // Longitudinal sections, from rear deck to nose.
  const profile = [
    [-2.2, 0.88, 0.79, 0.79, 0.76],
    [-2, 0.99, 0.87, 0.82, 0.8],
    [-1.42, 1.02, 0.92, 0.82, 0.88],
    [-0.61, 0.97, 1.37, 0.68, 0.85],
    [0.12, 0.96, 1.39, 0.67, 0.84],
    [0.38, 0.96, 1.32, 0.68, 0.83],
    [1.08, 1, 0.84, 0.83, 0.8],
    [1.5, 1.01, 0.8, 0.82, 0.76],
    [2.12, 0.92, 0.63, 0.79, 0.62],
    [2.19, 0.88, 0.52, 0.78, 0.51],
  ];
  function ring([x, w, h, k, b]: number[], side: number) {
    return [
      [x, 0.18, 0],
      [x, 0.18, side * (w - 0.11)],
      [x, 0.35, side * w],
      [x, b - 0.08, side * w],
      [x, b, side * (w - 0.07)],
      [x, h, side * k],
      [x, h + 0.036, 0],
    ];
  }
  for (const side of [-1, 1]) {
    for (let i = 1; i < profile.length; i++) {
      const a = ring(profile[i - 1], side),
        b = ring(profile[i], side);
      for (let j = 0; j < 6; j++) {
        const pane =
          (j === 4 && i >= 3 && i <= 6) || (j === 5 && (i === 6 || i === 3));
        (pane ? windows : body).push(quad(a[j], b[j], b[j + 1], a[j + 1]));
      }
    }
    for (const x of [-1.4, 1.4]) {
      const wheel = new T.Group();
      wheel.position.set(x, 0.39, side * 0.964);
      car.add(wheel);
      wheels.push(wheel);
      const disc = (r: number, w: number, off: number) =>
        new T.CylinderGeometry(r, r, w, 36)
          .rotateX(Math.PI / 2)
          .translate(0, 0, off * side);
      batch(
        wheel,
        [disc(0.395, 0.23, 0)],
        new T.MeshStandardMaterial({ color: 0x12141a }),
      );
      batch(wheel, [disc(0.295, 0.025, 0.12)], chrome);
      batch(wheel, [disc(0.26, 0.03, 0.13)], black);
      batch(
        wheel,
        [
          disc(0.077, 0.035, 0.16),
          ...Array.from({ length: 12 }, (_, k) =>
            box(0, 0.15, side * 0.155, 0.035, 0.23, 0.022).rotateZ(
              (k * Math.PI) / 6,
            ),
          ),
        ],
        rim,
      );
      trim.push(
        new T.TorusGeometry(0.426, 0.04, 6, 30, Math.PI).translate(
          x,
          0.385,
          side * 1.022,
        ),
      );
    }
    body.push(
      box(-0.52, 1.11, side * 0.795, 0.066, 0.54, 0.055)
        .translate(0, -1.11, -side * 0.795)
        .rotateX(-side * 0.43)
        .translate(0, 1.11, side * 0.795),
      box(0.71, 0.93, side * 1.04, 0.22, 0.11, 0.21),
      box(0.66, 0.88, side * 0.97, 0.1, 0.09, 0.16),
    );
    trim.push(
      box(0, 0.24, side * 0.99, 1.96, 0.1, 0.085),
      box(-0.3, 0.73, side * 0.967, 0.24, 0.036, 0.035),
      box(0, 0.85, side * 0.91, 1.8, 0.035, 0.025),
      box(-1.86, 0.97, side * 0.61, 0.07, 0.29, 0.05),
    );
    lights.push(
      box(2.13, 0.575, side * 0.64, 0.075, 0.132, 0.43),
      box(2.2, 0.315, side * 0.63, 0.04, 0.055, 0.32),
    );
    tail.push(box(-2.217, 0.62, side * 0.59, 0.035, 0.135, 0.55));
    silver.push(
      new T.CylinderGeometry(0.062, 0.062, 0.27, 12)
        .rotateZ(Math.PI / 2)
        .translate(-2.17, 0.23, side * 0.63),
    );
  }
  body.push(
    box(-2.17, 0.48, 0, 0.07, 0.58, 1.79),
    box(2.12, 0.362, 0, 0.13, 0.31, 1.78),
    box(-1.9, 1.114, 0, 0.29, 0.057, 1.97),
  );
  trim.push(
    box(2.19, 0.22, 0, 0.18, 0.09, 1.89),
    box(-2.18, 0.295, 0, 0.18, 0.11, 1.84),
    box(2.19, 0.412, 0, 0.04, 0.21, 0.79),
    box(-2.21, 0.61, 0, 0.03, 0.19, 1.77),
  );
  for (let i = 0; i < 5; i++)
    trim.push(box(-1.52 - i * 0.08, 0.92 - i * 0.011, 0, 0.041, 0.018, 1.22));
  silver.push(box(-2.237, 0.51, 0, 0.012, 0.135, 0.41));
  batch(car, body, paint);
  batch(car, trim, black);
  batch(car, windows, glass);
  batch(car, silver, chrome);
  batch(car, lights, new T.MeshBasicMaterial({ color: 0xfffbd1 }));
  batch(car, tail, new T.MeshBasicMaterial({ color: 0xff2020 }));
  return { car, paint, wheels };
}
