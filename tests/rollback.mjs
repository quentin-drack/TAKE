import { p, dir, click, run, wait, loc, download } from "./browser.mjs";
import { client, call, env, connect } from "./bridge.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve } from "node:path";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const legacy = process.env.TAKE_LEGACY;
const previous = new Client({ name: "Rollback", version: "1" });
await run(async () => {
  try {
    assert(legacy, "Set TAKE_LEGACY to an extracted 0.4 directory");
    const file = resolve(dir, "sequence.json");
    const data = JSON.parse(await fs.readFile("examples/signal/02.take.json"));
    const legacyBoard = {
      active: "old",
      paused: false,
      shots: [{ id: "old", rev: 1, locked: false, data }],
    };
    await fs.writeFile(file, JSON.stringify(legacyBoard));
    await connect();
    await call("take_edit", {
      shot: "old",
      revision: 1,
      actions: [
        { op: "group", id: "duo", name: "Duo", members: ["rock0", "rock1"] },
      ],
    });
    await wait(300);
    const group = (
      await call("take_export", { shot: "old", format: "project" })
    ).path;
    const backup = (await fs.readdir(dir)).find((f) => f.endsWith(".bak"));
    await p.goto("about:blank");
    await client.close();
    const reverted = resolve(dir, "restored-04");
    await fs.mkdir(reverted);
    await fs.copyFile(resolve(dir, backup), resolve(reverted, "sequence.json"));
    await previous.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [resolve(legacy, "mcp/server.cjs")],
        env: {
          ...env,
          TAKE_HOME: reverted,
          TAKE_PORT: String(+env.TAKE_PORT + 1),
        },
      }),
    );
    async function rpc(name, args = {}) {
      const result = await previous.callTool({ name, arguments: args });
      assert(!result.isError, result.content[0].text.slice(0, 120));
      return result.content;
    }
    const { studio, shots } = JSON.parse((await rpc("take_list"))[0].text);
    assert.equal(shots[0].revision, 1);
    await p.goto(studio);
    await loc("#s-claude.connected").waitFor();
    await rpc("take_open");
    const imgs = await rpc("take_preview", { frames: [0, 48, 95] });
    assert.equal(imgs.length, 4);
    assert(imgs.slice(1).every((x) => x.data.length > 5000));
    const saved = JSON.parse(
      (await rpc("take_export", { format: "project" }))[0].text,
    );
    assert.deepEqual(JSON.parse(await fs.readFile(saved.path)), data);
    console.log("0.4 backup and real preview OK");
    await click("#live-new");
    await wait(400);
    await p.setInputFiles("#s-load", group);
    await wait(700);
    const again = JSON.parse(await fs.readFile(await download("#s-save")));
    assert.deepEqual(
      again.scene.groups,
      JSON.parse(await fs.readFile(group)).scene.groups,
    );
    assert.equal(again.scene.items.length, 74);
    console.log("0.5 group preserved through 0.4 standalone scene export");
  } finally {
    await client.close();
    await previous.close();
  }
});
