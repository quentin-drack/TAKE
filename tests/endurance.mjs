import { p, dir, loc, click, run, open, download, wait } from "./browser.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const [N, K, rounds, G] = process.argv.slice(2).map(Number);
assert(
  N >= 100 && K >= 2 && K <= 97 && rounds >= 4 && G > 0 && G < N / 2,
  "Usage: node tests/endurance.mjs objects keys edits models",
);
const seed = JSON.parse(await fs.readFile("examples/signal/02.take.json"));
const s = seed.scene,
  src = (id) => s.items.find((o) => o.id === id);
const side = Math.ceil(Math.sqrt(N));
const items = Array.from({ length: N }, (_, i) => {
  const actor = src(i < G ? "kibo" : i % 100 === 0 ? "pilot" : "rock0");
  const x = ((i % side) - side / 2) * 1.8,
    z = (Math.floor(i / side) - side / 2) * 1.8;
  const keys = {};
  for (let j = 0; j < K; j++) {
    const t = j / (K - 1);
    keys[Math.round(96 * t)] = {
      ...actor.keys[0],
      p: [
        x,
        +(Math.sin(i + t * Math.PI * 2) * 0.28 + (i < G ? 2 : 0.4)).toFixed(3),
        z,
      ],
      r: [0, (i + j * 8) % 360, 0],
      s: [0.55, 0.55, 0.55],
    };
  }
  return { ...actor, id: "o" + i, keys };
});
Object.assign(s, {
  items,
  name: "Set " + N,
  target: "o" + Math.floor(N / 2),
  path: [
    [12, 6, 14],
    [0, 9, 23],
    [-16, 4, 19],
  ],
  groups: [
    {
      id: "mass",
      name: "World",
      members: items.slice(-Math.floor(N / 3)).map((x) => x.id),
    },
  ],
});
const soak = Number(process.env.TAKE_PLAY_SECONDS || 0);
if (soak) {
  Object.assign(s, {
    env: 0,
    ground: "#263039",
    sky: "#edbc85",
    target: "",
    aim: [0, 1, 0],
    path: [
      [34, 20, 36],
      [0, 30, 58],
      [-34, 20, 36],
    ],
  });
  for (const [i, o] of s.items.entries()) {
    const x = i % side,
      z = Math.floor(i / side);
    if (o.kind === "asset") {
      for (const [frame, v] of Object.entries(o.keys))
        v.p = [
          ((i % 20) - 10) * 3,
          5 + Math.sin(i + frame * 0.06) * 1.3,
          (Math.floor(i / 20) - 6) * 3,
        ];
    } else if (o.kind === "rock") {
      o.color = ["#d39966", "#a54c3a", "#236464", "#e2c29e"][
        Math.floor(Math.hypot(x - side / 2, z - side / 2) / 3) % 4
      ];
      for (const [frame, v] of Object.entries(o.keys))
        v.s[1] = 0.9 + Math.sin((x + z) / 3 + frame * 0.05) * 0.6;
    }
  }
}
const start = Date.now();
const log = (event, params = {}) =>
  console.log(
    JSON.stringify({
      event,
      seconds: Math.round((Date.now() - start) / 100) / 10,
      ...params,
    }),
  );
