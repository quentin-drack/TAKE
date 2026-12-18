import { restoreProduction, bytes } from "./sequence";
import type { Index, Command } from "./live";

const download = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
export function montage(
  request: (m: any) => boolean,
  job: (m: Command) => Promise<any>,
  report: () => void,
  notice: (msg: string) => void,
) {
  const dlg = document.createElement("dialog");
  dlg.id = "cut-panel";
  document.getElementById("desk")!.append(dlg);
  dlg.innerHTML = `<div class="s-row"><div><small>TAKE &nbsp; / &nbsp; SEQUENCE</small><h2>Edit sequence</h2></div><div class="spacer"></div><button id="cut-close" class="outline">Close</button></div>
 <div class="s-row"><strong id="cut-stats"></strong><div class="spacer"></div><button id="cut-all">Select all</button><button id="cut-none">Clear all</button><button id="cut-reverse" hidden>Undo archive or restore</button></div>
 <div id="cut-items"></div><p id="cut-note" role="status"></p><div class="s-row"><button id="cut-apply" class="outline">Save selection</button>
 <button id="cut-reset">Discard changes</button><div class="spacer"></div><select id="cut-resolution" aria-label="Resolution"><option value="720">HD 720</option><option value="1080">Full HD 1080</option></select><button class="primary" id="cut-render">Export MP4</button></div>
 <hr><div class="s-row"><strong>Full production</strong><div class="spacer"></div><button id="cut-backup" class="outline">Back up all</button><button id="cut-load" class="outline">Import copies</button><input id="cut-source" type="file" accept=".json" hidden></div>
 <div id="cut-review" hidden><p></p><button id="cut-yes" class="primary">Confirm</button><button id="cut-no">Cancel</button><button id="cut-disk" hidden>Choose file…</button></div>
 <p>Checked shots make up the film. Backups also include experiments, archives and their assets. A sequence can use one aspect ratio, up to 100 s and 125 MiB.</p>`;
  const el = (id: string) => dlg.querySelector<HTMLElement>("#cut-" + id)!;
  const on = (id: string, fn: () => void) => (el(id).onclick = fn);
  const note = (msg: string) => (el("note").textContent = msg);
  let board: Index,
    draft: string[] = [],
    base = 0,
    dirty = false,
    drag = "",
    previewing = "",
    busy = false,
    serial = 0;
  const thumbs = new Map<string, string>();
  const selected = () =>
    board.cut ?? board.shots.filter((s) => !s.archived).map((s) => s.id);
  function reset() {
    serial++;
    draft = [...selected()];
    base = board.sequenceRevision;
    dirty = false;
    busy = false;
    previewing = "";
    el("review").hidden = true;
    el("yes").onclick = el("disk").onclick = null;
    note("");
    draw();
  }
  function change(ids: string[]) {
    draft = ids;
    dirty = true;
    draw();
    note("Unsaved changes · Save the selection to keep it.");
  }
  function send(action: string, params: any = {}) {
    if (!request({ type: "production", action, revision: base, ...params })) {
      note("Wait for the project to sync.");
      return false;
    }
    return true;
  }
  function persist() {
    if (send("select", { ids: draft })) {
      dirty = false;
      note("Saving…");
    }
  }
  const saved = () => {
    if (dirty) {
      note("Save or discard the current selection first.");
      return false;
    }
    return true;
  };
  const move = (id: string, n: number) => {
    const copy = draft.filter((x) => x !== id);
    copy.splice(n, 0, id);
    change(copy);
  };
  function next() {
    if (!dlg.open || previewing || busy || base !== board.sequenceRevision)
      return;
    const sh = board.shots.find(
      (x) => !x.archived && !thumbs.has(x.id + ":" + x.revision),
    );
    if (sh && send("thumbs", { id: sh.id })) previewing = sh.id;
  }
  function draw() {
    el("reverse").hidden = !board.reversible || dirty;
    const list = el("items"),
      scroll = list.scrollTop;
    list.replaceChildren();
    const rows = draft
      .map((id) => board.shots.find((s) => s.id === id)!)
      .filter(Boolean);
    const seconds = rows.reduce((n, x) => n + x.duration, 0);
    const mismatch = rows.filter((v) => v.ratio !== rows[0].ratio);
    const msg =
      seconds > 100
        ? "Over 100 s · Split the sequence or uncheck " +
          [...rows].sort((a, b) => b.duration - a.duration)[0].name +
          "."
        : mismatch.length
          ? "Different aspect ratio · " + mismatch.map((v) => v.name).join(", ")
          : !rows.length
            ? "No shots selected"
            : "";
    el("stats").textContent =
      rows.length +
      (rows.length === 1 ? " shot · " : " shots · ") +
      seconds +
      " s · " +
      seconds * 24 +
      " frames";
    el("render").toggleAttribute(
      "disabled",
      !!msg || dirty || base !== board.sequenceRevision,
    );
    el("apply").toggleAttribute("disabled", base !== board.sequenceRevision);
    if (msg) note(msg);
    for (const sh of [
      ...rows,
      ...board.shots
        .filter((x) => !draft.includes(x.id))
        .sort((a, b) => Number(a.archived) - Number(b.archived)),
    ]) {
      const row = document.createElement("div");
      const n = draft.indexOf(sh.id),
        id = sh.id;
      row.className = "cut-row" + (n >= 0 ? " included" : "");
      row.dataset.shot = id;
      row.innerHTML =
        '<input type="checkbox"><div class="cut-thumb"></div><div class="cut-title"><b></b><small></small></div><div class="s-row"><button title="Up">↑</button><button title="Down">↓</button><button></button></div>';
      row.querySelector("b")!.textContent =
        (n >= 0 ? n + 1 + " · " : "") + sh.name;
      row.querySelector("small")!.textContent =
        sh.duration +
        " s · " +
        ["16:9", "9:16", "1:1"][sh.ratio] +
        (sh.locked ? " · Protected" : "") +
        (sh.archived ? " · Archived" : "");
      const img = thumbs.get(id + ":" + sh.revision);
      if (img)
        row.querySelector<HTMLElement>(".cut-thumb")!.style.backgroundImage =
          "url(" + img + ")";
      const box = row.querySelector("input")!;
      box.checked = n >= 0;
      box.disabled = sh.archived;
      box.ariaLabel = "Include " + sh.name;
      box.onchange = () =>
        change(box.checked ? [...draft, id] : draft.filter((v) => v !== id));
      const [up, down, archive] = row.querySelectorAll("button");
      up.disabled = n <= 0;
      down.disabled = n < 0 || n === draft.length - 1;
      up.onclick = () => move(id, n - 1);
      down.onclick = () => move(id, n + 1);
      archive.textContent = sh.archived ? "Restore" : "Archive";
      archive.onclick = () => {
        if (saved()) send(sh.archived ? "restore" : "archive", { ids: [id] });
      };
      row.draggable = n >= 0;
      row.ondragstart = (e) => {
        drag = id;
        e.dataTransfer?.setData("text/plain", id);
      };
      row.ondragend = () => {
        drag = "";
      };
      row.ondragover = (e) => {
        if (n >= 0 && draft.includes(drag)) e.preventDefault();
      };
      row.ondrop = (e) => {
        e.preventDefault();
        if (n >= 0 && draft.includes(drag)) move(drag, n);
        drag = "";
      };
      list.append(row);
    }
    list.scrollTop = scroll;
  }
  function update(data: Index) {
    board = data;
    if (!dlg.open) return;
    if (dirty && board.sequenceRevision !== base) {
      note("Sequence changed elsewhere. Discard changes to reload.");
      draw();
      return;
    }
    if (!dirty) {
      const changed = board.sequenceRevision !== base;
      draft = [...selected()];
      base = board.sequenceRevision;
      if (changed) note("Sequence saved.");
    }
    draw();
    next();
  }
  on("none", () => change([]));
  on("all", () =>
    change(board.shots.filter((o) => !o.archived).map((o) => o.id)),
  );
  on("reverse", () => {
    if (saved()) send("undoArchive");
  });
  on("apply", persist);
  on("reset", () => {
    reset();
    next();
  });
  on("render", () => {
    if (saved()) {
      busy = send("render", {
        ids: draft,
        resolution: (el("resolution") as HTMLSelectElement).value,
      });
      if (busy) note("Preparing sequence…");
    }
  });
  function review(msg: string, ok: () => void) {
    el("disk").hidden = true;
    el("disk").onclick = null;
    el("review").hidden = false;
    el("review").querySelector("p")!.textContent = msg;
    on("yes", () => {
      el("review").hidden = true;
      el("yes").onclick = el("disk").onclick = null;
      ok();
    });
    el("yes").focus();
  }
  on("no", () => {
    serial++;
    el("review").hidden = true;
    el("yes").onclick = el("disk").onclick = null;
    note("Operation canceled.");
  });
  on("backup", () => {
    if (saved()) {
      note("Preparing backup…");
      send("backup");
    }
  });
  const source = el("source") as HTMLInputElement;
  on("load", () => {
    if (saved()) source.click();
  });
  source.onchange = async () => {
    const file = source.files?.[0];
    source.value = "";
    if (!file) return;
    const token = ++serial;
    try {
      if (file.size > 150 * 1024 * 1024) throw Error("File exceeds 150 MiB.");
      const raw = JSON.parse(await file.text());
      const data = restoreProduction(raw);
      const checked = new Set<string>();
      for (const item of data.shots) {
        if (token !== serial) return;
        const keys = Object.keys(item.data.assets);
        if (!keys.some((k) => !checked.has(k))) continue;
        note("Checking assets · " + item.data.scene.name);
        await job({
          command: "thumb",
          job: "",
          key: "",
          params: { pack: item.data },
        });
        for (const k of keys) checked.add(k);
      }
      if (token !== serial) return;
      review(
        data.shots.length +
          " shots including " +
          data.shots.filter((s) => s.archived).length +
          " archived · " +
          (file.size / 1048576).toFixed(2) +
          " MiB. Add these copies and use their cut? Your existing shots will remain available.",
        () => {
          if (saved() && send("load", { payload: raw })) {
            note("Importing…");
            dlg.close();
          }
        },
      );
    } catch (e) {
      note("Import interrupted · " + String(e));
    }
  };
  on("close", () => {
    if (!dirty || confirm("Close without saving this selection?")) dlg.close();
  });
  dlg.oncancel = (e) => {
    if (dirty) {
      e.preventDefault();
      el("close").click();
    }
  };
  dlg.onclose = () => {
    serial++;
    busy = false;
    previewing = "";
    el("yes").onclick = el("disk").onclick = null;
    report();
  };
  function open() {
    if (!board) return;
    reset();
    dlg.showModal();
    report();
    next();
  }
  async function receive(m: any) {
    if (!dlg.open) return;
    if (m.action === "thumbs") {
      previewing = "";
      try {
        const data = await job({
          command: "thumb",
          job: "",
          key: "",
          params: m,
        });
        for (const k of thumbs.keys())
          if (k.startsWith(m.id + ":")) thumbs.delete(k);
        thumbs.set(m.id + ":" + m.rev, data);
      } catch {
        thumbs.set(m.id + ":" + m.rev, "");
      }
      if (dlg.open) {
        draw();
        next();
      }
    } else if (m.action === "backup") {
      const str = JSON.stringify(m.payload);
      review(
        "Sequence · " +
          m.payload.cut
            .map(
              (id: string) =>
                m.payload.shots.find((s: any) => s.id === id).scene.name,
            )
            .join(" → ") +
          " · " +
          m.payload.shots.length +
          " shots, including " +
          m.payload.shots.filter((s: any) => s.archived).length +
          " archived · " +
          (bytes(m.payload) / 1048576).toFixed(2) +
          " MiB · Download the entire sequence?",
        () => {
          download(
            new Blob([str], { type: "application/json" }),
            "TAKE-production.take-sequence.json",
          );
          note("Download requested. Check your downloads folder.");
        },
      );
      const picker = (window as any).showSaveFilePicker;
      if (picker) {
        el("disk").hidden = false;
        on("disk", async () => {
          try {
            const file = await picker.call(window, {
              suggestedName: "TAKE-production.take-sequence.json",
            });
            const stream = await file.createWritable();
            await stream.write(str);
            await stream.close();
            note("Production saved.");
            el("review").hidden = true;
            el("yes").onclick = el("disk").onclick = null;
          } catch (e) {
            note(
              (e as Error).name === "AbortError"
                ? "Operation canceled."
                : "Write denied · Choose another location or download a copy.",
            );
          }
        });
      }
    } else if (m.action === "render") {
      dlg.close();
      try {
        const blob = await job({
          command: "sequence",
          params: m.params,
          job: "",
          key: "",
        });
        download(blob, "TAKE-sequence.mp4");
        notice("Sequence complete · Download requested");
      } catch (e) {
        notice(String(e));
      }
    }
  }
  return {
    open,
    update,
    receive,
    active: () => dlg.open,
    error: (text: string) => {
      busy = false;
      note(text);
    },
  };
}
