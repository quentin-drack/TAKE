import { p, click, loc, save, open, run, wait, dir } from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
await run(async () => {
  await open();
  const load = async (file) => {
    await p.setInputFiles("#s-load", file);
    await loc("#s-dialog").waitFor({ state: "hidden" });
    await wait(300);
  };
  await load("examples/signal/02.take.json");
  await click("#s-targetFind");
  assert.equal(await loc("#s-rename").inputValue(), "Kibo · scout");
  await loc("#s-kind").selectOption("rock");
  const pick = (n) => loc("[data-pick]").nth(n);
  await pick(0).click();
  await pick(1).click({ modifiers: ["Shift"] });
  await pick(2).click({ modifiers: ["Shift"] });
  await pick(2).click({ modifiers: ["Shift"] });
  assert.equal(await loc(".s-node.chosen").count(), 2);
  await click("#s-batchCopy");
  await click("#s-undo");
  assert.equal((await save()).target, "kibo");
  await click("#s-allFilter");
  await click('[data-pick="pilot"]');
  await click("#s-multi");
  await click('[data-pick="kibo"]');
  await click('[data-pick="stand0"]');
  await loc("#s-groupName").fill("Crew");
  await click("#s-makeGroup");
  await loc("#s-scrub").evaluate((e) => {
    e.value = 48;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const before = await save();
  assert.equal(before.groups[0].members.length, 3);
  await loc("#s-delta0").fill("1.5");
  await loc("#s-delta4").fill("90");
  await loc("#s-factor").fill("2");
  await click("#s-applyGroup");
  const after = await save();
  for (const id of before.groups[0].members) {
    const obj = after.items.find((o) => o.id === id);
    assert(obj.keys[48]);
    assert.deepEqual(
      obj.keys[0],
      before.items.find((o) => o.id === id).keys[0],
    );
  }
  assert.equal(after.items.find((o) => o.id === "stand0").keys[48].s[0], 2.54);
  await click("#s-undo");
  assert.deepEqual(await save(), before);
  await click("#s-redo");
  assert.deepEqual(await save(), after);
  await click("#s-batchCopy");
  let copied = await save();
  assert.equal(copied.groups.length, 2);
  assert(
    copied.groups[1].members.every(
      (id) => !copied.groups[0].members.includes(id),
    ),
  );
  await click("#s-batchHide");
  await click("#s-batchHide");
  await click("#s-undo");
  await click("#s-undo");
  await click("#s-undo");
  await click("#s-clearSel");
  const file = path.join(dir, "g.take.json");
  const dl = p.waitForEvent("download");
  await click("#s-save");
  await (await dl).saveAs(file);
  await click("#s-new");
  await load(file);
  const opened = await save();
  assert.deepEqual(opened.groups, after.groups);
  assert.deepEqual(
    opened.items.map((o) => o.keys),
    after.items.map((o) => o.keys),
  );
  await click("[data-group]");
  await click("#s-dissolve");
  const dissolved = await save();
  assert.equal(dissolved.groups.length, 0);
  assert.deepEqual(dissolved.items, opened.items);
  await click("#s-undo");
  await click("[data-group]");
  await loc("#s-groupName").fill("Pilot and drone");
  await click("#s-makeGroup");
  assert.equal((await save()).groups[0].name, "Pilot and drone");
  await loc("#s-filter").fill("Kibo");
  assert.equal(await loc("#s-batchDelete").count(), 0);
  await click("#s-showAll");
  p.once("dialog", (d) => d.dismiss());
  await click("#s-batchDelete");
  assert.equal((await save()).items.length, 74);
  p.once("dialog", (d) => d.accept());
  await click("#s-batchDelete");
  const deleted = await save();
  assert.equal(deleted.items.length, 71);
  assert.equal(deleted.target, "");
  await click("#s-undo");
  assert.equal((await save()).target, "kibo");
  await click("[data-group]");
  await p.keyboard.press("Escape");
  assert.equal(await loc(".s-node.chosen").count(), 0);
  console.log(
    "selection, group transforms, undo/redo, copies, GLB and pose preservation",
  );
});
