import { p, dir, loc, click, run, open, download } from "./browser.mjs";
import { SphereGeometry } from "three";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const target = process.env.TAKE_EVIDENCE;
const start = Date.now();
await run(async () => {
  p.setDefaultTimeout(75000);
  await open();
  const cdp = await p.context().newCDPSession(p);
  const stats = async (label) => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize, backingStorageSize } = await cdp.send(
      "Runtime.getHeapUsage",
    );
    const media = await loc("#desk").getAttribute("data-resources");
    console.log({
      label,
      seconds: (Date.now() - start) / 1000,
      ram: Math.round(usedSize / 1048576),
      backing: Math.round(backingStorageSize / 1048576),
      media,
    });
  };
  await p.evaluate(() => {
    window.lost = false;
    document
      .querySelector(".stageGL")
      .addEventListener("webglcontextlost", () => (window.lost = true));
  });
  // A real indexed GLB with embedded texture. The 16 instances share a single asset.
  const texture = Buffer.from(
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 2048;
      const ctx = c.getContext("2d"),
        im = ctx.createImageData(c.width, c.height);
      let seed = 369;
      for (let k = 0; k < im.data.length; k += 4) {
        const x = (k / 4) % 2048,
          y = Math.floor(k / 8192),
          color =
            Math.sin(y / 38 + Math.sin(x / 90) * 1.6) +
            Math.cos(x / 145 + y / 111);
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        im.data.set(
          [
            146 + color * 35 + (seed & 31),
            96 + color * 31 + ((seed >>> 8) & 31),
            64 + color * 22 + ((seed >>> 16) & 31),
            255,
          ],
          k,
        );
      }
      ctx.putImageData(im, 0, 0);
      return c.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  const geo = new SphereGeometry(1, 384, 256);
  const blocks = [
    geo.attributes.position.array,
    geo.attributes.normal.array,
    geo.attributes.uv.array,
    geo.index.array,
    texture,
  ].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  let length = 0;
  const views = blocks.map((b) => {
    const byteOffset = length;
    length += b.length;
    return { buffer: 0, byteOffset, byteLength: b.length };
  });
  const doc = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.1,
          roughnessFactor: 0.7,
        },
      },
    ],
    textures: [{ source: 0 }],
    images: [{ bufferView: 4, mimeType: "image/png" }],
    buffers: [{ byteLength: length }],
    bufferViews: views,
    accessors: ["VEC3", "VEC3", "VEC2", "SCALAR"].map((type, i) => ({
      bufferView: i,
      componentType: i === 3 ? 5125 : 5126,
      count: i === 3 ? geo.index.count : geo.attributes.position.count,
      type,
      ...(i === 0 ? { min: [-1, -1, -1], max: [1, 1, 1] } : {}),
    })),
  };
  const json = Buffer.from(JSON.stringify(doc)),
    pad = (b, fill = 0) =>
      Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]),
    head = (...v) => {
      const b = Buffer.alloc(4 * v.length);
      v.forEach((x, i) => b.writeUInt32LE(x, 4 * i));
      return b;
    };
  const meta = pad(json, 32),
    data = pad(Buffer.concat(blocks));
  const glb = Buffer.concat([
    head(
      0x46546c67,
      2,
      28 + meta.length + data.length,
      meta.length,
      0x4e4f534a,
    ),
    meta,
    head(data.length, 0x004e4942),
    data,
  ]);
  const file = path.join(dir, "Marble.glb");
  await fs.writeFile(file, glb);
  console.log(
    "bytes",
    glb.length,
    "triangles in scene",
    (16 * geo.index.count) / 3,
  );
  await click("#s-new");
  await p.setInputFiles("#s-files", file);
  await p.waitForFunction(
    () => document.querySelector("#s-count").innerText === "1",
  );
  const saved = () => loc("#s-disk[data-state=saved]").waitFor();
  await saved();
  await stats("GLB");
  const project = JSON.parse(await fs.readFile(await download("#s-save")));
  const base = project.scene.items[0];
  const items = Array.from({ length: 16 }, (_, i) => {
    const pose = {
      ...base.keys[0],
      p: [((i % 4) - 1.5) * 2.1, 1, (Math.floor(i / 4) - 1.5) * 2.1],
    };
    return {
      ...base,
      id: "orb" + i,
      keys: { 0: pose, 24: { ...pose, r: [0, i * 12, 0] } },
    };
  });
  Object.assign(project.scene, {
    items,
    target: "",
    aim: [0, 1, 0],
    path: [
      [9, 8, 11],
      [4, 7, 12],
      [-5, 7, 12],
    ],
    name: "Marble",
    duration: 1,
    fov: 44,
  });
  const heavy = path.join(dir, "marble.take.json");
  await fs.writeFile(heavy, JSON.stringify(project));
  await p.setInputFiles("#s-load", heavy);
  await p.waitForFunction(
    () => document.querySelector("#s-count").innerText === "16",
  );
  await saved();
  await stats("16 models");
  for (let i = 0; i < 8; i++) {
    await click("#s-clone");
    await saved();
    await click("#s-delete");
    await saved();
    await click("#s-undo");
    await saved();
    await click("#s-redo");
    await saved();
  }
  await stats("32 edits");
  assert.equal(await loc("#desk").getAttribute("data-resources"), "1");
  await click("#s-camera");
  await click("#s-export");
  await click("#s-movie");
  await click("#s-stop");
  await loc("#s-dialog").waitFor({ state: "hidden" });
  const count = Number(process.env.TAKE_EXPORT_COUNT || 2);
  assert(Number.isSafeInteger(count) && count >= 2);
  for (let i = 1; i <= count; i++) {
    await click("#s-export");
    const mp4 = await download("#s-movie");
    if (target)
      await fs.copyFile(mp4, path.resolve(target, "dense-" + i + ".mp4"));
    assert((await fs.stat(mp4)).size > 50000);
    if (i <= 2 || i % 10 === 0 || i === count) {
      await stats("export " + i);
      assert.equal(await loc("#desk").getAttribute("data-resources"), "1");
    }
  }
  assert(!(await p.evaluate(() => window.lost)));
  await p.reload();
  await loc("#desk[data-ready]").waitFor();
  await stats("reload");
  const final = JSON.parse(await fs.readFile(await download("#s-save")));
  assert.deepEqual(final.scene, project.scene);
  assert.equal(Object.keys(final.assets).length, 1);
  assert(
    Buffer.from(
      Object.values(final.assets)[0][0].data.split(",")[1],
      "base64",
    ).equals(glb),
  );
});
