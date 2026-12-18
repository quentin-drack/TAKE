import {
  p,
  click,
  loc,
  save,
  open,
  run,
  wait,
  dir,
  download,
} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
await run(async () => {
  const traffic = [];
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) traffic.push(r.url());
  });
  await open();
  const files = [
    "First-contact.take.json",
    ...[1, 2, 3].flatMap((n) => [
      "examples/signal/0" + n + ".take.json",
      "examples/perfume/TAKE-" + n + ".take.json",
    ]),
  ];
  for (const file of files) {
    const scene = JSON.parse(await fs.readFile(file)).scene;
    await p.setInputFiles("#s-load", file);
    await p.waitForFunction(
      (n) => document.querySelector("#s-project").innerText.includes(n),
      scene.name,
    );
    await loc("#s-dialog").waitFor({ state: "hidden" });
    assert.equal(+(await loc("#s-count").innerText()), scene.items.length);
  }
  console.log("7 standalone scenes OK");
  await click("#s-new");
  let n = 0;
  for (const f of [
    ["tri.gltf", "tri.bin", "texture.png"],
    ["prism.obj"],
    ["triangle.stl"],
    ["triangle.fbx"],
    ["Kibo.glb"],
  ]) {
    await p.setInputFiles(
      "#s-files",
      f.map((s) =>
        s === "Kibo.glb" ? "examples/signal/" + s : "tests/fixtures/" + s,
      ),
    );
    await wait(340);
    if (await loc("#s-dialog").isVisible())
      throw Error(await loc("#s-dialog").innerText());
    assert.equal(+(await loc("#s-count").innerText()), ++n);
    console.log(f[0], "OK");
  }
  const animation = async () => {
    await loc("[data-pick]").first().click();
    assert.match(await loc("#s-clip").innerText(), /Lift/);
    await loc("#s-clip").selectOption("1");
  };
  await animation();
  const before = await save();
  await click("#s-clone");
  await click("#s-delete");
  await click("#s-undo");
  await click("#s-undo");
  assert.deepEqual((await save()).items, before.items);
  const file = path.join(dir, "roundtrip.take.json");
  await fs.copyFile(await download("#s-save"), file);
  await p.setInputFiles("#s-load", "examples/signal/02.take.json");
  await wait(460);
  await click("#s-new");
  await p.setInputFiles("#s-load", file);
  await wait(460);
  assert.equal((await save()).items[0].clip, 0);
  await animation();
  assert.equal((await save()).items.length, 5);
  await click("#s-export");
  assert((await fs.stat(await download("#s-still"))).size > 5000);
  assert.deepEqual(traffic, []);
  console.log("Offline roundtrip + PNG OK");
});
