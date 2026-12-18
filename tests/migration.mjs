import { env, client, call, connect } from "./bridge.mjs";
import { run, dir, p, click, loc, wait } from "./browser.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
await run(async () => {
  try {
    const shot = JSON.parse(await fs.readFile("First-contact.take.json"));
    const legacy = {
      active: "old",
      paused: false,
      shots: [{ id: "old", rev: 1, locked: false, data: shot }],
    };
    const db = path.join(dir, "sequence.json");
    await fs.writeFile(db, JSON.stringify(legacy));
    const list = await connect();
    assert.equal(list.sequenceRevision, 1);
    assert.equal(list.active, "old");
    const bak = (await fs.readdir(dir)).find((x) => x.endsWith(".bak"));
    assert.deepEqual(
      JSON.parse(await fs.readFile(path.join(dir, bak))),
      legacy,
    );
    await click("#live-cut");
    await p.setInputFiles("#cut-source", path.join(dir, bak));
    await click("#cut-yes");
    await p.waitForFunction(
      () => document.querySelector("#assistant select").options.length === 2,
    );
    assert.equal((await call("take_list")).shots.length, 2);
    const before = await call("take_list");
    await click("#live-cut");
    await p.setInputFiles("#cut-source", {
      name: "future.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"format":"take-sequence","version":900}'),
    });
    await p.waitForFunction(() =>
      document.querySelector("#cut-note").textContent.includes("Incompatible"),
    );
    assert.deepEqual((await call("take_list")).shots, before.shots);
    console.log(
      "0.4 migration, restoration, incompatible version rejection OK",
    );
  } finally {
    await client.close();
  }
});
