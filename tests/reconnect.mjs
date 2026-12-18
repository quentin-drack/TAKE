import { client, call, connect, synced } from "./bridge.mjs";
import { p, loc, click, run, wait } from "./browser.mjs";
import assert from "node:assert/strict";
await run(async () => {
  try {
    await p.addInitScript(() => {
      const Socket = window.WebSocket;
      window.WebSocket = class extends Socket {
        constructor(...args) {
          super(...args);
          window.dropTestLink = () => this.close(1000);
        }
      };
    });
    const { active } = await connect();
    await p.evaluate(() => window.dropTestLink());
    await loc("#s-claude:not(.connected)").waitFor();
    await click("[data-kind=car]");
    await call("take_edit", {
      shot: active,
      revision: 1,
      actions: [{ op: "settings", name: "Remote version" }],
    });
    await p.waitForFunction(
      () => document.querySelector("#assistant select").options.length === 2,
      null,
      { timeout: 13000 },
    );
    await synced();
    const a = await call("take_list");
    assert(
      a.shots.some((s) => s.name === "Remote version" && s.objects === 5),
    );
    assert(
      a.shots.some((s) => s.name.includes("correction") && s.objects === 6),
    );
    console.log("Offline edit and concurrent variant preserved");
  } finally {
    await client.close();
  }
});
