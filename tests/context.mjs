import { p, run, click, loc, save, open, wait, download } from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
await run(async () => {
  await open();
  await p.setInputFiles("#s-load", "examples/signal/02.take.json");
  await p.waitForFunction(
    () => document.querySelector("#s-count").innerText === "74",
  );
  await click("#s-camera");
  const before = await save();
  const files = [];
  p.on("download", (d) => files.push(d.suggestedFilename()));
  await click("#s-export");
  await p.evaluate(() => {
    const canvas = document.querySelector(".stageGL"),
      gl = canvas.getContext("webgl2");
    const ext = gl.getExtension("WEBGL_lose_context");
    if (!ext) throw Error("WEBGL_lose_context unavailable");
    window.wake = () => ext.restoreContext();
    canvas.addEventListener("webglcontextrestored", () => (window.woke = true));
    const note = document.querySelector("#s-percent");
    const observer = new MutationObserver(() => {
      if (parseFloat(document.querySelector("#s-percent")?.textContent) > 5) {
        observer.disconnect();
        window.dropped = true;
        ext.loseContext();
      }
    });
    observer.observe(document.querySelector("#s-dialog"), {
      subtree: true,
      childList: true,
    });
  });
  await click("#s-movie");
  await p.waitForFunction(() => window.dropped);
  await p.waitForFunction(
    () =>
      !document.querySelector("#s-dialog").open ||
      document.querySelector("#s-dialog").innerText.includes("interrupted"),
  );
  await wait(300);
  console.log("Download after loss", files);
  assert.equal(files.length, 0, "Unexpected video download after context loss");
  assert.match(await loc("#s-dialog").innerText(), /Graphics/);
  await click("#s-close");
  await p.evaluate(() => window.wake());
  await p.waitForFunction(() => window.woke);
  await wait(300);
  assert.deepEqual(await save(), before);
  await click("#s-export");
  const mp4 = await download("#s-movie");
  assert((await fs.stat(mp4)).size > 50000);
  console.log(
    "WebGL reset at 5%, no corrupt download, scene intact and export resumed",
  );
});
