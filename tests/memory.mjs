import { p, wait, run, open, loc } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  const cdp = await p.context().newCDPSession(p);
  const samples = [];
  for (let i = 0; i < 81; i++) {
    const id = "0" + ((i % 2) + 1);
    await p.setInputFiles("#s-load", "examples/signal/" + id + ".take.json");
    await p.waitForFunction(
      (n) => document.querySelector("#s-project").innerText.includes(n),
      id + " ·",
    );
    await wait(85);
    if (i % 10 === 0) {
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize, backingStorageSize } = await cdp.send(
        "Runtime.getHeapUsage",
      );
      const media = await loc("#desk").getAttribute("data-resources");
      console.log(
        "opened",
        i + 1,
        Math.round(usedSize / 1048576),
        Math.round(backingStorageSize / 1048576),
        media,
      );
      samples.push(usedSize);
      assert.equal(media, "1");
    }
  }
  assert(samples.at(-1) - samples.at(-3) < 10 * 1048576);
});
