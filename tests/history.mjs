import { p, loc, click, run, open, save } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  await click("#s-new");
  await click("[data-kind=car]");
  await loc("#s-scrub").press("ArrowRight");
  const result = await p.evaluate(() => {
    const field = () => document.querySelector('[data-pose=p][data-axis="0"]');
    const set = (n) => {
      const x = field();
      x.value = String(n);
      x.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const walk = (id) => {
      const b = document.querySelector("#s-" + id);
      const values = [];
      while (!b.disabled && values.length < 80) {
        b.click();
        values.push(Number(field().value));
      }
      return values;
    };
    for (let n = 1; n <= 70; n++) set(n);
    const undo = walk("undo"),
      redo = walk("redo");
    document.querySelector("#s-unkey").click();
    const removed = document.querySelector("#s-unkey").disabled;
    document.querySelector("#s-undo").click();
    const restored = Number(field().value);
    document.querySelector("#s-redo").click();
    const again = document.querySelector("#s-unkey").disabled;
    document.querySelector("#s-undo").click();
    set(42);
    return {
      undo,
      redo,
      removed,
      restored,
      again,
      branched: document.querySelector("#s-redo").disabled,
    };
  });
  assert.deepEqual(
    result.undo,
    Array.from({ length: 55 }, (_, i) => 69 - i),
  );
  assert.deepEqual(
    result.redo,
    Array.from({ length: 55 }, (_, i) => 16 + i),
  );
  assert(result.removed && result.again && result.restored === 70);
  assert(result.branched, "Redo button still enabled after a new pose edit");
  await loc("#s-disk[data-state=saved]").waitFor();
  await p.reload();
  await loc("#desk[data-ready]").waitFor();
  const { items } = await save();
  assert.equal(items[0].keys[1].p[0], 42);
  assert.equal(items[0].keys[0].p[0], 0);
  console.log(
    "55 pose undos + 55 redos, remove, restore, branch and reload OK",
  );
});