await run(async () => {
  p.setDefaultTimeout(45000);
  const file = path.join(dir, "Set.take.json");
  await fs.writeFile(file, JSON.stringify(seed));
  log("start", { N, K, G, rounds, bytes: (await fs.stat(file)).size });
  await open();
  const cdp = await p.context().newCDPSession(p);
  const stats = async (label) => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize, backingStorageSize } = await cdp.send(
      "Runtime.getHeapUsage",
    );
    const { nodes } = await cdp.send("Memory.getDOMCounters");
    const ram = Math.round(usedSize / 1048576);
    log("sample", {
      label,
      ram,
      backing: Math.round(backingStorageSize / 1048576),
      nodes,
    });
    assert(ram < 1400, "Memory safeguard, stopped at " + ram + " MiB");
    return ram;
  };
  const settled = () => loc("#s-disk[data-state=saved]").waitFor();
  await p.setInputFiles("#s-load", file);
  await p.waitForFunction(
    (n) => +document.querySelector("#s-count").innerText === n,
    N,
  );
  await settled();
  const initial = await stats(0);
  let plateau;
  await p.evaluate(() => {
    window.lost = false;
    document
      .querySelector(".stageGL")
      .addEventListener("webglcontextlost", () => (window.lost = true));
  });
  const edit = async (i) =>
    p.evaluate((i) => {
      const t = performance.now();
      document.querySelector('[data-hide="o' + i + '"]').click();
      return performance.now() - t;
    }, i);
  const times = [];
  const changed = new Set();
  for (let i = 1; i <= rounds; i++) {
    const id = N - 1 - ((i - 1) % Math.min(95, N));
    times.push(await edit(id));
    if (changed.has(id)) changed.delete(id);
    else changed.add(id);
    if (i % 12 === 0 || i === rounds) {
      await settled();
      const memory = await stats(i);
      if (i >= 60)
        assert(
          memory < initial + Math.max(100, N * 0.012),
          "Excessive heap growth in visibility history",
        );
      if (i >= 72) {
        plateau ??= memory;
        assert(
          memory < plateau + 64,
          "Unexpected heap growth after history filled",
        );
      }
    }
  }
  times.sort((a, b) => a - b);
  log("edits", {
    median: Math.round(times[Math.floor(times.length / 2)]),
    p95: Math.round(times[Math.floor(times.length * 0.95)]),
  });
  await click("#s-undo");
  await settled();
  await click("#s-redo");
  await settled();
  await click("[data-group=mass]");
  await loc("#s-delta0").fill("1.5");
  await click("#s-applyGroup");
  await settled();
  await click("#s-undo");
  await settled();
  await click("#s-camera");
  if (soak) {
    await click("#s-clearSel");
    await click("#s-camera");
    await p.evaluate(() => {
      window.ticks = 0;
      new MutationObserver(() => window.ticks++).observe(
        document.querySelector("#s-time"),
        { childList: true },
      );
    });
    await click("#s-play");
    let previousTicks = 0;
    for (let elapsed = 0; elapsed < soak;) {
      const step = Math.min(soak - elapsed, 20);
      await wait(step * 1000);
      elapsed += step;
      const ticks = await p.evaluate(() => window.ticks);
      log("playback", { elapsed, ticks });
      assert(ticks > previousTicks + step, "Playback stopped");
      previousTicks = ticks;
      await stats("play" + elapsed);
    }
    await click("#s-play");
  }
  assert(!(await p.evaluate(() => window.lost)));
  const frames = await p.evaluate(async () => {
    const dt = [],
      input = document.querySelector("#s-scrub");
    for (let j = 0; j < 20; j++) {
      const t = performance.now();
      input.value = j * 5;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
      dt.push(performance.now() - t);
    }
    return Math.round(dt.reduce((a, b) => a + b) / dt.length);
  });
  log("preview", { stepMs: frames });
  await click("#s-export");
  const png = await download("#s-still");
  assert((await fs.stat(png)).size > 5000);
  if (process.env.TAKE_EVIDENCE)
    await fs.copyFile(
      png,
      path.join(process.env.TAKE_EVIDENCE, "set-" + N + ".png"),
    );
  await p.reload();
  await loc("#desk[data-ready]").waitFor();
  const project = JSON.parse(await fs.readFile(await download("#s-save")));
  assert.equal(Object.keys(project.assets).length, 1);
  assert.equal(project.scene.items.length, N);
  assert.equal(project.scene.target, s.target);
  for (const i of changed) s.items[i].hidden = true;
  for (let i = 0; i < N; i++) {
    const o = project.scene.items[i];
    assert.deepEqual(o.keys, items[i].keys);
    assert.equal(o.hidden, items[i].hidden);
  }
  assert.deepEqual(s.groups, project.scene.groups);
  await stats("reload");
  log("verified", { objects: N, keys: N * K, hidden: changed.size });
});
