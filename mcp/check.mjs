import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const home = await mkdtemp(join(tmpdir(), "take-check-"));
const c = new Client({ name: "take-check", version: "1" });
const second = new Client({ name: "take-check-2", version: "1" });
const port = String(49000 + Math.floor(Math.random() * 5000));
try {
  await c.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve("mcp/server.cjs")],
      env: {
        ...process.env,
        TAKE_HOME: home,
        TAKE_PORT: port,
        TAKE_NO_OPEN: "1",
      },
    }),
  );
  const { tools } = await c.listTools();
  console.log(tools.map((t) => t.name));
  const call = async (name, args = {}, fail = false) => {
    const res = await c.callTool({ name, arguments: args });
    assert.equal(!!res.isError, fail, res.content[0].text);
    return fail ? res.content[0].text : JSON.parse(res.content[0].text);
  };
  const { shot, revision } = await call("take_create", { name: "Test" });
  await second.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve("mcp/server.cjs")],
      env: { TAKE_HOME: home, TAKE_PORT: port, TAKE_NO_OPEN: "1" },
    }),
  );
  const edits = {
    shot,
    revision,
    actions: [
      { op: "add", kind: "person", id: "actor" },
      { op: "camera", preset: "orbit", target: "actor" },
      { op: "key", id: "actor", frame: 48, position: [2, 0, 1] },
    ],
  };
  const v = await call("take_edit", edits);
  assert.equal(v.revision, 2);
  const stale = await second.callTool({ name: "take_edit", arguments: edits });
  assert.equal(stale.isError, true);
  const shared = JSON.parse(
    (await second.callTool({ name: "take_inspect", arguments: { shot } }))
      .content[0].text,
  );
  assert.equal(shared.revision, 2);
  await second.close();
  console.log("2 clients, shared revisions OK");
  await call(
    "take_edit",
    {
      ...edits,
      revision: 2,
      actions: [
        { op: "settings", name: "wrong" },
        { op: "remove", id: "absent" },
      ],
    },
    true,
  );
  const { scene } = await call("take_inspect", { shot });
  assert.equal(scene.name, "Test");
  assert.equal(scene.items[0].keys[48].p[0], 2);
  const backup = await call("take_export", { shot, format: "project" });
  assert(backup.path.startsWith(home));
  const before = await call("take_restore", { shot, revision: 2 });
  assert.equal(before.objects.length, 0);
  let rev = before.revision;
  const rename = async (name) => {
    const r = await call("take_edit", {
      shot,
      revision: rev,
      actions: [{ op: "settings", name }],
    });
    rev = r.revision;
  };
  const move = async (direction, name) => {
    const r = await call("take_restore", { shot, revision: rev, direction });
    assert.equal(r.name, name);
    assert.equal(r.revision, ++rev);
  };
  await rename("B");
  await rename("C");
  await move("undo", "B");
  await move("undo", "Test");
  await move("redo", "B");
  await move("redo", "C");
  await move("undo", "B");
  await rename("D");
  await call("take_restore", { shot, revision: rev, direction: "redo" }, true);
  const collision = await call(
    "take_edit",
    {
      shot,
      revision: rev,
      actions: [
        { op: "add", kind: "car", id: "a" },
        { op: "key", id: "a", frame: 1, position: [5, 0, 0] },
        { op: "settings", duration: 1 },
      ],
    },
    true,
  );
  assert.match(collision, /overlap/);
  assert.equal((await call("take_inspect", { shot })).revision, rev);
  console.log("MCP OK");
} finally {
  await second.close();
  await c.close();
  await rm(home, { recursive: true, force: true });
}
