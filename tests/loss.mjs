import { p, click, loc, save, open, wait, run } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  const old = (await loc("#s-disk").count()) === 0;
  const settled = () =>
    old ? wait(750) : p.waitForSelector("#s-disk[data-state=saved]");
  await click("#s-new");
  await settled();
  await click("[data-kind=car]");
  // Dismissing a beforeunload dialog cancels navigation. Do not wait for a
  // canceled reload to time out, or limit real page loads to a fixed 1.5 s.
  let warned = false;
  const dismissed = new Promise((resolve) => {
    p.once("dialog", async (d) => {
      warned = d.type() === "beforeunload";
      await d.dismiss();
      if (warned) resolve();
    });
  });
  await Promise.race([
    dismissed,
    p.reload({ waitUntil: "commit" }).catch((e) => {
      if (!warned) throw e;
      return dismissed;
    }),
  ]);
  if (warned) {
    await settled();
    await p.reload();
  }
  if (old) await wait(700);
  else await p.waitForSelector("#desk[data-ready]");
  const count = await loc("#s-count").innerText();
  console.log("after reload", count, "warned", warned);
  await click("#s-new");
  await click("[data-kind=car]");
  await settled();
  await p.reload();
  if (old) await wait(700);
  else await p.waitForSelector("#desk[data-ready]");
  assert.equal(await loc("#s-count").innerText(), "1");
  await loc("#s-scrub").press("ArrowRight");
  const x = loc('[data-pose=p][data-axis="0"]');
  await x.fill("5");
  await x.blur();
  const before = await save();
  assert.equal(before.items[0].keys[1].p[0], 5);
  await click("[data-pane=cam]");
  await loc("[data-range=duration]").press("Home");
  if (!old) await click("#s-close");
  const after = await save();
  console.log(
    "frames after reduction",
    Object.keys(after.items[0].keys),
    "x0",
    after.items[0].keys[0].p[0],
  );
  assert.deepEqual(
    [
      count,
      after.duration,
      Object.keys(after.items[0].keys),
      after.items[0].keys[0].p[0],
    ],
    ["1", 6, ["0", "1"], 0],
  );
});
