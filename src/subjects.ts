import * as T from "three";
import { box, batch } from "./car";
export function models() {
  const person = new T.Group(),
    product = new T.Group();
  const ink = new T.MeshPhongMaterial({ color: 0x182338 }),
    silver = new T.MeshPhongMaterial({ color: 0xebeff2 }),
    cloth = new T.MeshPhongMaterial(),
    lacquer = new T.MeshPhongMaterial({ shininess: 85, specular: 0xeeeecc }),
    band = new T.MeshPhongMaterial({ color: 0xe9be6b, shininess: 90 });
  function ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return new T.SphereGeometry(1, 20, 12).scale(w, h, d).translate(x, y, z);
  }
  function tube(r: number, r2: number, h: number, y: number, x = 0, z = 0) {
    return new T.CylinderGeometry(r, r2, h, 20).translate(x, y, z);
  }
  batch(
    person,
    [
      ball(0, 1.22, 0, 0.224, 0.36, 0.28),
      ball(0, 1.61, 0, 0.199, 0.204, 0.196),
      tube(0.18, 0.22, 0.28, 1.12),
    ],
    cloth,
  );
  batch(
    person,
    [
      ball(0.103, 1.636, 0, 0.128, 0.116, 0.18),
      box(-0.234, 1.21, 0, 0.14, 0.42, 0.32),
      ball(0, 0.99, 0, 0.164, 0.153, 0.211),
    ],
    ink,
  );
  batch(
    person,
    [tube(0.198, 0.19, 0.05, 1.463), box(-0.316, 1.31, 0, 0.04, 0.05, 0.22)],
    silver,
  );
  const legs: T.Group[] = [],
    knees: T.Group[] = [],
    arms: T.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group(),
      knee = new T.Group(),
      arm = new T.Group();
    person.add(leg, arm);
    leg.add(knee);
    leg.position.set(0, 0.958, side * 0.126);
    knee.position.y = -0.43;
    arm.position.set(0, 1.36, side * 0.279);
    batch(leg, [tube(0.105, 0.077, 0.435, -0.211)], ink);
    batch(
      knee,
      [
        ball(0, 0, 0, 0.087, 0.09, 0.087),
        tube(0.077, 0.059, 0.399, -0.2),
        box(0.047, -0.432, 0, 0.245, 0.11, 0.14),
      ],
      ink,
    );
    batch(knee, [box(0.052, -0.506, 0, 0.264, 0.04, 0.151)], silver);
    batch(
      arm,
      [
        ball(0, 0, 0, 0.103, 0.106, 0.096),
        tube(0.091, 0.072, 0.319, -0.15),
        ball(0, -0.29, 0, 0.073, 0.077, 0.073),
        tube(0.072, 0.067, 0.265, -0.129).rotateZ(0.47).translate(0, -0.29, 0),
      ],
      cloth,
    );
    batch(arm, [ball(0.13, -0.56, 0, 0.066, 0.094, 0.069)], ink);
    arms.push(arm);
    knees.push(knee);
    legs.push(leg);
  }
  // Rigid upper/lower limbs, opposite arm swings and a raised heel during recovery.
  function pose(distance: number, speed: number) {
    const phase = (distance * 2 * Math.PI) / (speed === 2 ? 2.45 : 1.55);
    const swing = [0, 0.44, 0.78][speed];
    for (let i = 0; i < 2; i++) {
      const a = phase + i * Math.PI;
      legs[i].rotation.z = swing * Math.sin(a);
      knees[i].rotation.z = -swing * 1.35 * Math.max(0, Math.cos(a));
      arms[i].rotation.z = -swing * Math.sin(a);
    }
    person.position.y = -0.002 - swing * 0.075 * Math.sin(phase) ** 2;
  }
  batch(
    product,
    [
      tube(0.72, 0.74, 0.15, 0.075),
      tube(0.678, 0.72, 0.035, 0.166),
      tube(0.18, 0.18, 0.08, 1.38),
    ],
    ink,
  );
  batch(
    product,
    [
      tube(0.504, 0.47, 0.99, 0.72),
      tube(0.26, 0.504, 0.14, 1.28),
      tube(0.47, 0.467, 0.04, 0.215),
    ],
    lacquer,
  );
  batch(
    product,
    [
      tube(0.493, 0.464, 0.042, 0.206),
      tube(0.219, 0.219, 0.12, 1.4),
      tube(0.274, 0.274, 0.035, 1.5),
      tube(0.511, 0.511, 0.15, 0.755),
    ],
    band,
  );
  batch(
    product,
    [tube(0.276, 0.276, 0.275, 1.65), tube(0.519, 0.519, 0.32, 0.753)],
    ink,
  );
  batch(
    product,
    [
      tube(0.522, 0.522, 0.012, 0.85),
      tube(0.522, 0.522, 0.012, 0.666),
      box(0, 0.75, 0.521, 0.076, 0.084, 0.013),
    ],
    band,
  );
  return { person, product, cloth, lacquer, pose, arms, legs, knees };
}
