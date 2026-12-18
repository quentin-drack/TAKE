import { p, click, loc, save, open, run } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  await p.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = original;
      this.transaction.abort();
      throw Error("test disk full");
    };
  });
  await click("#s-new");
  await loc("#s-disk[data-state=error]").waitFor();
  assert.equal((await save()).items.length, 0);
  await click("#s-retryDisk");
  await loc("#s-disk[data-state=saved]").waitFor();
  await p.setInputFiles("#s-load", "examples/signal/02.take.json");
  await p.waitForFunction(
    () => document.querySelector("#s-count").innerText === "74",
  );
  await loc("#s-disk[data-state=saved]").waitFor();
  await p.reload();
  await loc("#desk[data-ready]").waitFor();
  assert.equal((await save()).items.length, 74);
  await click("#s-export");
  const { download } = await import("./browser.mjs");
  const path = await download("#s-movie");
  assert((await import("node:fs")).statSync(path).size > 50000);
});
