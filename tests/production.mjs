import { client, call, connect, synced, loadFilm, env } from "./bridge.mjs";
import { p, loc, click, run, wait, dir, download } from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const out = process.env.TAKE_EVIDENCE;
const snapshot = async (name) => {
  if (out)
    await p.screenshot({ path: path.resolve(out, name + ".jpg"), quality: 92 });
};
const second = new Client({ name: "second", version: "1" });
await run(async () => {
  try {
    const { active: sample } = await connect();
    const [a, b, c] = await loadFilm();
    await call("take_open", { shot: b });
    await synced();
    await click("#live-lock");
    await wait(150);
    const alt = (
      await call("take_create", { name: "Awakening B", duplicate: b })
    ).shot;
    await call("take_open", { shot: alt });
    const commands = [
      { op: "group", id: "duo", name: "Rocks", members: ["rock0", "rock1"] },
      { op: "camera", fov: 38, target: "kibo" },
    ];
    await call("take_edit", { shot: alt, revision: 1, actions: commands });
    await synced();
    await call("take_preview", { shot: alt, frames: [0, 48, 95] });
    await call("take_play", { shot: alt, frame: 48, view: "camera" });
    await click("[data-pane=cam]");
    const height = loc('[data-vector=path][data-axis="1"]');
    await height.fill("0.76");
    await height.blur();
    await synced();
    await call(
      "take_edit",
      { shot: alt, revision: 2, actions: [{ op: "camera", fov: 39 }] },
      true,
    );
    let inspect = async () => call("take_inspect", { shot: alt });
    assert.equal((await inspect()).scene.path[0][1], 0.76);
    await call("take_edit", {
      shot: alt,
      revision: 3,
      actions: [
        { op: "transform_group", id: "duo", frame: 48, offset: [0, 0.12, 0] },
      ],
    });
    await synced();
    await click("#s-undo");
    await synced();
    await click("#s-redo");
    await synced();
    assert(
      (await inspect()).scene.items.find((x) => x.id === "rock0").keys[48],
    );
    await click("#live-pause");
    await wait(120);
    await call("take_preview", {}, true);
    await click("[data-pane=cam]");
    await loc("[data-range=fov]").press("ArrowRight");
    await synced();
    await click("#live-pause");
    await wait(120);
    assert.equal((await inspect()).scene.fov, 39);
    assert.equal((await call("take_inspect", { shot: b })).revision, 1);
    console.log("R1–R3 valid");
    const rev = (await call("take_list")).sequenceRevision;
    await call("take_sequence", {
      action: "select",
      sequenceRevision: rev,
      shots: [a, alt, c],
    });
    await call(
      "take_sequence",
      { action: "select", sequenceRevision: rev, shots: [b] },
      true,
    );
    await click("#live-cut");
    await loc("#cut-panel[open]").waitFor();
    const row = (id) => loc('[data-shot="' + id + '"].cut-row');
    await row(sample).getByText("Archive", { exact: true }).click();
    await row(sample).getByText("Restore", { exact: true }).waitFor();
    await p.waitForFunction(
      () => document.querySelectorAll(".cut-thumb[style]").length >= 4,
    );
    await snapshot("cut");
    await click("#cut-backup");
    const backup = await download("#cut-yes"),
      raw = JSON.parse(await fs.readFile(backup, "utf8"));
    assert.equal(Object.keys(raw.assets).length, 1);
    assert.equal(raw.shots.length, 5);
    assert(!JSON.stringify(raw).includes(dir));
    if (out)
      await fs.copyFile(backup, path.resolve(out, "Signal.take-sequence.json"));
    console.log("R4 valid", raw.cut.length);
    await click("#cut-close");
    const fresh = path.join(dir, "restored");
    await second.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve("mcp/server.cjs")],
        env: {
          ...env,
          TAKE_HOME: fresh,
          TAKE_PORT: String(+env.TAKE_PORT + 1),
        },
      }),
    );
    const rpc = async (name, args = {}) => {
      const r = await second.callTool({ name, arguments: args }, undefined, {
        timeout: 130000,
      });
      assert(!r.isError, r.content[0].text.slice(0, 120));
      return JSON.parse(r.content[0].text);
    };
    const state = await rpc("take_list");
    await p.goto(state.studio);
    await loc("#s-claude.connected").waitFor();
    await click("#live-cut");
    const setFile = (data) =>
      p.setInputFiles("#cut-source", {
        name: "production.take-sequence.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await setFile({ ...raw, assets: {} });
    await p.waitForFunction(() =>
      document.querySelector("#cut-note").textContent.includes("interrupted"),
    );
    await setFile(raw);
    await click("#cut-no");
    assert.equal((await rpc("take_list")).shots.length, 1);
    await setFile(raw);
    await click("#cut-yes");
    await loc("#cut-panel").waitFor({ state: "hidden" });
    await p.waitForFunction(
      () => document.querySelector("#assistant select").options.length === 6,
    );
    await synced();
    const saved = await rpc("take_list");
    const names = saved.cut.map(
      (id) => saved.shots.find((x) => x.id === id).name,
    );
    assert.deepEqual(names, ["Approach", "Awakening B", "Flight"]);
    assert(saved.shots.find((x) => x.name === "Awakening").locked);
    assert.equal(saved.shots.filter((x) => x.archived).length, 1);
    assert(saved.cut.every((id) => !raw.cut.includes(id)));
    const loaded = (await rpc("take_inspect", { shot: saved.cut[1] })).scene;
    assert.equal(loaded.groups.length, 1);
    assert.equal(loaded.path[0][1], 0.76);
    await click("#live-cut");
    await loc('#cut-items button:text-is("Restore")').click();
    await p.waitForFunction(
      () => !document.querySelector("#cut-items").innerText.includes("Restore"),
    );
    await click("#cut-none");
    await click("#cut-apply");
    await p.waitForFunction(() =>
      document
        .querySelector("#cut-note")
        .innerText.includes("No shots selected"),
    );
    assert.deepEqual((await rpc("take_list")).cut, []);
    await click("#cut-close");
    await wait(200);
    assert(
      (
        await second.callTool({
          name: "take_sequence",
          arguments: { action: "export" },
        })
      ).isError,
    );
    await click("#live-cut");
    for (const id of saved.cut) await row(id).locator("input").check();
    await click("#cut-apply");
    await loc("#cut-render:enabled").waitFor();
    await click("#cut-render");
    await click("#s-stop");
    await p.waitForSelector("#s-dialog", { state: "hidden", timeout: 20000 });
    await wait(300);
    await click("#live-cut");
    await loc("#cut-resolution").selectOption("1080");
    const movie = await download("#cut-render");
    if (out) await fs.copyFile(movie, path.resolve(out, "Signal.mp4"));
    assert((await fs.stat(movie)).size > 500000);
    await wait(150);
    assert.equal((await rpc("take_list")).active, saved.active);
    await click("#s-play");
    await wait(200);
    await click("#s-play");
    console.log(
      "R5 recovered production, cancellation, full HD export and resume OK",
    );
  } finally {
    await second.close();
    await client.close();
  }
});
