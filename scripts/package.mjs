import { homedir } from "node:os";
import {
  mkdirSync,
  readFileSync as read,
  readdirSync,
  writeFileSync as write,
  lstatSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { zipSync, unzipSync } from "fflate";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const root = resolve(process.argv[2] || "release");
const { version } = JSON.parse(read("package.json"));
const contents = {};
const add = (f) => {
  const st = lstatSync(f);
  if (st.isDirectory()) {
    for (const item of readdirSync(f).sort())
      if (
        !item.startsWith(".") &&
        ![
          "imports",
          "exports",
          "dist",
          "node_modules",
          "community-data",
        ].includes(item)
      )
        add(f + "/" + item);
  } else {
    assert(st.isFile() && !/\.(bak|tmp|log|local|key|pem)$/.test(f), f);
    const data = read(f);
    assert(!data.includes(homedir() + "/"), f);
    contents[f] = [
      data,
      {
        os: 3,
        attrs: (f.endsWith(".command") ? 0o100755 : 0o100644) << 16,
        level: /\.(mp4|jpg|gif|mcpb)$/.test(f) ? 0 : 6,
      },
    ];
  }
};
for (const f of [
  ".github/workflows/check.yml",
  ".github/pull_request_template.md",
  ".gitignore",
  ".mcp.json",
  "src",
  "mcp",
  "scripts",
  "site",
  "tests",
  "examples",
  "docs/media",
  "ASSISTANTS.md",
  "CLAUDE-MCP.md",
  "GUIDE.md",
  "README.en.md",
  "README.md",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "FIRST-LIGHT.md",
  "MEDIA.md",
  "DEMO.md",
  "LICENSE",
  "NOTICES.txt",
  "Create with Local AI.command",
  "Try The Signal.command",
  "Open TAKE.command",
  "First-contact.mp4",
  "First-contact.take.json",
  "TAKE-Studio.mcpb",
  "TAKE.html",
  "claude-studio.jpg",
  "studio.jpg",
  "preview.jpg",
  "community.mjs",
  "index.html",
  "package-lock.json",
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
])
  add(f);
const zip = zipSync(contents),
  files = unzipSync(zip);
for (const [f, [data]] of Object.entries(contents))
  assert(data.equals(files[f]), f);
mkdirSync(root, { recursive: true });
const name = "TAKE-" + version + ".zip";
write(join(root, name), zip);
const products = [name, "TAKE.html", "TAKE-Studio.mcpb", "CHANGELOG.md"];
const lines = products.map((f) => {
  const data = f === name ? zip : read(f);
  if (f !== name) write(join(root, f), data);
  return createHash("sha256").update(data).digest("hex") + "  " + f;
});
write(join(root, "SHA256SUMS.txt"), lines.join("\n") + "\n");
console.log(Object.keys(files).length, "files verified", root);
