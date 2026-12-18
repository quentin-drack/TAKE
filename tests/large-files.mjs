import { p, dir, loc, click, run, save } from "./browser.mjs";
import { client, call, connect, synced } from "./bridge.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
await run(async () => {
  try {
    p.setDefaultTimeout(45000);
    const { active } = await connect();
    const before = await save();
    await synced();
    const pack = JSON.parse(await fs.readFile("examples/signal/02.take.json"));
    const source = pack.scene.items.find((o) => o.id === "kibo"),
      file = pack.assets[source.asset][0];
    const filePath = path.join(dir, "dense.take.json");
    const sample = async (n) => {
      const items = Array.from({ length: n }, (_, i) => ({
        ...source,
        id: "m" + i,
        asset: "a" + i,
      }));
      const assets = Object.fromEntries(
        items.map(({ asset }) => [asset, [{ ...file, name: asset + ".glb" }]]),
      );
      const json = JSON.stringify({
        scene: { ...pack.scene, name: "Convoy", target: "m0", items },
        assets,
      });
      console.log(n, "models", Buffer.byteLength(json), "bytes");
      await fs.writeFile(filePath, json);
      await p.setInputFiles("#s-load", filePath);
    };
    await sample(106);
    await p.waitForFunction(
      () =>
        document.querySelector("#s-dialog").innerText.includes("128 MiB") ||
        document
          .querySelector("#assistant output")
          .innerText.includes("failed"),
    );
    assert.equal((await call("take_list")).shots[0].revision, 1);
    assert.equal(
      await loc("#s-count").innerText(),
      String(before.items.length),
      "Oversize import replaced the active shot",
    );
    await click("#s-close");
    assert.deepEqual(await save(), before);
    await sample(102);
    await p.waitForFunction(
      () => document.querySelector("#s-count").innerText === "102",
    );
    await synced();
    assert.equal((await call("take_list")).shots[0].revision, 2);
    assert.equal((await call("take_list")).active, active);
    await click("#s-undo");
    await p.waitForFunction(
      () => document.querySelector("#s-count").innerText === "5",
    );
    await synced();
    assert.deepEqual(await save(), before);
    await click("#s-redo");
    await p.waitForFunction(
      () => document.querySelector("#s-count").innerText === "102",
    );
    await synced();
    const result = await call("take_export", {
      shot: active,
      format: "project",
    });
    assert((await fs.stat(result.path)).size > 124 * 1024 * 1024);
    await click("#live-cut");
    await loc(".cut-thumb[style]").first().waitFor();
    console.log("Preview of a single shot above the movie limit OK");
    console.log(
      "Invalid import refused without mutation. Valid near-limit project, undo/redo and export OK",
    );
  } finally {
    await client.close();
  }
});
