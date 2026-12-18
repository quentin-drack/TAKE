import { p, run, click, loc, save, open, wait, browser } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  await click("#s-new");
  await click("[data-kind=car]");
  await loc("#s-disk[data-state=saved]").waitFor();
  await p.addInitScript(() => {
    const d = Object.getOwnPropertyDescriptor(
      IDBTransaction.prototype,
      "oncomplete",
    );
    Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
      ...d,
      set(cb) {
        if (this.mode === "readonly")
          d.set.call(this, (e) => {
            window.finishRead = () => cb(e);
          });
        else d.set.call(this, cb);
      },
    });
  });
  await p.reload();
  await p.waitForFunction(() => window.finishRead !== undefined);
  await click("#s-new");
  for (let i = 0; i < 3; i++) await click("[data-kind=tree]");
  await p.evaluate(() => {
    window.finishRead();
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await loc("#desk[data-ready]").waitFor();
  assert.equal((await save()).items.length, 3);
  await click("[data-pane=cam]");
  const path = (await save()).path;
  for (let i = 0; i < path.length; i++) {
    await loc("#s-point").selectOption(String(i));
    const y = loc('[data-vector=path][data-axis="1"]');
    await y.fill(String(i + 1));
    await y.blur();
  }
  assert.deepEqual(
    (await save()).path.map((v) => v[1]),
    path.map((_, i) => i + 1),
  );
  const tab = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await tab.goto(p.url());
  await tab.locator("#s-new").tap();
  await tab.locator("[data-kind=car]").tap();
  await tab.locator("[data-kind=tree]").tap();
  await tab.locator("#s-clearSel").tap();
  await tab.locator("#s-multi").tap();
  for (const x of await tab.locator("[data-pick]").all()) await x.tap();
  assert.equal(await tab.locator(".s-node.chosen").count(), 2);
  await tab.locator("#s-makeGroup").tap();
  assert.equal(await tab.locator("[data-group]").count(), 1);
  console.log(
    "Late storage, rapid edits, all camera coordinates and emulated taps OK",
  );
});
