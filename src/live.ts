import { montage } from "./montage";
import { bundle, type Project, shotLimit, tooLarge } from "./project";
type Pack = ReturnType<typeof bundle>;
export type Index = {
  reversible?: boolean;
  sequenceRevision: number;
  cut?: string[];
  active: string;
  paused: boolean;
  shots: {
    id: string;
    revision: number;
    locked: boolean;
    canUndo: boolean;
    canRedo: boolean;
    origin: string;
    action: string;
    name: string;
    archived: boolean;
    ratio: number;
    duration: number;
  }[];
};
export type Command = {
  command: "thumb" | "sequence" | "preview" | "export" | "play" | "track";
  job: string;
  key: string;
  params: any;
};
type Studio = {
  get: () => Pack;
  read: () => { mode: string; frame: number; blocked: boolean };
  notify: (msg: string) => void;
  apply: (pack: Pack, other: boolean) => Promise<Record<string, string[]>>;
  job: (cmd: Command) => Promise<any>;
  cancel: () => void;
};
export function attach(studio: Studio) {
  const chip = document.getElementById("s-claude")!,
    bar = document.getElementById("assistant")!;
  const by = (id: string) =>
    bar.querySelector<HTMLButtonElement>("#live-" + id)!;
  const field = bar.querySelector<HTMLSelectElement>("select")!;
  const status = bar.querySelector<HTMLElement>("output")!;
  let socket: WebSocket,
    board: Index | undefined,
    key = "",
    locked = false,
    paused = false,
    applying = false,
    busy = false,
    closed = false,
    dirty = false,
    awaiting = false,
    down = false;
  let pending: Pack | undefined,
    receipt = "",
    imports = "",
    exportsDir = "",
    activity = "";
  const reportActivity = () => {
    status.title = [status.dataset.history, activity]
      .filter(Boolean)
      .join(" · ");
  };
  const panel = document.createElement("dialog");
  panel.id = "ai-panel";
  panel.innerHTML = `<form method="dialog"><button class="outline">Close</button></form><h2>Connected studio · 0.5.3</h2><p id="ai-info"></p><p>Assistants in this workspace share the same shots. Protect prevents AI edits but allows viewing, copying and exporting. Pause AI suspends control for all assistants.</p>
  <p>Cloud providers may receive names, paths, scene data and requested previews. Only add assets you want to share.</p><strong>Imports</strong><code></code><strong>Exports</strong><code></code><p id="ai-state"></p>
  <div class="s-row"><button id="ai-pause" class="outline"></button><button id="ai-lock" class="outline"></button><button id="ai-retry" class="outline">Retry</button></div><p>Limits · MCP source 90 MiB, connected shot 128 MiB, sequence 125 MiB and 100 s, portable production 150 MiB, gallery 25 MiB. Session history · 16 states per shot.</p><p>The simple local adapter receives only your brief. Duplicate the shot or download a copy to keep a version.</p>`;
  document.getElementById("desk")!.append(panel);
  const ui = (k: string) => panel.querySelector<HTMLElement>("#ai-" + k)!;
  function showInfo() {
    panel.querySelectorAll("code")[0].textContent = imports;
    panel.querySelectorAll("code")[1].textContent = exportsDir;
    ui("info").textContent =
      (board?.shots.find((x) => x.id === board?.active)?.name || "") +
      " · " +
      (status.dataset.history || "");
    ui("state").textContent = closed
      ? "Offline · Download a copy before leaving."
      : activity || status.textContent;
    ui("pause").textContent = paused ? "Resume" : "Pause AI";
    ui("lock").textContent = locked ? "Unlock" : "Protect";
    ui("retry").hidden = !closed && !dirty;
  }
  ui("retry").onclick = () => {
    panel.close();
    if (closed) void reconnect();
    else flush();
  };
  ui("pause").onclick = () => {
    panel.close();
    by("pause").click();
  };
  ui("lock").onclick = () => {
    panel.close();
    by("lock").click();
  };
  panel.onclose = () => report();

  const send = (v: unknown) => {
    if (socket?.readyState === WebSocket.OPEN) {
      const data = JSON.stringify(v);
      if (
        (v as { type?: string }).type === "save" &&
        data.length > shotLimit / 3 &&
        new Blob([data]).size > shotLimit + 1024
      ) {
        throw Error(tooLarge);
      }
      socket.send(data);
      return true;
    }
    return false;
  };
  function label(text: string, error = false) {
    status.textContent = text;
    reportActivity();
    if (panel.open) showInfo();
    status.classList.toggle("warn", error);
  }
  function title(text: string) {
    chip.querySelector("span")!.textContent = text;
    chip.ariaLabel = text + " · settings";
  }
  function refresh(m: Index) {
    board = m;
    cut.update(m);
    paused = m.paused;
    const index = m.shots.findIndex((o) => o.id === m.active),
      active = m.shots[index];
    locked = active.locked;
    for (const k of ["undo", "redo"] as const) {
      const el = document.getElementById("s-" + k) as HTMLButtonElement;
      el.disabled = k === "undo" ? !active.canUndo : !active.canRedo;
      el.title =
        (k === "undo" ? "Undo" : "Redo") +
        " · " +
        active.name +
        " · v" +
        active.revision +
        " · " +
        active.origin +
        " · " +
        active.action;
    }
    status.dataset.history =
      "v" + active.revision + " · " + active.origin + " · " + active.action;

    field.replaceChildren(
      ...m.shots.map(
        (sh, i) =>
          new Option(
            (i + 1).toString().padStart(2, "0") +
              "  ·  " +
              (sh.archived ? "[Archive] " : "") +
              sh.name +
              "  ·  " +
              sh.duration +
              " s" +
              (sh.locked ? "  ✓" : ""),
            sh.id,
            false,
            m.active === sh.id,
          ),
      ),
    );
    by("prev").disabled = index === 0;
    by("next").disabled = index === m.shots.length - 1;
    by("left").disabled = index === 0;
    by("right").disabled = index === m.shots.length - 1;
    by("lock").setAttribute("aria-pressed", String(locked));
    by("lock").querySelector("span")!.textContent = locked
      ? "Protected"
      : "Protect";
    by("lock").title = locked
      ? "Allow AI edits to this shot again"
      : "Lock this shot against AI edits";
    by("pause").ariaPressed = String(paused);
    reportActivity();
    if (panel.open) showInfo();
    by("pause").textContent = paused ? "Resume AI control" : "Pause AI";
    by("pause").classList.toggle("on", paused);
    title(paused ? "AI paused" : "AI · MCP");
    chip.title = paused
      ? "AI paused · settings"
      : "Connected · Workspace and AI permissions";
    chip.classList.toggle("connected", !paused);
  }
  const state = () => {
    const { blocked, ...rest } = studio.read();
    return {
      type: "status",
      editing:
        cut.active() ||
        panel.open ||
        blocked ||
        busy ||
        down ||
        dirty ||
        awaiting ||
        applying,
      ...rest,
    };
  };
  const report = () => send(state());
  function flush() {
    if (!dirty || awaiting || applying || !pending) return;
    try {
      if (
        send({
          type: "save",
          key,
          pack: pending,
          receipt,
          base: Number(key.split(":")[1]),
        })
      ) {
        awaiting = true;
        pending = undefined;
        dirty = false;
        label("Saving…");
      } else label("Offline · Unsaved", true);
    } catch (error) {
      label("Error · Shot not synced", true);
      studio.notify(String(error) + " Download a copy before leaving.");
    }
  }
  function push() {
    if (!key) return;
    pending = studio.get();
    receipt = crypto.randomUUID();
    dirty = true;
    flush();
    report();
  }
  const unlock = () => {
    if (!down) return;
    down = false;
    setTimeout(report, 0);
  };
  window.addEventListener(
    "pointerdown",
    () => {
      down = true;
      report();
    },
    true,
  );
  window.addEventListener("pointerup", unlock, true);
  window.addEventListener("pointercancel", unlock, true);
  window.addEventListener("blur", unlock);
  window.addEventListener("focusin", () => setTimeout(report, 0));
  window.addEventListener("focusout", () => setTimeout(report, 0));
  const monitor = new MutationObserver(report);
  monitor.observe(document.getElementById("s-dialog")!, {
    attributes: true,
    attributeFilter: ["open"],
  });
  monitor.observe(document.getElementById("desk")!, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  async function processMessage(m: any) {
    switch (m.type) {
      case "production": {
        busy = true;
        report();
        try {
          await cut.receive(m);
        } finally {
          busy = false;
          report();
        }
        return;
      }
      case "space":
        imports = m.imports;
        exportsDir = m.exports;
        return;
      case "acknowledged":
        awaiting = false;
        if (!dirty) pending = undefined;
        return;
      case "notice":
        if (cut.active()) cut.error(m.text);
        else studio.notify(m.text);
        return;
      case "failure":
        awaiting = false;
        dirty = true;
        pending = studio.get();
        label("Error · Save failed", true);
        studio.notify(m.text);
        return;
      case "saved":
        awaiting = false;
        refresh(m);
        key =
          m.active + ":" + m.shots.find((v: any) => v.id === m.active).revision;
        if (!dirty) label("Saved");
        if (m.recovered)
          studio.notify("Your edit was saved in a separate shot.");
        flush();
        report();
        return;
      case "index":
        refresh(m);
        return;
      case "state": {
        const next =
          m.active + ":" + m.shots.find((v: any) => v.id === m.active).revision;
        // A correction made offline is authoritative locally. Re-submit it
        // against its original revision before accepting another snapshot.
        if (readyForRecovery()) {
          if (!awaiting) flush();
          return;
        }
        const other = key.split(":")[0] !== m.active;
        applying = true;
        refresh(m);
        report();
        try {
          const clips = await studio.apply(m.pack, other);
          key = next;
          send({ type: "loaded", key, clips });
          label("Synced");
        } catch (e) {
          send({ type: "loaded", key: next, error: String(e) });
          label("Import failed", true);
          studio.notify(String(e));
        } finally {
          applying = false;
          flush();
          report();
        }
        return;
      }
      case "job": {
        if (key !== m.key || state().editing || paused) {
          send({
            type: "result",
            job: m.job,
            error: "The editor is busy or has changed.",
          });
          return;
        }
        busy = true;
        report();
        try {
          const data = await studio.job(m);
          if (data instanceof Blob) socket.send(data);
          else send({ type: "result", job: m.job, data });
          label("Synced");
        } catch (e) {
          send({ type: "result", job: m.job, error: String(e) });
          label("Operation interrupted", true);
        } finally {
          busy = false;
          report();
        }
      }
    }
  }
  function readyForRecovery() {
    return !!key && (dirty || awaiting);
  }
  let session = document.querySelector<HTMLMetaElement>(
    "meta[name=take-session]",
  )!.content;
  function start() {
    closed = false;
    socket = new WebSocket("ws://" + location.host + "/live", session);
    let queue = Promise.resolve();
    socket.onmessage = (event) => {
      const m = JSON.parse(event.data);
      if (m.type === "activity") {
        activity = m.name
          ? [m.client, m.name, m.shot].filter(Boolean).join(" · ")
          : "";
        if (activity && !dirty && !awaiting) label(activity);
        else if (
          !busy &&
          !dirty &&
          !awaiting &&
          !closed &&
          !status.classList.contains("warn")
        )
          label("Synced");
        return;
      }
      if (m.type === "cancel") {
        studio.cancel();
        return;
      }
      queue = queue
        .then(() => processMessage(m))
        .catch((e) => {
          label("Connection error", true);
          studio.notify(String(e));
        });
    };
    socket.onclose = (e) => {
      chip.classList.remove("connected");
      title("Offline");
      chip.title = "Reconnect or save the scene";
      closed = true;
      if (awaiting) {
        awaiting = false;
        pending = studio.get();
        dirty = true;
      }
      label(
        e.code === 4001 ? "Another tab is active" : "MCP disconnected",
        true,
      );
      if (e.code !== 4001)
        setTimeout(() => {
          if (closed) reconnect();
        }, 2500);
    };
  }
  let reconnecting = false;
  async function reconnect() {
    if (!closed || reconnecting) return;
    reconnecting = true;
    try {
      const res = await fetch("/session", { cache: "no-store" });
      if (!res.ok) throw Error();
      session = await res.text();
      start();
    } catch {
      if (closed) setTimeout(reconnect, 4000);
    } finally {
      reconnecting = false;
    }
  }
  function go(m: object) {
    if (readyForRecovery() || applying || busy || closed) {
      studio.notify("Wait for sync or save a copy with the disk icon.");
      if (board) field.value = board.active;
      return;
    }
    send(m);
  }
  const cut = montage(
    (m) => {
      if (readyForRecovery() || applying || closed || !board) return false;
      return send(m);
    },
    studio.job,
    report,
    studio.notify,
  );
  by("cut").onclick = () => {
    if (!readyForRecovery() && !busy && !closed && board) cut.open();
    else studio.notify("Wait for the studio to sync.");
  };
  chip.onclick = () => {
    showInfo();
    panel.showModal();
    report();
  };
  chip.title = "Workspace, history and AI permissions";
  by("pause").onclick = () => {
    if (closed) void reconnect();
    else send({ type: "pause", value: !paused });
  };
  by("lock").onclick = () => go({ type: "lock" });
  field.onchange = () => go({ type: "select", id: field.value });
  for (const [id, dir] of [
    ["prev", -1],
    ["next", 1],
  ] as const)
    by(id).onclick = () => {
      const v = field.options[field.selectedIndex + dir];
      if (v) go({ type: "select", id: v.value });
    };
  for (const [id, dir] of [
    ["left", -1],
    ["right", 1],
  ] as const)
    by(id).onclick = () =>
      go({ type: "move", dir, revision: board?.sequenceRevision });
  for (const type of ["new", "copy"]) by(type).onclick = () => go({ type });
  start();
  window.addEventListener("beforeunload", (e) => {
    if (readyForRecovery()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  return {
    history: (direction: string) => go({ type: "history", direction, key }),
    push,
    create: () => go({ type: "new" }),
    report,
  };
}
