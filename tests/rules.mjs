import test from "node:test";
import assert from "node:assert/strict";
import { queue } from "../src/autosave.ts";
import { retime, Collision } from "../src/retime.ts";
test("coalescing, stale confirmation, rejected and retried writes", async () => {
  const resolvers = [],
    events = [],
    data = [];
  const q = queue(
    (v) =>
      new Promise((resolve, reject) => {
        resolvers.push({ resolve, reject });
        data.push(v);
      }),
    (s) => events.push(s),
  );
  const tick = () => new Promise((r) => setImmediate(r));
  q.push("A");
  q.push("B");
  q.push("C");
  resolvers[0].resolve();
  await tick();
  assert.deepEqual(data, ["A", "C"]);
  assert(!events.includes("saved"));
  resolvers[1].reject();
  await tick();
  assert(q.dirty());
  assert.equal(events.at(-1), "error");
  void q.flush();
  resolvers[2].resolve();
  await tick();
  assert(!q.dirty());
  assert.equal(events.at(-1), "saved");
  assert.deepEqual(data, ["A", "C", "C"]);
});
test("atomic retime incl. shared instants, joints, end frame", () => {
  const a = {
    duration: 6,
    items: [
      { keys: { 0: "a", 144: "b" } },
      { id: "bob", keys: { 0: "a", 1: { j: [12, 10, 0, 0, 0, 0] } } },
    ],
  };
  const old = structuredClone(a);
  assert.throws(
    () => retime(a, 1),
    (e) => e instanceof Collision && e.suggestion === 3,
  );
  assert.deepEqual(a, old);
  assert.equal(retime(a, 6), a);
  assert.equal(retime(a, 3).items[0].keys[72], "b");
  assert.deepEqual(retime(retime(a, 12), 6), a);
});
