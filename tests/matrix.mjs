import { call, client, connect, synced } from "./bridge.mjs";
import { click, run, wait, dir, p, loc, save } from "./browser.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
await run(async () => {
  try {
    await connect();
    const { shot } = await call("take_create", { name: "Retime" });
    await synced();
    const video = "short.mp4";
    await fs.copyFile(
      "tests/fixtures/" + video,
      path.join(dir, "imports", video),
    );
    await call("take_edit", {
      shot,
      revision: 1,
      actions: [
        { op: "add", kind: "car", id: "a" },
        { op: "key", id: "a", frame: 1, position: [5, 0, 0] },
      ],
    });
    await synced();
    const before = await save();
    await p.setInputFiles("#s-video", "tests/fixtures/" + video);
    await p.waitForFunction(() =>
      document.querySelector("#s-dialog").innerText.includes("overlap"),
    );
    await click("#s-close");
    await synced();
    assert.deepEqual(await save(), before);
    const idle = async () => {
      for (let i = 0; i < 60; i++) {
        if (!(await call("take_list")).editing) return;
        await wait(40);
      }
      throw Error("Still editing");
    };
    await idle();
    const track = { shot, revision: 2, video };
    assert.match(await call("take_track", track, true), /overlap/);
    assert.equal((await call("take_inspect", { shot })).revision, 2);
    const duration = async (n) =>
      loc("[data-range=duration]").evaluate((el, n) => {
        el.value = n;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, n);
    await click("[data-pane=cam]");
    await duration(3);
    await synced();
    const manual = await save();
    await click("#s-undo");
    await synced();
    await duration(6);
    await wait(150);
    assert.deepEqual(await save(), before);
    assert(await loc("#s-redo").isEnabled());
    await idle();
    await call("take_edit", {
      shot,
      revision: 4,
      actions: [{ op: "settings", duration: 3 }],
    });
    await synced();
    assert.deepEqual(await save(), manual);
    const base = { shot, revision: 5 };
    const suite = {
      take_inspect: { shot },
      take_play: { shot, frame: 0 },
      take_preview: { shot, frames: [0] },
      take_export: { shot, format: "project" },
      take_create: { duplicate: shot, name: "B" },
      take_track: { ...base, video },
      take_edit: { ...base, actions: [{ op: "settings", name: "A" }] },
      take_restore: base,
      take_sequence: { action: "export", shots: [shot] },
    };
    await click("#live-lock");
    await wait(140);
    for (const name of ["take_edit", "take_track", "take_restore"])
      assert.match(await call(name, suite[name], true), /locked/);
    await call("take_preview", suite.take_preview);
    const one = await call("take_export", suite.take_export);
    const two = await call("take_export", suite.take_export);
    assert.notEqual(one.path, two.path);
    assert.deepEqual(await fs.readFile(one.path), await fs.readFile(two.path));
    const movie = await call("take_sequence", suite.take_sequence);
    assert.equal(movie.seconds, 3);
    if (process.env.TAKE_EVIDENCE)
      await fs.copyFile(
        movie.path,
        path.resolve(process.env.TAKE_EVIDENCE, "mcp.mp4"),
      );
    await click("#live-pause");
    await wait(180);
    assert.deepEqual(Object.keys(await call("take_list")).sort(), [
      "paused",
      "studio",
    ]);
    assert((await call("take_open")).paused);
    for (const [tool, args] of Object.entries({
      ...suite,
      take_open: { shot },
    }))
      assert.match(await call(tool, args, true), /paused/);
    await click("#live-pause");
    await wait(160);
    const alt = await call("take_create", suite.take_create);
    await synced();
    await call("take_edit", {
      shot: alt.shot,
      revision: 1,
      actions: [{ op: "settings", name: "Copy" }],
    });
    assert.equal((await call("take_inspect", { shot })).revision, 5);
    console.log(
      "Real tracking collision, matching retime, no overwrite, protected export and pause matrix OK",
    );
  } finally {
    await client.close();
  }
});
