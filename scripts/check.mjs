import { readFileSync as read, existsSync, readdirSync } from "node:fs";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
const text = (f) => read(f, "utf8");
const json = (f) => JSON.parse(text(f));
const v = json("package.json").version;
for (const file of ["mcp/manifest.json", "package-lock.json"])
  assert.equal(json(file).version, v, file);
for (const file of [
  "mcp/local.mjs",
  "mcp/server.ts",
  "mcp/local.cjs",
  "mcp/server.cjs",
  "TAKE.html",
  "CHANGELOG.md",
])
  assert(text(file).includes(v), file);
// Release language and caption checks also run against extracted archives.
assert.match(text("TAKE.html"), /<html lang="en">/);
assert.match(text("docs/media/TAKE.en.vtt"), /^WEBVTT/);
const readme = text("README.md");
const signature = json("mcp/manifest.json").display_name + " by " + json("package.json").author;
assert(readme.startsWith("# " + signature + "\n"));
assert(text("TAKE.html").includes("<title>" + signature + "</title>"));
assert(text("TAKE.html").includes('name="take-version" content="' + v + '"'));
assert(text("NOTICES.txt").startsWith(text("LICENSE").trim()));
let previous = -1;
for (const part of [
  "docs/media/Draw-Camera-Path.gif",
  "## Make your first shot",
  "docs/media/studio.jpg",
  "docs/media/Codex-Camera.gif",
  "examples/first-light/First-Light.gif",
  "## Download and install",
]) {
  const offset = readme.indexOf(part);
  assert(offset > previous, "Missing or out-of-order README item: " + part);
  previous = offset;
}
for (const file of ["README.md", "ASSISTANTS.md", "CLAUDE-MCP.md", "GUIDE.md"])
  assert(text(file).includes(v), file);
let links = 0;
for (const f of readdirSync(".").filter((f) => f.endsWith(".md"))) {
  for (const m of text(f).matchAll(/\]\(([^ )]+)\)/g)) {
    if (/^https?:/.test(m[1])) continue;
    const [file, id] = decodeURIComponent(m[1]).split("#");
    assert(existsSync(file || f), f + " → " + file);
    if (id)
      assert(
        text(file || f)
          .split("\n")
          .filter((l) => l.startsWith("#"))
          .some(
            (l) =>
              l
                .replace(/^#+ /, "")
                .toLowerCase()
                .replace(/[^\p{L}\d\s-]/gu, "")
                .replace(/\s/g, "-") === id,
          ),
        f + " → " + id,
      );
    links++;
  }
}
console.log("Version", v, " · local links", links);
if (process.argv.includes("--bundle")) {
  const files = unzipSync(read("TAKE-Studio.mcpb"));
  const expected = [
    "manifest.json",
    "TAKE.html",
    "mcp/server.cjs",
    "LICENSE",
    "NOTICES.txt",
    "mcp/NOTICES.txt",
  ];
  assert.deepEqual(
    Object.keys(files)
      .filter((f) => !f.endsWith("/"))
      .sort(),
    expected.sort(),
  );
  for (const f of expected)
    assert(
      read(f === "manifest.json" ? "mcp/" + f : f).equals(files[f]),
      "MCPB differs · " + f,
    );
  console.log("MCPB contents verified");
}
