// Serialize commits and replace the queued snapshot during rapid edits.
export function queue<T>(
  write: (snapshot: T) => Promise<unknown>,
  report: (state: "pending" | "saved" | "error") => void,
) {
  let revision = 0,
    saved = 0,
    busy = false,
    latest: T;
  async function flush() {
    if (busy || revision === saved) return;
    busy = true;
    const target = revision;
    report("pending");
    try {
      await write(latest);
      saved = target;
      if (target === revision) report("saved");
    } catch {
      if (target === revision) report("error");
    } finally {
      busy = false;
      if (target !== revision) void flush();
    }
  }
  return {
    push(value: T) {
      revision++;
      latest = value;
      void flush();
    },
    flush,
    dirty: () => revision !== saved,
    revision: () => revision,
  };
}
