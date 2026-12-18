import { mkdtemp, copyFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
const temp = await mkdtemp(join(tmpdir(), "take-extension-"));
try {
  await mkdir(join(temp, "mcp"));
  for (const f of [
    "TAKE.html",
    "LICENSE",
    "NOTICES.txt",
    "mcp/server.cjs",
    "mcp/NOTICES.txt",
    "mcp/manifest.json",
  ]) {
    await copyFile(
      f,
      join(temp, f === "mcp/manifest.json" ? "manifest.json" : f),
    );
  }
  execFileSync(
    process.execPath,
    [
      resolve("node_modules/@anthropic-ai/mcpb/dist/cli/cli.js"),
      "pack",
      temp,
      resolve(process.argv[2] || "TAKE-Studio.mcpb"),
    ],
    { stdio: "inherit" },
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
