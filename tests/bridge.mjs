import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { p, dir, loc } from "./browser.mjs";
import { resolve } from "node:path";
import { copyFile } from "node:fs/promises";
import assert from "node:assert/strict";
export const env = {
  TAKE_HOME: dir,
  TAKE_PORT: String(48000 + Math.floor(Math.random() * 6700)),
  TAKE_NO_OPEN: "1",
};
export const client = new Client({ name: "TAKE-tests", version: "1" });
export async function call(name, args = {}, fail = false) {
  const r = await client.callTool({ name, arguments: args }, undefined, {
    timeout: 150000,
  });
  const txt = r.content[0].text;
  assert.equal(!!r.isError, fail, name + " " + txt.slice(0, 200));
  if (fail) return txt;
  return JSON.parse(txt);
}
export async function connect() {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve("mcp/server.cjs")],
      env,
    }),
  );
  const list = await call("take_list");
  await p.goto(list.studio);
  await loc("#s-claude.connected").waitFor();
  await call("take_open");
  return list;
}
export const synced = async () => {
  await p.waitForFunction(() =>
    ["Saved", "Synced"].includes(
      document.querySelector("#assistant output").textContent,
    ),
  );
  await p.waitForTimeout(120);
};
export async function loadFilm() {
  const ids = [];
  for (let i = 1; i <= 3; i++) {
    const project = "0" + i + ".take.json";
    await copyFile(
      "examples/signal/" + project,
      resolve(dir, "imports", project),
    );
    const { shot } = await call("take_create", {
      project,
      name: ["Approach", "Awakening", "Flight"][i - 1],
    });
    ids.push(shot);
    await call("take_open", { shot });
  }
  return ids;
}
