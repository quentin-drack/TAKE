import assert from "node:assert/strict";
import { FilePathSource, Input, MP4 } from "mediabunny";
import { copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import { p, click, loc, open, download, run } from "./browser.mjs";
import { call, client, connect, synced } from "./bridge.mjs";

const folder = "examples/first-light/";
const shots = [
  ["01 - Ignition", 2],
  ["02 - Over the edge", 2],
  ["03 - First sight POV", 4],
  ["04 - Breakaway", 2],
];

await run(async () => {
  await p.context().setOffline(true);
  await open();
  await loc("#desk[data-ready]").waitFor();
  await p.setInputFiles("#s-load", folder + "03-first-sight.take.json");
  await p.waitForFunction(
    (name) => document.querySelector("#s-project").innerText.includes(name),
    shots[2][0],
  );
  await loc("#s-disk[data-state=saved]").waitFor();
  await p.reload();
  await loc("#desk[data-ready]").waitFor();
  assert.equal(await loc("#s-project").innerText(), shots[2][0]);
  assert.equal(await loc("#s-count").innerText(), "238");
  await p.context().setOffline(false);
  try {
    const original = await connect();
    await click("#live-cut");
    await p.setInputFiles("#cut-source", folder + "First-Light.take-sequence.json");
    await click("#cut-yes");
    await loc("#cut-panel").waitFor({ state: "hidden" });
    await synced();
    const board = await call("take_list");
    assert(board.shots.some((shot) => shot.id === original.active));
    const selected = board.cut.map((id) => board.shots.find((s) => s.id === id));
    assert.deepEqual(selected.map((s) => [s.name, s.duration]), shots);
    await click("#live-cut");
    assert.match(await loc("#cut-stats").innerText(), /4 shots · 10 s · 240 frames/);
    console.log("First Light offline POV, import and cut timing OK");
    if (!process.argv.includes("--render")) return;
    await loc("#cut-resolution").selectOption("1080");
    const file = await download("#cut-render");
    const input = new Input({ source: new FilePathSource(file), formats: [MP4] });
    try {
      const track = await input.getPrimaryVideoTrack();
      assert(track);
      assert.equal(await track.getDisplayWidth(), 1920);
      assert.equal(await track.getDisplayHeight(), 1080);
      assert.equal(await track.computeDuration(), 10);
      assert.equal((await track.computePacketStats()).packetCount, 240);
      assert.equal(await input.getPrimaryAudioTrack(), null);
    } finally {
      input.dispose();
    }
    if (process.env.TAKE_EVIDENCE)
      await copyFile(file, resolve(process.env.TAKE_EVIDENCE, "First-Light.mp4"));
    console.log("Full HD export OK · 240 frames · 10 seconds · silent");
  } finally {
    await client.close();
  }
});
