import { build } from "esbuild";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
await copyFile("dist/index.html", "TAKE.html");
// Keep the default English messages without bundling unused locale dictionaries.
const englishOnly = {
  name: "english-validation",
  setup(builder) {
    builder.onLoad(
      { filter: /[\\/]zod[\\/]v4[\\/]locales[\\/]index\.js$/ },
      () => ({
        contents: 'export { default as en } from "./en.js";',
        loader: "js",
      }),
    );
  },
};
const result = await build({
  entryPoints: ["mcp/server.ts"],
  bundle: true,
  plugins: [englishOnly],
  format: "cjs",
  metafile: true,
  platform: "node",
  target: "node20",
  minify: true,
  external: ["bufferutil", "utf-8-validate"],
  outfile: "mcp/server.cjs",
  legalComments: "eof",
});
const local = await build({
  entryPoints: ["mcp/local.mjs"],
  bundle: true,
  plugins: [englishOnly],
  format: "cjs",
  metafile: true,
  platform: "node",
  target: "node20",
  minify: true,
  outfile: "mcp/local.cjs",
  legalComments: "eof",
});
const dirs = new Set(
  Object.keys({ ...result.metafile.inputs, ...local.metafile.inputs })
    .filter((k) => k.startsWith("node_modules/"))
    .map((k) => k.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)?.[1])
    .filter(Boolean),
);
let out = "";
for (const d of [...dirs].sort()) {
  const pkg = JSON.parse(await readFile(path.join(d, "package.json"), "utf8"));
  out += "\n" + pkg.name + " " + pkg.version + " · " + pkg.license + "\n";
  for (const n of [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "License",
    "license",
    "COPYING",
    "LICENSE-MIT",
  ])
    try {
      out += (await readFile(path.join(d, n), "utf8")) + "\n";
      break;
    } catch {}
}
await writeFile("mcp/NOTICES.txt", out);
