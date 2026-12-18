import { client, call, connect, synced } from "./bridge.mjs";
import { p, click, loc, wait, run } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  try {
    const { active: a } = await connect();
    const b = (await call("take_create", { name: "Second" })).shot;
    await synced();
    const c = (await call("take_create", { name: "Third" })).shot;
    await synced();
    await call("take_open", { shot: b });
    await synced();
    const row = (id) => loc('.cut-row[data-shot="' + id + '"]');
    const order = () =>
      loc(".cut-row.included").evaluateAll((rows) =>
        rows.map((r) => r.dataset.shot),
      );
    const state = () => call("take_list");
    await click("#live-cut");
    await p.waitForFunction(
      () => document.querySelectorAll(".cut-thumb[style]").length === 3,
    );
    await row(b).getByText("Archive", { exact: true }).click();
    await loc("#cut-reverse").waitFor();
    assert.equal((await state()).active, c);
    await click("#cut-reverse");
    await row(b).getByText("Archive", { exact: true }).waitFor();
    assert.equal((await state()).active, b);
    assert.deepEqual(await order(), [a, b, c]);
    await row(c).locator("[title=Up]").click();
    assert.deepEqual(await order(), [a, c, b]);
    await row(a).dragTo(row(c));
    assert.deepEqual(await order(), [c, a, b]);
    await click("#cut-apply");
    await loc("#cut-render:enabled").waitFor();
    await click("#cut-close");
    await synced();
    const { sequenceRevision: rev } = await state();
    const d = (await call("take_create", { name: "Excluded" })).shot;
    await call(
      "take_sequence",
      { action: "order", shots: [d, c, b, a], sequenceRevision: rev },
      true,
    );
    await call("take_sequence", { action: "order", shots: [d, c, b, a] }, true);
    const change = async (action, shots) =>
      call("take_sequence", {
        action,
        shots,
        sequenceRevision: (await state()).sequenceRevision,
      });
    await change("order", [d, c, b, a]);
    assert.deepEqual((await state()).cut, [c, a, b]);
    await change("archive", [a, b, c, d]);
    await wait(300);
    await click("#live-cut");
    await row(c).getByText("Restore", { exact: true }).click();
    await row(c).getByText("Archive", { exact: true }).waitFor();
    assert.deepEqual(await order(), []);
    await click("#cut-close");
    await synced();
    await change("restore", [a, b, d]);
    await synced();
    await call("take_edit", {
      shot: a,
      revision: 1,
      actions: [{ op: "settings", duration: 60 }],
    });
    await synced();
    await call("take_edit", {
      shot: c,
      revision: 1,
      actions: [{ op: "settings", duration: 60 }],
    });
    await synced();
    assert.match(
      await call("take_sequence", { action: "export", shots: [a, c] }, true),
      /100 s/,
    );
    await call("take_edit", {
      shot: a,
      revision: 2,
      actions: [{ op: "settings", duration: 5, ratio: "9:16" }],
    });
    await synced();
    assert.match(
      await call("take_sequence", { action: "export", shots: [a, b] }, true),
      /aspect ratio/i,
    );
    console.log(
      "Archive, undo, reorder, stale, all archived, restore, duration, ratio OK",
    );
  } finally {
    await client.close();
  }
});
