import { client, call, connect, synced } from "./bridge.mjs";
import { p, loc, click, run, wait, dir } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  try {
    const { active: shot } = await connect();
    await click("#s-claude");
    assert((await loc("#ai-panel").innerText()).includes(dir));
    await click("#ai-panel form button");
    await wait(150);
    await call("take_edit", {
      shot,
      revision: 1,
      actions: [{ op: "settings", name: "A" }],
    });
    await synced();
    await click("#live-lock");
    await wait(200);
    await call(
      "take_edit",
      { shot, revision: 2, actions: [{ op: "settings", name: "B" }] },
      true,
    );
    await click("[data-kind=car]");
    await synced();
    let inspect = async () => call("take_inspect", { shot });
    assert.equal((await inspect()).objects.length, 6);
    await click("#s-undo");
    await synced();
    assert.equal((await inspect()).objects.length, 5);
    await click("#s-redo");
    await synced();
    assert.equal((await inspect()).objects.length, 6);
    const other = await call("take_create", { name: "Shot B" });
    await synced();
    await call("take_edit", {
      shot: other.shot,
      revision: 1,
      actions: [{ op: "settings", duration: 3 }],
    });
    await synced();
    await click("#live-pause");
    await wait(140);
    await call("take_preview", {}, true);
    await click("[data-kind=tree]");
    await synced();
    await click("#live-pause");
    await wait(220);
    assert.equal((await call("take_inspect")).objects.length, 1);
    await call("take_open", { shot });
    await synced();
    assert.equal((await inspect()).objects.length, 6);
    console.log("manual + AI, lock, pause, recovery and history OK");
  } finally {
    await client.close();
  }
});
