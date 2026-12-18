import { p, dir, loc, click, run, wait } from "./browser.mjs";
import { client, connect, call, synced } from "./bridge.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const N = 5000,
  side = 71;
const pack = JSON.parse(await fs.readFile("examples/signal/02.take.json"));
const stone = pack.scene.items.find((o) => o.id === "rock0"),
  drone = pack.scene.items.find((o) => o.id === "kibo");
const items = Array.from({ length: N }, (_, i) => {
  const actor = i % 50 ? stone : drone;
  const o = { ...actor, id: "item" + i, keys: {} };
  for (let frame = 0; frame <= 24; frame += 8)
    o.keys[frame] = {
      ...actor.keys[0],
      p: [
        (i % side) * 2 - 70,
        i % 50 ? 0.4 : 1 + frame / 12,
        Math.floor(i / side) * 2 - 70,
      ],
      r: [0, (i + frame) % 360, 0],
    };
  return o;
});
Object.assign(pack.scene, {
  items,
  target: "item2500",
  name: "Crowd",
  duration: 1,
  env: 0,
  path: [
    [14, 7, 18],
    [0, 9, 20],
    [-14, 7, 18],
  ],
});
await run(async () => {
  try {
    p.setDefaultTimeout(40000);
    await connect();
    const project = "Crowd.take.json";
    await fs.writeFile(
      path.join(dir, "imports", project),
      JSON.stringify(pack),
    );
    const { shot } = await call("take_create", { name: "Crowd", project });
    await call("take_open", { shot });
    await synced();
    const inspect = async () =>
      JSON.parse(
        await fs.readFile(
          (await call("take_export", { shot, format: "project" })).path,
        ),
      );
    assert.equal((await inspect()).scene.items.length, N);
    console.log("connected", N);
    let rev = 1;
    const edit = async (actions) => {
      const r = await call("take_edit", { shot, revision: rev, actions });
      assert.equal(r.revision, ++rev);
      await synced();
    };
    await edit([{ op: "camera", fov: 48 }]);
    await edit([
      {
        op: "group",
        id: "large",
        name: "Swarm",
        members: items.filter((i) => i.kind === "asset").map((i) => i.id),
      },
      { op: "transform_group", id: "large", frame: 8, offset: [0, 1.5, 0] },
    ]);
    await call(
      "take_edit",
      {
        shot,
        revision: rev,
        actions: [{ op: "add", id: "extra", kind: "cube" }],
      },
      true,
    );
    console.log("group and ceiling checked");
    for (let i = 0; i < 20; i++)
      await edit([{ op: "key", id: "item12", frame: 8, position: [i, 1, 1] }]);
    for (const direction of ["undo", "redo"]) {
      for (let i = 0; i < 16; i++) {
        const r = await call("take_restore", {
          shot,
          revision: rev,
          direction,
        });
        assert.equal(r.revision, ++rev);
        await synced();
      }
      await call("take_restore", { shot, revision: rev, direction }, true);
      const x = (await inspect()).scene.items[12].keys[8].p[0];
      assert.equal(x, direction === "undo" ? 3 : 19);
      console.log(direction, "complete", x);
    }
    await call("take_play", { shot, frame: 8, view: "camera" });
    await call("take_preview", { shot, frames: [0, 8, 23] });
    await p.evaluate(() => {
      for (let i = 0; i < 12; i++)
        document.querySelector('[data-hide="item' + i + '"]').click();
    });
    await synced();
    const current = await inspect();
    assert(current.scene.items.slice(0, 12).every((o) => o.hidden));
    assert.equal(current.scene.items[2500].keys[8].p[1], 1 + 8 / 12 + 1.5);
    assert.equal(current.scene.fov, 48);
    assert.equal(current.scene.target, "item2500");
    const movie = await call("take_sequence", {
      action: "export",
      resolution: "1080",
      shots: [shot],
    });
    assert((await fs.stat(movie.path)).size > 50000);
    if (process.env.TAKE_EVIDENCE)
      await fs.copyFile(
        movie.path,
        path.resolve(process.env.TAKE_EVIDENCE, "large.mp4"),
      );
    const b = JSON.parse(await fs.readFile(path.join(dir, "sequence.json")));
    assert.deepEqual(b.shots.find((x) => x.id === shot).data, current);
    console.log(
      "Full HD, 5000 objects, 20000 keys, 100 models, persisted changes OK",
    );
  } finally {
    await client.close();
  }
});
