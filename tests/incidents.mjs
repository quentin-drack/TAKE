import { p, dir, loc, click, run, wait } from "./browser.mjs";
import { client, call, connect, synced } from "./bridge.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
await run(async () => {
  try {
    await p.addInitScript(() => {
      const original = window.WebSocket;
      let dropped = false;
      window.WebSocket = class extends original {
        constructor(...args) {
          super(...args);
          this.addEventListener("message", (e) => {
            if (!dropped && JSON.parse(e.data).type === "saved") {
              dropped = true;
              e.stopImmediatePropagation();
              this.close(1000);
            }
          });
        }
      };
      window.showSaveFilePicker = async () => {
        throw new DOMException("Denied", "NotAllowedError");
      };
    });
    const { active } = await connect();
    await click("[data-kind=car]");
    await loc("#s-claude:not(.connected)").waitFor();
    await loc("#s-claude.connected").waitFor({ timeout: 11000 });
    await synced();
    const check = await call("take_list");
    assert.equal(check.active, active);
    assert.equal(check.shots[0].revision, 2);
    assert.equal(check.shots[0].objects, 6);
    assert.equal(check.shots.length, 1);
    await click("#live-cut");
    await click("#cut-backup");
    await click("#cut-disk");
    await p.waitForFunction(() =>
      document
        .querySelector("#cut-note")
        .textContent.includes("Write denied"),
    );
    await click("#cut-no");
    const file = "examples/signal/Signal.take-sequence.json";
    const old = await fs.readFile(path.join(dir, "sequence.json"));
    const tmp = path.join(dir, "sequence.json.tmp");
    await fs.mkdir(tmp);
    await p.setInputFiles("#cut-source", file);
    await click("#cut-yes");
    await p.waitForFunction(() =>
      document.querySelector("#s-toast").textContent.includes("EISDIR"),
    );
    assert.deepEqual(await fs.readFile(path.join(dir, "sequence.json")), old);
    await fs.rmdir(tmp);
    await click("#live-pause");
    await wait(250);
    await click("#live-cut");
    await p.setInputFiles("#cut-source", file);
    await click("#cut-yes");
    await p.waitForFunction(
      () => document.querySelector("#assistant select").options.length === 6,
    );
    assert.equal((await call("take_list")).paused, true);
    await click("#live-pause");
    await wait(230);
    const restored = await call("take_list");
    assert.equal(restored.shots.length, 6);
    assert.equal(restored.cut.length, 3);
    console.log(
      "Lost receipt, save picker rejection, interrupted write, recovery in pause OK",
    );
  } finally {
    await client.close();
  }
});
