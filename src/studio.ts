import { showStudioGuide } from "./studio-guide";
import {
  removeMembers,
  groupById,
  groupBase,
  makeGroup,
  duplicate,
  transform,
} from "./selection";
import { queue } from "./autosave";
import { retime, Collision } from "./retime";
import { attach, type Command } from "./live";
import "./studio.css";
import {
  Bot,
  LockKeyhole,
  ChevronLeft,
  Box,
  Rotate3d,
  Maximize2,
  Move3d,
  Download,
  Upload,
  ChevronDown,
  ChevronRight,
  Copy,
  Trash2,
  Undo2,
  Redo2,
  Camera,
  Video,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat2,
  Grid3x3,
  Scan,
  MousePointer2,
  PenTool,
  Layers,
  Eye,
  EyeOff,
  X,
  Plus,
  Diamond,
  FolderOpen,
  Save,
  Image as ImageIcon,
  Car,
  PersonStanding,
  Cylinder,
  Circle,
  Spline,
  Mountain,
  Trees,
  Square,
  CircleDot,
  Package,
  Clapperboard,
  Check,
  HelpCircle,
  ArrowLeft,
  Target,
  Focus,
  FileJson,
  Film,
  Orbit,
  Share2,
  Sun,
  BoxSelect,
  Library,
  Lightbulb,
  ArrowRight,
} from "lucide";
import {
  type V,
  type Item,
  type Kind,
  type Pose,
  type Assets,
  type Project,
  uid,
  sample,
  neutral,
  bundle,
  template,
  unpack,
  kinds,
  route,
  storage,
  vec,
} from "./project";
import { viewport, type Mode } from "./viewport";
import {
  decodeBytes,
  meshFile,
  hydrate,
  read,
  reuse,
  disposeUnused,
} from "./assets";
import { encode } from "./export";
import { track } from "./tracking";
import { ratios, shots } from "./shots";
import { item, snapshot, setPose, checkImport } from "./project";
const ico = (icon: typeof Box, n = 16) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon
    .map(
      ([tag, o]) =>
        "<" +
        tag +
        " " +
        Object.entries(o)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("")}</svg>`;
const safe = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const sym = {
  car: Car,
  person: PersonStanding,
  bottle: Package,
  cube: Box,
  ball: Circle,
  column: Cylinder,
  wall: Square,
  rock: Mountain,
  tree: Trees,
  ring: CircleDot,
  asset: BoxSelect,
};
const button = (id: string, title: string, i: typeof Box, txt = "", cls = "") =>
  `<button id="s-${id}" title="${title}" aria-label="${txt ? txt.replace(/<[^>]*>/g, "").trim() || title : title}" class="${cls}">${ico(i)}${txt}</button>`;
const opts = (a: readonly string[], idx: number) =>
  a
    .map(
      (n, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === idx ? "selected" : "") +
        ">" +
        safe(n) +
        "</option>",
    )
    .join("");
const fmt = (x: number) => +x.toFixed(3);
const keyTimes = (o: Item) => Object.keys(o.keys).map(Number);
const envs = ["Cyclorama", "Canyon", "Alps", "Tokyo", "Image"];
const ratioSizes = [
  [16, 9],
  [9, 16],
  [1, 1],
];
const saveFile = (b: Blob, name: string) => {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(b);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
export function studio(desk: HTMLDivElement, quick: () => void) {
  const live = !!document.querySelector("meta[name=take-session]");
  let connection: ReturnType<typeof attach> | undefined;
  desk.classList.toggle("live", live);
  desk.innerHTML = `
 <header><div class="logo"><b></b><span>TAKE<span class="brand-suffix"> Studio</span></span></div><span class="by">by Quentin Drack</span>
 <div class="s-switch"><button class="act">${ico(Box)} 3D Studio</button>${button("quick", "Open quick shots", Clapperboard, "Quick shots")}</div>
 <button id="s-project"><span></span>${ico(ChevronDown, 14)}</button><div class="spacer"></div>
 ${button("claude", "AI assistant via MCP", Bot, "<span>AI · MCP</span>", "outline")} <div class="s-undo">${button("undo", "Undo", Undo2)}${button("redo", "Redo", Redo2)}</div>
 ${button("gallery", "Library and sharing", Library, "<span>Library</span>", "outline")}${button("save", "Save scene", Save, "", "outline")}${button("export", "Export video", Download, "<span>Export</span>", "primary")}</header>
 <div id="assistant" ${live ? "" : "hidden"}>
 <button id="live-cut" class="outline">Edit sequence</button>
 <button id="live-prev" title="Previous shot">${ico(ChevronLeft)}</button>
 <select aria-label="Active shot"></select>
 <button id="live-next" title="Next shot">${ico(ChevronRight)}</button>
 <button id="live-new" title="New shot">${ico(Plus)}</button>
 <button id="live-copy" title="Duplicate shot">${ico(Copy)}</button>
 <button id="live-left" title="Move shot left">${ico(ArrowLeft)}</button><button id="live-right" title="Move shot right">${ico(ArrowRight)}</button>
 <button id="live-lock" class="outline">${ico(LockKeyhole, 14)}<span>Protect</span></button>
 <div class="spacer"></div><output>Connecting…</output>
 <button class="outline" id="live-pause">Pause AI</button>
 </div>
 <div class="s-layout">
 <div class="s-left">
 <div class="s-row"><h2>${ico(Layers)} Scene <small id="s-count"></small></h2><div class="spacer"></div>${button("new", "New empty scene", Plus, "Empty")}</div>
 <button class="s-import" id="s-import">${ico(Upload, 19)}<span>Import 3D<small>GLB · glTF · OBJ · FBX · STL</small></span></button>
 <div class="s-palette">${(Object.keys(kinds) as Kind[])
   .filter((k) => k !== "asset")
   .map(
     (k) => `<button data-kind="${k}">${ico(sym[k], 19)}${kinds[k]}</button>`,
   )
   .join("")}</div>
 <div id="s-organize">
 <div class="s-row"><input id="s-filter" type="search" placeholder="Filter objects" aria-label="Filter by name"><select id="s-kind" aria-label="Object type"><option value="">All</option>${Object.entries(
   kinds,
 )
   .map(([v, n]) => '<option value="' + v + '">' + n + "</option>")
   .join("")}</select></div>
 <div class="s-row"><button id="s-multi">Multi-select</button><button id="s-targetFind">Target</button><button id="s-allFilter" title="Clear filters">All</button></div>
 <div id="s-results" role="status"></div><button id="s-clearSel">Clear selection</button>
 <div id="s-groups"></div></div>
 <div id="s-tree"></div>
 <div id="s-disk" role="status" ${live ? "hidden" : ""}><span>Standalone · on this device</span><div hidden><button id="s-retryDisk">Retry</button><button id="s-localCopy">Download a copy</button></div></div><div class="s-bottom">${button("help", "How to use TAKE", HelpCircle, "Studio guide")}<small>v0.5.3</small></div>
 </div>
 <div class="s-center">
 <div class="s-tools"><div class="s-tabs">${button("edit", "Place objects", MousePointer2, "Scene")}${button("draw", "Draw camera path", PenTool, "Draw")}${button("camera", "Preview export framing", Video, "Camera")}</div><div class="spacer"></div>
 ${button("fit", "Frame selection (F)", Scan)}${button("grid", "Toggle grid", Grid3x3)}${button("full", "Toggle full screen", Maximize2)}</div>
 <div id="s-view" tabindex="0" role="region" aria-label="3D workspace">
 <div id="s-transform">${button("translate", "Move (W)", Move3d)}${button("rotate", "Rotate (E)", Rotate3d)}${button("scale", "Scale (R)", Maximize2)}</div>
 <div id="s-tip"></div>
 <button id="s-mon" title="Expand camera view"><canvas></canvas><span>${ico(Video, 13)} <b>CAM 01</b><em></em></span></button>
 <div id="s-drop" hidden>Drop into the scene</div>
 </div>
 <div class="s-transport"><span id="s-time"></span><small id="s-length"></small>
 <div class="spacer"></div>${button("start", "Start", SkipBack)}${button("play", "Play", Play)}${button("last", "End", SkipForward)}<div class="spacer"></div>
 ${button("loop", "Loop playback", Repeat2)}<small>24 fps</small></div>
 <div class="s-timeline">
 <div id="s-ruler"></div><div id="s-timebar"><div id="s-bars"></div><div id="s-head"></div><input min="0" type="range" id="s-scrub" aria-label="Timeline position"></div>
 <div class="s-row" id="s-frame-tools">${button("key", "Record keyframe", Diamond, "Set key", "outline")}${button("prev", "Previous key", ArrowLeft)}${button("follow", "Next key", ArrowRight)}${button("unkey", "Remove key", Trash2)}<span id="s-keycount"></span></div>
 </div></div>
 <div class="s-right"><div id="s-tabs" class="s-tabs"><button data-pane="object">Object</button><button data-pane="cam" title="Adjust the lens, target and path" aria-label="Camera settings">Camera</button><button data-pane="env">World</button></div><div id="s-fields"></div></div>
 </div>
 <input id="s-files" hidden multiple type="file" accept=".glb,.gltf,.stl,.obj,.mtl,.bin,.fbx,.jpg,.jpeg,.png,.webp">
 <input id="s-image" hidden type="file" accept="image/png,image/jpeg,image/webp">
 <input id="s-load" hidden type="file" accept=".json,.take">
 <input id="s-video" hidden type="file" accept="video/*">
 <dialog id="s-dialog"></dialog><div role="status" hidden id="s-toast"></div>`;
  const $ = <E extends HTMLElement = HTMLElement>(k: string) =>
    document.getElementById("s-" + k) as E;
  const input = (k: string) => $<HTMLInputElement>(k);
  const click = (id: string, fn: () => void) => ($(id).onclick = fn);
  const dialog = $<HTMLDialogElement>("dialog");
  let s = template(1),
    selected = s.target,
    f = 0,
    mode: Mode = "edit",
    point = 0,
    grid = true,
    pane = "object",
    loop = true,
    playing = false,
    full = false,
    busy = false,
    cancel = false;
  const assets: Assets = {},
    undo: Project[] = [],
    redo: Project[] = [];
  let timer = 0,
    tickId = 0,
    timestamp = 0;
  const current = () => s.items.find((o) => o.id === selected);
  const total = () => s.duration * 24;
  const notice = (msg: string) => {
    clearTimeout(timer);
    $("toast").hidden = false;
    $("toast").textContent = msg;
    timer = window.setTimeout(() => ($("toast").hidden = true), 4200);
  };
  function popup(title: string, html: string) {
    pause();
    dialog.innerHTML =
      '<div class="s-row"><h2>' +
      safe(title) +
      '</h2><div class="spacer"></div>' +
      button("close", "Close", X) +
      "</div>" +
      html;
    click("close", () => dialog.close());
    if (!dialog.open) dialog.showModal();
  }
  function work(title: string, stop = false) {
    busy = true;
    cancel = false;
    popup(
      title,
      '<progress max="1" value="0"></progress><p id="s-percent"></p>' +
        (stop ? '<button class="outline" id="s-stop">Cancel</button>' : ""),
    );
    $("close").hidden = true;
    if (stop) {
      click("stop", () => {
        cancel = true;
        $("stop").textContent = "Canceling…";
      });
      if (live) {
        dialog.insertAdjacentHTML(
          "beforeend",
          '<button id="s-stopAI" class="outline">Pause AI control</button>',
        );
        click("stopAI", () => {
          const btn = document.getElementById("live-pause")!;
          if (btn.ariaPressed !== "true") btn.click();
        });
      }
    }
    return (v: number) => {
      dialog.querySelector("progress")!.value = v;
      $("percent").textContent = Math.round(100 * v) + " %";
    };
  }
  dialog.oncancel = (e) => {
    if (busy) {
      e.preventDefault();
      cancel = true;
    }
  };
  function done() {
    busy = false;
    dialog.close();
  }
  function fail(e: unknown) {
    busy = false;
    popup(
      "Operation interrupted",
      "<p>" + safe(e instanceof Error ? e.message : String(e)) + "</p>",
    );
  }
  const disk = $("disk");
  const gate = (e: BeforeUnloadEvent) => {
    if (writes.dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  const writes = queue<ReturnType<typeof bundle>>(
    (pack) => storage("last", "write", pack),
    (state) => {
      disk.dataset.state = state;
      disk.querySelector("span")!.textContent =
        state === "pending"
          ? "Saving…"
          : state === "saved"
            ? "Saved on this device"
            : "Save failed";
      disk.querySelector("div")!.hidden = state !== "error";
      if (state === "saved") window.removeEventListener("beforeunload", gate);
      else window.addEventListener("beforeunload", gate);
      if (state === "error") notice("Save failed. Download a copy.");
    },
  );
  click("retryDisk", () => void writes.flush());
  click("localCopy", () => projectFile());
  if (!live)
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void writes.flush();
    });
  function persist() {
    if (live) {
      connection?.push();
      return;
    }
    writes.push(bundle(snapshot(s), assets));
  }
  function checkpoint() {
    pause();
    if (live) return;
    undo.push(snapshot(s));
    if (undo.length > 55) undo.shift();
    redo.length = 0;
  }
  function commit() {
    sync();
    persist();
  }
  function change(fn: () => void) {
    checkpoint();
    fn();
    commit();
  }
  function replace(v: Project) {
    checkpoint();
    s = v;
    ids = [];
    clearFilter();
    selected = v.target || v.items[0]?.id || "";
    point = 0;
    f = 0;
    pane = selected ? "object" : "cam";
    mode = "edit";
    commit();
    view.orbit.target.set(0, 1.4, 0);
    view.edit.position.set(7.7, 6.1, 10.4);
    view.orbit.update();
  }
  let ids: string[] = selected ? [selected] : [],
    multiMode = false,
    allowGroup = true;
  const filtered = () => {
    const kind = input("kind").value,
      needle = input("filter").value.trim().toLowerCase();
    if (!kind && !needle) return s.items;
    return s.items.filter(
      (o) =>
        (!kind || o.kind === kind) &&
        (!needle ||
          (o.name + " " + kinds[o.kind]).toLowerCase().includes(needle)),
    );
  };
  function choose(next: string[]) {
    ids = next;
    selected = ids.at(-1) || "";
    pane = selected ? "object" : "cam";
    mode = "edit";
  }
  function pick(id: string, multi = false) {
    choose(
      !id
        ? []
        : multi || multiMode
          ? ids.includes(id)
            ? ids.filter((i) => i !== id)
            : [...ids, id]
          : [id],
    );
    sync();
  }
  function clearFilter() {
    input("filter").value = "";
    input("kind").value = "";
  }
  type Row = {
    id: string;
    name: string;
    kind: Kind;
    hidden: boolean;
    target: boolean;
    on: boolean;
    multi: boolean;
  };
  let previousRows: Row[] = [];
  function tree() {
    const found = filtered(),
      visible = new Set(found.map((o) => o.id)),
      chosenIds = new Set(ids),
      outside = ids.filter((id) => !visible.has(id)).length;
    allowGroup = outside === 0;
    $("results").textContent =
      found.length +
      " / " +
      s.items.length +
      " · " +
      ids.length +
      " selected" +
      (outside ? " · " + outside + " outside filter" : "");
    $("clearSel").hidden = !ids.length;
    $("multi").ariaPressed = String(multiMode);
    $("multi").classList.toggle("on", multiMode);
    $("targetFind").toggleAttribute("disabled", !s.target);
    $("groups").innerHTML = (s.groups || [])
      .map(
        (g) =>
          '<button data-group="' +
          g.id +
          '">' +
          safe(g.name) +
          " · " +
          g.members.length +
          "</button>",
      )
      .join("");
    const numbers = new Map<string, number>(),
      names = new Set<string>(),
      duplicates = new Set<string>();
    s.items.forEach((o, i) => {
      numbers.set(o.id, i + 1);
      if (names.has(o.name)) duplicates.add(o.name);
      names.add(o.name);
    });
    const rows: Row[] = found.map((o) => ({
      id: o.id,
      name: o.name + (duplicates.has(o.name) ? " · " + numbers.get(o.id) : ""),
      kind: o.kind,
      hidden: !!o.hidden,
      target: o.id === s.target,
      on: chosenIds.has(o.id),
      multi: multiMode,
    }));
    const list = $("tree");
    const html = (o: Row) => {
      const label = o.name,
        on = o.on;
      return (
        '<div class="s-node ' +
        (on ? "chosen" : "") +
        '"><button data-pick="' +
        o.id +
        '" aria-pressed="' +
        on +
        '">' +
        (multiMode
          ? '<i aria-hidden="true">' + (on ? "☑" : "☐") + "</i>"
          : ico(sym[o.kind], 15)) +
        "<span>" +
        safe(label) +
        "</span>" +
        (o.target ? ico(Target, 14) : "") +
        '</button><button aria-label="' +
        (o.hidden ? "Show " : "Hide ") +
        safe(label) +
        '" data-hide="' +
        o.id +
        '">' +
        ico(o.hidden ? EyeOff : Eye, 14) +
        "</button></div>"
      );
    };
    if (!rows.length)
      list.innerHTML =
        "<p>" +
        (s.items.length ? "No results" : "Add a shape or drop a model here.") +
        "</p>";
    else if (
      rows.length !== previousRows.length ||
      rows.some((o, i) => o.id !== previousRows[i].id)
    ) {
      list.innerHTML = rows.map(html).join("");
    } else {
      rows.forEach((row, i) => {
        const b = previousRows[i];
        if (
          row.name !== b.name ||
          row.kind !== b.kind ||
          row.hidden !== b.hidden ||
          row.target !== b.target ||
          row.on !== b.on ||
          row.multi !== b.multi
        ) {
          const node = list.children[i],
            focused = node.contains(document.activeElement)
              ? node.firstElementChild === document.activeElement
                ? 0
                : 1
              : -1;
          node.outerHTML = html(row);
          if (focused >= 0)
            (list.children[i].children[focused] as HTMLElement).focus({
              preventScroll: true,
            });
        }
      });
    }
    previousRows = rows;
  }
  const refreshFilter = () => {
    tree();
    if (ids.length > 1) fields();
    view.invalidate();
  };
  input("filter").oninput = refreshFilter;
  input("kind").onchange = refreshFilter;
  click("allFilter", () => {
    clearFilter();
    refreshFilter();
  });
  click("multi", () => {
    multiMode = !multiMode;
    tree();
    fields();
  });
  click("clearSel", () => {
    multiMode = false;
    choose([]);
    sync();
  });
  click("targetFind", () => {
    if (!s.target) return;
    clearFilter();
    choose([s.target]);
    sync();
    view.fit();
    $("tree").querySelector(".chosen")?.scrollIntoView({ block: "nearest" });
  });
  $("groups").onclick = (e) => {
    const id = (e.target as HTMLElement).closest("button")?.dataset.group;
    if (id) {
      clearFilter();
      const group = groupById(s, id);
      multiMode = group.members.length === 1;
      choose([...group.members]);
      sync();
    }
  };
  function erase(selectedIds: string[]) {
    const detached = selectedIds.includes(s.target);
    if (detached) {
      s.aim = view.targetPoint();
      s.target = "";
    }
    removeMembers(s, selectedIds);
    const removed = new Set(selectedIds);
    s.items = s.items.filter((o) => !removed.has(o.id));
    choose(s.items.length ? [s.items.at(-1)!.id] : []);
    if (detached)
      notice("Target removed. The camera will keep its last aim point.");
  }
  function groupFields(box: HTMLElement) {
    const members = new Set(ids);
    const g = s.groups?.find(
      (a) =>
        a.members.length === ids.length &&
        a.members.every((id) => members.has(id)),
    );
    const hidden = s.items.filter((o) => members.has(o.id) && o.hidden).length;
    const blocked = !allowGroup;
    box.innerHTML =
      "<h2>" + ids.length + " objects · " + hidden + " hidden</h2>";
    if (blocked) {
      box.insertAdjacentHTML(
        "beforeend",
        '<p>Some selected objects are filtered out. Show all or narrow the selection before editing.</p><button id="s-showAll">Show all</button><button id="s-onlyResults">Keep matches</button>',
      );
      click("showAll", () => {
        clearFilter();
        sync();
      });
      click("onlyResults", () => {
        const visible = new Set(filtered().map((o) => o.id));
        choose(ids.filter((id) => visible.has(id)));
        sync();
      });
      return;
    }
    box.insertAdjacentHTML(
      "beforeend",
      `<label>Group name<input id="s-groupName" maxlength="70" value="${safe(g?.name || "Group " + ((s.groups?.length || 0) + 1))}"></label>
 <div class="s-row"><button id="s-makeGroup" class="outline">${g ? "Rename" : "Group objects"}</button>${g ? '<button id="s-dissolve">Ungroup</button>' : ""}</div>
 <div class="s-label">At frame <span id="s-groupTime">${f}</span> · shared pivot</div>
 ${["Move · m", "Rotation · °"].map((title, i) => "<div>" + title + '</div><div class="s-xyz">' + ["X", "Y", "Z"].map((a, j) => "<label>" + a + '<input type="number" step="any" id="s-delta' + (3 * i + j) + '" value="0" aria-label="' + title + " " + a + '"></label>').join("") + "</div>").join("")}
 <label>Uniform scale ×<input type="number" id="s-factor" value="1" min="0.001" step="0.1"></label>
 <button class="primary" id="s-applyGroup">Apply to selection</button>
 <div class="s-row"><button id="s-batchCopy">Duplicate</button><button id="s-batchHide">${hidden === ids.length ? "Show" : "Hide"}</button></div>
 <button id="s-batchDelete" class="outline">Delete ${ids.length} objects</button>
 <p>Moving adds one key per changed object, including hidden ones. Press Esc during a drag to cancel.</p>`,
    );
    click("makeGroup", () => {
      const name = input("groupName").value.trim();
      if (!name) return notice("Enter a group name.");
      if (
        !g &&
        s.groups?.some((v) => v.members.some((id) => ids.includes(id))) &&
        !confirm("Move these objects out of their current groups?")
      )
        return;
      change(() => {
        if (g) g.name = name;
        else makeGroup(s, { id: uid(), members: [...ids], name }, true);
      });
    });
    if (g)
      click("dissolve", () =>
        change(() => (s.groups = s.groups?.filter((v) => v !== g))),
      );
    click("applyGroup", () => {
      const val = (i: number) => input("delta" + i).valueAsNumber;
      const draft = snapshot(s);
      try {
        if (
          transform(groupBase(draft, ids, f), {
            offset: [val(0), val(1), val(2)],
            turn: [val(3), val(4), val(5)],
            factor: input("factor").valueAsNumber,
          })
        )
          change(() => (s = draft));
      } catch (e) {
        notice(String(e));
      }
    });
    click("batchCopy", () => change(() => choose(duplicate(s, ids))));
    click("batchHide", () =>
      change(() =>
        s.items.forEach((o) => {
          if (members.has(o.id)) o.hidden = hidden !== ids.length;
        }),
      ),
    );
    click("batchDelete", () => {
      if (confirm("Delete " + ids.length + " objects?"))
        change(() => erase(ids));
    });
  }
  const view = viewport(
    $("view"),
    $("mon").querySelector("canvas")!,
    () => ({ s, selected, ids, f, mode, point, grid, allowGroup }),
    {
      select: pick,
      commitGroup: (before) => {
        if (!live) {
          undo.push(before);
          if (undo.length > 55) undo.shift();
          redo.length = 0;
        }
        commit();
      },
      start: checkpoint,
      modify: (v) => {
        const o = current();
        if (o) {
          setPose(o, f, v);
          updateNumbers();
        }
      },
      end: commit,
      path: (path, idx) => {
        change(() => {
          s.path = path;
          point = idx;
          f = 0;
        });
        notice("Path saved · " + path.length + " points");
      },
      pick: (i) => {
        point = i;
        fields();
        view.invalidate();
      },
      notice,
    },
  );
  function prune() {
    const keep = new Set<string>();
    for (const project of [s, ...undo, ...redo]) {
      if (project.back) keep.add(project.back);
      for (const obj of project.items) if (obj.asset) keep.add(obj.asset);
    }
    for (const id of Object.keys(assets)) if (!keep.has(id)) delete assets[id];
    desk.dataset.resources = String(disposeUnused(keep));
  }
  function sync() {
    if (!current()) selected = "";
    const present = new Set(s.items.map((o) => o.id));
    ids = ids.filter((id) => present.has(id));
    if (!selected || !ids.includes(selected)) ids = selected ? [selected] : [];

    f = Math.min(f, total());
    point = Math.max(0, Math.min(point, s.path.length - 1));
    view.reconcile();
    prune();
    $("project").querySelector("span")!.textContent = s.name;
    if (!live)
      for (const [id, b] of [
        ["undo", !undo.length],
        ["redo", !redo.length],
      ] as const)
        $(id).toggleAttribute("disabled", b);
    for (const k of ["edit", "draw", "camera"])
      $(k).classList.toggle("act", k === mode);
    $("grid").classList.toggle("on", grid);
    $("grid").ariaPressed = String(grid);
    $("loop").classList.toggle("on", loop);
    $("loop").ariaPressed = String(loop);
    for (const k of ["edit", "draw", "camera"])
      $(k).ariaPressed = String(k === mode);

    $("transform").hidden = mode !== "edit" || !current() || current()!.hidden;
    for (const k of ["translate", "rotate", "scale"])
      $(k).classList.toggle("act", view.gizmo.mode === k);
    $("tip").textContent =
      mode === "draw"
        ? "Draw on the ground · Drag a point to adjust"
        : mode === "camera"
          ? "CAM 01  /  " + ratios[s.ratio]
          : "Drag to orbit · Right-drag to pan";
    $("mon").hidden = mode === "camera";
    $("mon").classList.toggle("portrait", s.ratio === 1);
    $("mon").querySelector("em")!.textContent = ratios[s.ratio];
    $("view").dataset.mode = mode;
    $("count").textContent = String(s.items.length);
    tree();
    $("ruler").innerHTML = Array.from(
      { length: 7 },
      (_, i) =>
        "<small>" + Number(((i * s.duration) / 6).toFixed(1)) + " s</small>",
    ).join("");
    input("scrub").max = String(total());
    fields();
    timeline();
    update();
  }
  function timeline() {
    const o = current(),
      keys = o ? keyTimes(o) : [];
    $("bars").innerHTML = keys
      .map((n) => '<i style="left:' + (100 * n) / total() + '%"></i>')
      .join("");
    $("keycount").textContent = o
      ? keys.length + " key" + (keys.length > 1 ? "s" : "")
      : "Select an object";
    for (const k of ["key", "prev", "follow"])
      $(k).toggleAttribute("disabled", !o);
  }
  function update() {
    if (ids.length > 1 && document.getElementById("s-groupTime"))
      $("groupTime").textContent = String(f);
    $("time").textContent = [Math.floor(f / 24), f % 24]
      .map((z) => String(z).padStart(2, "0"))
      .join(":");
    $("length").textContent = "/ " + s.duration + " s";
    input("scrub").value = String(f);
    $("head").style.left = (f / total()) * 100 + "%";
    for (const k of ["key", "prev", "follow"])
      $(k).toggleAttribute("disabled", !current() || ids.length > 1);
    $("unkey").toggleAttribute(
      "disabled",
      ids.length > 1 || !f || !current()?.keys[f],
    );
    $("key").classList.toggle("on", !!current()?.keys[f]);
    $("key").ariaPressed = String(!!current()?.keys[f]);
    updateNumbers();
    view.invalidate();
  }
  function updateNumbers() {
    const o = current();
    if (!o || pane !== "object") return;
    const pose = sample(o, f);
    $("fields")
      .querySelectorAll<HTMLInputElement>("[data-pose]")
      .forEach((x) => {
        const v = pose[x.dataset.pose as keyof Pose][Number(x.dataset.axis)];
        if (x !== document.activeElement) x.value = String(fmt(v));
      });
  }
  function setMode(m: Mode) {
    mode = m;
    if (m === "draw") {
      pause();
      pane = "cam";
      view.extent([...s.path, ...s.items.map((o) => sample(o, f).p)]);
    }
    if (m === "edit" && selected) pane = "object";
    if (m === "camera") pane = "cam";
    sync();
  }
  function updatePlaybackButton() {
    const control = $("play");
    const action = playing ? "Pause" : "Play";
    control.innerHTML = ico(playing ? Pause : Play);
    control.title = action;
    control.ariaLabel = action;
    control.ariaPressed = String(playing);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(tickId);
    updatePlaybackButton();
  }
  function jump(n: number) {
    pause();
    f = Math.max(0, Math.min(total(), n));
    update();
  }
  function tick(now: number) {
    if (!playing) return;
    const n = Math.floor((now - timestamp) * 0.024);
    if (n >= total() && !loop) return jump(total());
    const next = n % total();
    if (f !== next) {
      f = next;
      update();
    }
    tickId = requestAnimationFrame(tick);
  }
  function play() {
    if (playing) return pause();
    if (f === total()) f = 0;
    playing = true;
    timestamp = performance.now() - f / 0.024;
    updatePlaybackButton();
    tickId = requestAnimationFrame(tick);
  }
  const triples = (
    caption: string,
    k: string,
    values: number[],
    type: string,
  ) =>
    `<div class="s-label">${caption}</div><div class="s-xyz">${values.map((v, i) => `<label>${"XYZ"[i]}<input aria-label="${caption} ${"XYZ"[i]}" type="number" step="${k === "r" ? 5 : 0.1}" data-${type}="${k}" data-axis="${i}" value="${fmt(v)}"></label>`).join("")}</div>`;
  const range = (
    key: string,
    name: string,
    value: number,
    min: number,
    max: number,
    step = 1,
    unit = "",
  ) =>
    `<label class="s-range">${name}<output>${fmt(value)}${unit}</output><input data-range="${key}" data-unit="${unit}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  const line = (name: string, html: string) =>
    '<label class="s-line">' + name + html + "</label>";
  const select = (
    k: string,
    title: string,
    a: readonly string[],
    idx: number,
  ) => line(title, `<select id="s-${k}">${opts(a, idx)}</select>`);
  const check = (k: string, title: string, v: boolean) =>
    line(title, `<input type="checkbox" id="s-${k}" ${v ? "checked" : ""}>`);
  const fill = (k: string, title: string, v: string) =>
    line(title, `<input type="color" id="s-${k}" value="${v}">`);
  function fields() {
    const box = $("fields"),
      o = current();
    $("tabs")
      .querySelectorAll("button")
      .forEach((b) => {
        b.classList.toggle("act", b.dataset.pane === pane);
        b.ariaPressed = String(b.dataset.pane === pane);
      });
    if (
      pane === "object" &&
      (ids.length > 1 ||
        (ids.length === 1 &&
          s.groups?.some(
            (g) => g.members.length === 1 && g.members[0] === selected,
          ) &&
          multiMode))
    ) {
      groupFields(box);
      return;
    }
    if (pane === "object") {
      if (!o) {
        box.innerHTML =
          "<p>Select an object in the 3D view or add a shape.</p>";
        return;
      }
      const pose = sample(o, f),
        clips = view.actors.get(o.id)?.clips || [];
      box.innerHTML = `<div class="s-row"><input id="s-rename" maxlength="70" aria-label="Object name" value="${safe(o.name)}">${button("clone", "Duplicate", Copy)}${button("delete", "Delete", Trash2)}</div>
 ${o.kind === "asset" ? "" : fill("paint", "Color", o.color)}
 <button class="outline ${s.target === o.id ? "on" : ""}" aria-pressed="${s.target === o.id}" id="s-aim">${ico(Target)} ${s.target === o.id ? "Camera target" : "Follow this object"}</button>
 ${triples("Position · m", "p", pose.p, "pose")}${triples("Rotation · °", "r", pose.r, "pose")}${triples("Scale", "s", pose.s, "pose")}
 ${clips.length ? select("clip", "Animation", ["None", ...clips], o.clip + 1) : ""}
 ${o.kind === "person" ? '<details id="s-pose"><summary>Pose joints</summary>' + ["Right arm", "Left arm", "Right thigh", "Left thigh", "Right knee", "Left knee"].map((a, i) => line(a, '<input type="number" step="5" min="-180" max="180" data-pose="j" data-axis="' + i + '" value="' + pose.j[i] + '">')).join("") + "</details>" : ""}
 <p>Move the playhead and adjust the object to create a keyframe there.</p>
 ${button("trace", "Draw camera path", PenTool, "Draw camera path", "primary")}`;
      input("rename").onchange = () =>
        change(() => (o.name = input("rename").value.trim() || kinds[o.kind]));
      click("clone", () =>
        change(() => {
          const v = structuredClone(o);
          v.id = uid();
          v.name += " · copy";
          Object.values(v.keys).forEach((k) => (k.p[0] += 1.5));
          s.items.push(v);
          selected = v.id;
        }),
      );
      click("delete", () =>
        change(() => {
          erase([o.id]);
        }),
      );
      click("aim", () =>
        change(() => {
          s.target = s.target === o.id ? "" : o.id;
          s.aim = s.target ? [0, 0, 0] : [0, 1, 0];
        }),
      );
      click("trace", () => setMode("draw"));
      if (clips.length)
        input("clip").onchange = () =>
          change(() => (o.clip = +input("clip").value - 1));
    } else if (pane === "cam") {
      box.innerHTML = `
 ${button("trace", "Draw path", PenTool, mode === "draw" ? "Finish drawing" : "Draw by hand", "primary")}
 ${select("preset", "Path", ["Custom", "Fixed", ...shots.slice(0, 10).map((p) => p[0])], 0)}
 <div class="s-row">${button("capture", "Save 3D view position", Camera, "Add 3D view", "outline")}${button("flip", "Reverse path", Repeat2, "", s.reverse ? "on" : "")}</div>
 <div class="s-row">${select(
   "point",
   "Point",
   s.path.map((v, i) => i + 1 + " / " + s.path.length),
   point,
 )}${button("more", "Insert after", Plus)}${button("less", "Delete point", Trash2)}</div>
 ${triples("Camera point · m", "path", s.path[point], "vector")}
 ${range("height", "Path height", s.path[point][1], Math.min(0, s.path[point][1]), Math.max(20, s.path[point][1]), 0.1, " m")}
 ${select("target", "Look at", ["Fixed point", ...s.items.map((a) => a.name)], s.items.findIndex((i) => i.id === s.target) + 1)}
 ${triples(s.target ? "Target offset" : "Aim · m", "aim", s.aim, "vector")}
 ${range("fov", "Vertical field of view", s.fov, 15, 100, 1, "°")}
 ${check("ease", "Ease in and out", s.ease)}
 ${range("duration", "Duration", s.duration, 1, 60, 1, " s")}
 ${select("ratio", "Aspect ratio", ratios, s.ratio)}${check("clay", "Clay render", s.clay)}
 ${button("track", "Estimate camera motion from video", Film, "Video motion", "outline")}
 ${s.motion.length ? range("strength", "Video influence", s.strength, 0, 150, 1, " %") + button("clear", "Clear video motion", X, "Remove motion") : ""}`;
      click("trace", () => setMode(mode === "draw" ? "edit" : "draw"));
      click("flip", () => change(() => (s.reverse = !s.reverse)));
      click("capture", () =>
        change(() => {
          s.path.push(view.edit.position.toArray() as V);
          point = s.path.length - 1;
        }),
      );
      input("target").onchange = () =>
        change(() => {
          s.target = s.items[+input("target").value - 1]?.id || "";
          s.aim = s.target ? [0, 0, 0] : [0, 1, 0];
        });
      input("preset").onchange = () => {
        const n = +input("preset").value;
        if (!n) return;
        change(() => {
          const tgt = s.items.find((o) => o.id === s.target);
          s.path =
            n === 1
              ? [s.path[point]]
              : route(n - 2, tgt ? sample(tgt, 0).p : [0, 0, 0]);
          point = 0;
          f = 0;
        });
        if (mode === "draw") view.fit();
      };
      input("point").onchange = () => {
        point = +input("point").value;
        fields();
        view.invalidate();
      };
      click("more", () =>
        change(() => {
          const a = vec(s.path[point]),
            b = s.path[point + 1];
          if (b) a.lerp(vec(b), 0.5);
          else a.x += 1;
          s.path.splice(++point, 0, a.toArray() as V);
        }),
      );
      $("less").toggleAttribute("disabled", s.path.length === 1);
      click("less", () => change(() => s.path.splice(point, 1)));
      for (const k of ["ease", "clay"] as const)
        input(k).onchange = () => change(() => (s[k] = input(k).checked));
      input("ratio").onchange = () =>
        change(() => (s.ratio = +input("ratio").value));
      click("track", () =>
        popup(
          "Motion from video",
          '<p>Choose a continuous shot up to 60 seconds long. TAKE estimates pan, tilt, zoom and roll from the whole image. Moving subjects and cuts can affect the result. The estimate adds motion to the path and adjusts the scene duration.</p><button class="primary" id="s-analyze">Choose a video</button>',
        ),
      );
      if (s.motion.length) click("clear", () => change(() => (s.motion = [])));
    } else {
      box.innerHTML =
        select("env", "World", envs, s.env) +
        button(
          "panorama",
          "Import background",
          ImageIcon,
          "Import image",
          "outline",
        ) +
        (s.env === 4
          ? button("removeBack", "Delete background", Trash2, "Remove image")
          : "") +
        (s.env === 0 ? fill("sky", "Sky", s.sky) : "") +
        ([0, 4].includes(s.env) ? fill("ground", "Ground", s.ground) : "") +
        range("light", "Light", s.light, 0, 8, 0.1) +
        range("angle", "Sun direction", s.angle, -180, 180, 1, "°") +
        "<p>Drop a model into the scene for a 3D environment. Images act as fixed backgrounds.</p>";
      input("env").onchange = () => {
        const n = +input("env").value;
        if (n === 4 && !s.back) {
          input("image").click();
          fields();
        } else change(() => (s.env = n));
      };
      click("panorama", () => input("image").click());
      if (s.env === 4)
        click("removeBack", () =>
          change(() => {
            s.env = 0;
            s.back = "";
          }),
        );
    }
  }
  function resizeTime(n: number) {
    if (n === s.duration) return;
    try {
      const next = retime(s, n);
      change(() => {
        f = Math.round((f * n) / s.duration);
        s = next;
      });
    } catch (e) {
      fields();
      if (!(e instanceof Collision)) return fail(e);
      popup(
        "Two poses overlap",
        "<p>" +
          safe(e.message) +
          "</p><p>The shot is unchanged.</p>" +
          (e.suggestion === s.duration
            ? ""
            : '<button id="s-altTime">Apply ' + e.suggestion + " s</button>") +
          '<button id="s-timeCancel">Keep ' +
          s.duration +
          " s</button>",
      );
      if (e.suggestion !== s.duration)
        click("altTime", () => {
          done();
          resizeTime(e.suggestion);
        });
      click("timeCancel", done);
    }
  }
  let slider: HTMLInputElement | null = null,
    baseHeights: number[] = [];
  $("fields").addEventListener("input", (e) => {
    const x = e.target as HTMLInputElement;
    if (x.type !== "range" && x.type !== "color") return;
    if (slider !== x) {
      if (x.dataset.range !== "duration") checkpoint();
      slider = x;
      baseHeights = s.path.map((v) => v[1]);
    }
    const key = x.dataset.range as
      "angle" | "light" | "fov" | "strength" | "duration";
    if (key) {
      x.previousElementSibling!.textContent = x.value + x.dataset.unit;
      if (x.dataset.range === "height") {
        s.path.forEach(
          (v, i) =>
            (v[1] = baseHeights[i] + Number(x.value) - baseHeights[point]),
        );
      } else if (key !== "duration") s[key] = +x.value;
    } else if (x.id === "s-paint" && current()) current()!.color = x.value;
    else if (x.id === "s-ground") s.ground = x.value;
    else if (x.id === "s-sky") s.sky = x.value;
    view.invalidate();
  });
  $("fields").addEventListener("change", (e) => {
    const x = e.target as HTMLInputElement,
      k = x.dataset.pose as keyof Pose,
      idx = Number(x.dataset.axis),
      v = x.dataset.vector;
    if (x.type === "range" || x.type === "color") {
      if (x.dataset.range === "duration") {
        slider = null;
        resizeTime(+x.value);
        connection?.report();
        return;
      }
      slider = null;
      commit();
      return;
    }
    if (x.type !== "number") return;
    const n = Math.max(-5000, Math.min(5000, Number(x.value) || 0));
    if (v) {
      checkpoint();
      (v === "path" ? s.path[point] : s.aim)[idx] = n;
      x.value = String(n);
      view.invalidate();
      persist();
      $("undo").removeAttribute("disabled");
      $("redo").setAttribute("disabled", "");
      if (v === "path" && idx === 1) {
        const ht = $("fields").querySelector<HTMLInputElement>(
          "[data-range=height]",
        )!;
        ht.min = String(Math.min(n, 0));
        ht.max = String(Math.max(n, 20));
        ht.value = String(n);
        ht.previousElementSibling!.textContent = n + " m";
      }
    }
    if (k && current()) {
      checkpoint();
      const o = current()!,
        pose = sample(o, f);
      pose[k][idx] =
        k === "s"
          ? Math.max(0.01, n)
          : k === "j"
            ? Math.max(-180, Math.min(180, n))
            : n;
      x.value = String(pose[k][idx]);
      setPose(o, f, pose);
      timeline();
      update();
      persist();
      $("undo").removeAttribute("disabled");
      $("redo").setAttribute("disabled", "");
    }
  });
  function insert(scene: Project, kind: Kind, id = "", name = "") {
    const index = scene.items.length;
    const p: V = index
      ? [((index % 4) - 1.5) * 1.8, 0, 1.2 + Math.floor(index / 4) * 1.5]
      : [0, 0, 0];
    if (!scene.items.some((o) => o.keys[0].p[0] === 0 && o.keys[0].p[2] === 0))
      p.splice(0, 3, 0, 0, 0);
    const o = item(
      kind,
      p,
      kind === "tree"
        ? "#477b67"
        : kind === "rock"
          ? "#a56251"
          : kind === "person" || kind === "car"
            ? "#f95327"
            : "#c3d1ea",
    );
    o.asset = id;
    if (name) o.name = name;
    scene.items.push(o);
    if (index === 0 || id) {
      scene.target = o.id;
      scene.aim = [0, 0, 0];
    }
    return o.id;
  }
  function add(kind: Kind) {
    choose([insert(s, kind)]);
    clearFilter();
  }
  desk
    .querySelectorAll<HTMLButtonElement>("[data-kind]")
    .forEach(
      (b) => (b.onclick = () => change(() => add(b.dataset.kind as Kind))),
    );
  $("tree").onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (b?.dataset.pick) {
      pick(b.dataset.pick, e.shiftKey);
      if (mode !== "edit") setMode("edit");
    }
    if (b?.dataset.hide)
      change(() => {
        const o = s.items.find((o) => o.id === b.dataset.hide)!;
        o.hidden = !o.hidden;
      });
  };
  $("tabs").onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (b) {
      pane = b.dataset.pane!;
      fields();
    }
  };
  for (const k of ["translate", "rotate", "scale"] as const)
    click(k, () => {
      view.gizmo.setMode(k);
      sync();
    });
  for (const k of ["edit", "draw", "camera"] as const)
    click(k, () => {
      setMode(k);
      $("view").focus({ preventScroll: true });
    });
  click("mon", () => setMode("camera"));
  click("grid", () => {
    grid = !grid;
    sync();
  });
  click("fit", () => {
    if (mode === "camera") setMode("edit");
    view.fit();
  });
  click("full", () => desk.classList.toggle("maximize", (full = !full)));
  click("loop", () => {
    loop = !loop;
    $("loop").classList.toggle("on", loop);
    $("loop").ariaPressed = String(loop);
  });
  click("play", play);
  click("start", () => jump(0));
  click("last", () => jump(total()));
  input("scrub").oninput = () => jump(+input("scrub").value);
  click("key", () => {
    const o = current();
    if (o) change(() => setPose(o, f, sample(o, f)));
  });
  click("unkey", () => {
    if (f && current()) change(() => setPose(current()!, f));
  });
  click("prev", () => {
    const o = current();
    if (o)
      jump(
        keyTimes(o)
          .reverse()
          .find((x) => x < f) ?? 0,
      );
  });
  click("follow", () => {
    const o = current();
    if (o) jump(keyTimes(o).find((x) => x > f) ?? total());
  });
  for (const [k, from, to] of [
    ["undo", undo, redo],
    ["redo", redo, undo],
  ] as const)
    click(k, () => {
      if (connection) return connection.history(k as string);
      if (!from.length) return;
      pause();
      to.push(s);
      s = from.pop()!;
      if (!current()) selected = s.items.at(-1)?.id || "";
      commit();
    });
  click("quick", () => {
    pause();
    quick();
  });
  click("new", () => {
    if (connection) return connection.create();
    replace(template(0));
    notice("Empty scene · Undo restores the previous one");
  });
  function projectFile() {
    saveFile(
      new Blob([JSON.stringify(bundle(s, assets))], {
        type: "application/json",
      }),
      s.name + ".take.json",
    );
  }
  click("save", projectFile);
  click("project", () => {
    popup(
      "3D project",
      `<label>Project name<input id="s-title" maxlength="60" value="${safe(s.name)}"></label><button id="s-renameProject" class="primary">Rename</button>
 ${button("store", "Download project", Save, "Download with assets", "outline")}
 ${button("read", "Open scene", FolderOpen, "Open a TAKE file", "outline")}
 <p>Includes 3D assets and background. This browser remembers the last scene when local storage is available.</p>`,
    );
    click("renameProject", () => {
      change(() => (s.name = input("title").value.trim() || s.name));
      done();
    });
    click("store", projectFile);
    click("read", () => input("load").click());
  });
  async function openScene(x: unknown) {
    const data = unpack(x);
    const local: Assets = {},
      refs = new Map<string, string>();
    const rename = (key: string) => {
      if (!key) return "";
      if (!refs.has(key)) {
        const files = data.assets[key];
        const id = reuse(files, assets) || reuse(files, local) || uid();
        local[id] = assets[id] || files;
        refs.set(key, id);
      }
      return refs.get(key)!;
    };
    data.scene.back = rename(data.scene.back);
    data.scene.items.forEach((o) => (o.asset = rename(o.asset)));
    if (live) checkImport(bundle(data.scene, local));
    await hydrate(local);
    Object.assign(assets, local);
    replace(data.scene);
  }
  async function files(list: File[]) {
    if (!list.length || busy) return;
    work("Opening…");
    try {
      if (list.length === 1 && /\.(take|json)$/i.test(list[0].name)) {
        await openScene(JSON.parse(await list[0].text()));
        done();
        return;
      }
      const data = await Promise.all(list.map(read));
      const meshes = data.filter((a) => meshFile.test(a.name));
      const resources = data.filter((a) => !meshFile.test(a.name));
      const picture =
        list.length === 1 && /\.(png|jpe?g|webp)$/i.test(list[0].name);
      if (!meshes.length && !picture)
        throw Error(
          "Choose a GLB, glTF, OBJ, FBX or STL model, a TAKE file or an image.",
        );
      const incoming: Assets = {};
      if (picture) incoming[reuse(resources, assets) || uid()] = resources;
      else
        for (const m of meshes) {
          const media = [m, ...resources];
          incoming[reuse(media, assets) || uid()] = media;
        }
      const draft = snapshot(s);
      let added = "";
      for (const [id, arr] of Object.entries(incoming)) {
        if (picture) {
          draft.env = 4;
          draft.back = id;
        } else added = insert(draft, "asset", id, arr[0].name);
      }
      if (live) checkImport(bundle(draft, { ...assets, ...incoming }));
      await hydrate(incoming);
      Object.assign(assets, incoming);
      change(() => {
        s = draft;
        if (picture) pane = "env";
        else {
          choose([added]);
          clearFilter();
        }
      });
      done();
      notice(
        picture
          ? "Background applied"
          : "Import complete · Adjust height and scale as needed",
      );
    } catch (e) {
      prune();
      fail(e);
    }
  }
  for (const id of ["files", "image", "load"])
    input(id).onchange = () => {
      const x = input(id);
      files(Array.from(x.files || []));
      x.value = "";
    };
  click("import", () => input("files").click());
  desk.ondragover = (e) => {
    e.preventDefault();
    $("drop").hidden = false;
  };
  desk.ondragleave = (e) => {
    if (!desk.contains(e.relatedTarget as Node)) $("drop").hidden = true;
  };
  desk.ondrop = (e) => {
    e.preventDefault();
    $("drop").hidden = true;
    files(Array.from(e.dataTransfer?.files || []));
  };
  dialog.addEventListener("click", (e) => {
    if ((e.target as Element).closest("#s-analyze")) input("video").click();
  });
  input("video").onchange = async () => {
    const file = input("video").files?.[0];
    if (!file) return;
    input("video").value = "";
    const progress = work("Analyzing motion", true);
    try {
      const result = await track(file, progress, () => cancel);
      const next = retime(s, result.duration);
      change(() => {
        s = next;
        s.motion = result.motion;
        s.strength = 100;
        f = 0;
        mode = "camera";
      });
      done();
      notice("Motion applied · Adjust its influence in Camera");
    } catch (e) {
      fail(e);
    }
  };
  click("help", () => showStudioGuide(popup));
  const shared = !!document.querySelector("meta[name=take-library]");
  async function request(ref = "", method = "GET", body?: string) {
    const response = await fetch("/scenes" + (ref ? "/" + ref : ""), {
      method,
      body,
      headers: {
        "X-Take-Studio": "1",
        "X-Take-Owner":
          method === "DELETE" ? localStorage.getItem("owner-" + ref) || "" : "",
      },
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Library unavailable.");
    return data;
  }
  async function receive(ref: string) {
    work("Loading scene…");
    try {
      const incoming = await request(ref);
      await openScene(incoming);
      done();
    } catch (e) {
      fail(e);
    }
  }
  async function gallery() {
    const keys: string[] = await storage("", "list").catch(() => []);
    popup(
      "Library",
      `<div class="s-label">Templates to remix</div>
 <div class="s-catalog">${[1, 2, 3, 4].map((n) => `<button data-template="${n}">${ico([Box, PersonStanding, Car, Package, Film][n])}${template(n).name}</button>`).join("")}</div>
 ${button("addShelf", "Keep this scene", Plus, "Save to my library", "primary")}
 <div id="s-local"></div>
 <div class="s-label">Share a scene</div>
 ${button("receive", "Load project", FolderOpen, "Import a TAKE project", "outline")}
 ${button("send", "Send a copy", Share2, "Export remix file", "outline")}
 ${shared ? '<div class="s-label">Group scenes</div><button id="s-publish" class="outline">Share with group</button><div id="s-group"></div>' : "<p>Share the file so others can edit their own copy. The group gallery requires the TAKE server.</p>"}`,
    );
    if (shared) {
      click("publish", () => {
        popup(
          "Share with group",
          '<p>Anyone with access to this server can see the scene, imported models and images. Reference videos stay private. You can remove this copy from this browser.</p><button id="s-publishNow" class="primary">Publish copy</button>',
        );
        click("publishNow", async () => {
          work("Publishing copy…");
          try {
            const { id, key } = await request(
              "",
              "POST",
              JSON.stringify(bundle(s, assets)),
            );
            localStorage.setItem("owner-" + id, key);
            done();
            gallery();
          } catch (e) {
            fail(e);
          }
        });
      });
      const group = $("group");
      request()
        .then((rows) => {
          if (!rows.length) group.textContent = "No shared scenes yet.";
          for (const row of rows) {
            const line = document.createElement("div");
            line.className = "s-row";
            line.innerHTML =
              '<button class="s-open">' +
              safe(row.name) +
              '</button><button title="Copy link">' +
              ico(Share2) +
              "</button>";
            line.querySelector("button")!.onclick = () => receive(row.id);
            const url = location.origin + "/#scene=" + row.id;
            (line.lastElementChild as HTMLButtonElement).onclick = async () => {
              try {
                await navigator.clipboard.writeText(url);
                (line.children[1] as HTMLElement).innerHTML = ico(Check);
              } catch {
                prompt("Copy this link", url);
              }
            };
            if (localStorage.getItem("owner-" + row.id)) {
              const del = document.createElement("button");
              del.title = "Remove from group";
              del.innerHTML = ico(Trash2);
              del.onclick = async () => {
                if (confirm("Remove this copy from the group server?")) {
                  try {
                    await request(row.id, "DELETE");
                    line.remove();
                    localStorage.removeItem("owner-" + row.id);
                  } catch (e) {
                    fail(e);
                  }
                }
              };
              line.append(del);
            }
            group.append(line);
          }
        })
        .catch(() => (group.textContent = "Server unavailable."));
    }
    for (const k of keys.filter((k) => k.startsWith("lib:"))) {
      const line = document.createElement("div");
      line.className = "s-row";
      line.innerHTML =
        '<button class="s-open">' +
        safe(k.slice(4)) +
        '</button><button aria-label="Remove from library">' +
        ico(Trash2) +
        "</button>";
      $("local").append(line);
      line.querySelector("button")!.onclick = async () => {
        try {
          work("Loading…");
          await openScene(await storage(k, "read"));
          done();
        } catch (e) {
          fail(e);
        }
      };
      (line.lastElementChild as HTMLButtonElement).onclick = async () => {
        if (confirm("Remove this copy from the library?")) {
          await storage(k, "delete");
          line.remove();
        }
      };
    }
    dialog.querySelectorAll<HTMLButtonElement>("[data-template]").forEach(
      (b) =>
        (b.onclick = () => {
          replace(template(+b.dataset.template!));
          done();
        }),
    );
    click("addShelf", async () => {
      let name = s.name,
        i = 1;
      while (keys.includes("lib:" + name)) name = s.name + " (" + ++i + ")";
      try {
        await storage("lib:" + name, "write", bundle(s, assets));
        gallery();
      } catch {
        fail(Error("Local storage unavailable. Download a copy instead."));
      }
    });
    click("receive", () => input("load").click());
    click("send", projectFile);
  }
  click("gallery", gallery);
  click("export", () => {
    const visible = s.items.filter((i) => !i.hidden);
    const text =
      "Follow the reference video for framing, camera movement, timing and blocking. " +
      s.duration +
      "s, " +
      ratios[s.ratio] +
      ". Subjects: " +
      visible
        .map((o) => o.name + (keyTimes(o).length > 1 ? " (animated)" : ""))
        .join(", ") +
      ". " +
      (s.clay ? "Replace grey materials with realistic surfaces. " : "") +
      "Cinematic lighting, believable motion, no text or watermarks.";
    popup(
      "Export camera view",
      `
 <p>${s.duration} s · 24 fps · Silent MP4 without grids or guides. Use the disk icon to keep an editable .take.json file.</p>${select("outputRatio", "Aspect ratio", ratios, s.ratio)}${select("quality2", "Resolution", ["HD · 720", "Full HD · 1080"], 0)}
 ${check("outputClay", "Clay render", s.clay)}
 ${button("movie", "Download MP4", Download, "Download MP4", "primary")}${button("still", "Download PNG", Camera, "Current frame · PNG", "outline")}
 <label class="s-label" for="s-prompt">Reference prompt</label><textarea id="s-prompt">${safe(text)}</textarea>
 <button id="s-copyPrompt">Copy prompt</button>`,
    );
    input("outputRatio").onchange = () => {
      const old = s.ratio;
      change(() => (s.ratio = +input("outputRatio").value));
      input("prompt").value = input("prompt").value.replace(
        ratios[old],
        ratios[s.ratio],
      );
    };
    input("outputClay").onchange = () => {
      change(() => (s.clay = input("outputClay").checked));
      input("prompt").value = input("prompt")
        .value.replace("Replace grey materials with realistic surfaces. ", "")
        .replace(
          "Cinematic lighting",
          (s.clay ? "Replace grey materials with realistic surfaces. " : "") +
            "Cinematic lighting",
        );
    };
    click("copyPrompt", async () => {
      try {
        await navigator.clipboard.writeText(input("prompt").value);
        $("copyPrompt").textContent = "Copied";
      } catch {
        input("prompt").select();
      }
    });
    click("movie", () => output(true));
    click("still", () => output(false));
  });
  async function output(video: boolean) {
    const factor = +input("quality2").value === 1 ? 120 : 80;
    const canvas = document.createElement("canvas");
    canvas.width = ratioSizes[s.ratio][0] * factor;
    canvas.height = ratioSizes[s.ratio][1] * factor;
    const progress = work("Rendering camera view", video);
    try {
      view.begin(canvas);
      const blob = video
        ? await encode(
            canvas,
            s.duration,
            async (t) => view.frame(canvas, s, Math.round(t * total())),
            progress,
            () => cancel,
          )
        : await new Promise<Blob>((ok, no) => {
            view.frame(canvas, s, f);
            canvas.toBlob((b) => (b ? ok(b) : no(Error("PNG unavailable"))));
          });
      if (!cancel) saveFile(blob, "TAKE-" + s.name + (video ? ".mp4" : ".png"));
      done();
      notice(cancel ? "Render canceled" : "Download started");
    } catch (e) {
      if (cancel) done();
      else fail(e);
    } finally {
      view.finish();
    }
  }
  window.addEventListener("keydown", (e) => {
    if (
      desk.hidden ||
      !!desk.querySelector("dialog[open]") ||
      busy ||
      ["TEXTAREA", "INPUT", "SELECT"].includes(
        (e.target as HTMLElement).tagName,
      )
    )
      return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === "s") {
        e.preventDefault();
        projectFile();
      }
      if (key === "z") {
        e.preventDefault();
        $(e.shiftKey ? "redo" : "undo").click();
      }
      return;
    }
    if (view.gizmo.dragging && key !== "escape") return;
    if (
      e.code === "Space" &&
      (e.target as HTMLElement).closest("button,summary,a")
    )
      return;
    if (e.code === "Space") {
      e.preventDefault();
      play();
    }
    if (key === "arrowleft" || key === "arrowright") {
      e.preventDefault();
      jump(f + (key === "arrowright" ? 1 : -1));
    }
    if (key === "escape") {
      if (view.cancelGroup()) {
        notice("Transform canceled");
        return;
      }
      if (ids.length > 1 || multiMode) {
        multiMode = false;
        choose([]);
        sync();
        return;
      }
      if (full) $("full").click();
      else setMode("edit");
    }
    const action = (
      {
        w: "translate",
        e: "rotate",
        r: "scale",
        f: "fit",
        delete: "delete",
        backspace: "delete",
      } as Record<string, string>
    )[key];
    if (action) $(action)?.click();
  });
  sync();
  if (live) {
    connection = attach({
      get: () => bundle(snapshot(s), assets),
      read: () => ({
        frame: f,
        mode,
        blocked:
          desk.hidden ||
          busy ||
          dialog.open ||
          view.gizmo.dragging ||
          !!slider ||
          !!document.activeElement?.matches(
            "input:not([type=range],[type=checkbox],[type=file],[type=color]),textarea",
          ),
      }),
      notify: notice,
      cancel: () => {
        cancel = true;
      },
      apply: async (pack, other) => {
        const incoming = unpack(pack);
        await hydrate(incoming.assets);
        Object.assign(assets, incoming.assets);
        pause();
        if (other) {
          undo.length = redo.length = 0;
          point = 0;
          f = 0;
          ids = [];
          clearFilter();
          selected = incoming.scene.target || incoming.scene.items[0]?.id || "";
        }
        s = incoming.scene;
        if (!current()) selected = s.target || s.items[0]?.id || "";
        sync();
        return Object.fromEntries(
          [...view.actors].map(([id, a]) => [id, a.clips]),
        );
      },
      job: async ({ command, params: p }: Command) => {
        pause();
        if (command === "thumb") {
          const before = s,
            pack = unpack(p.pack),
            canvas = document.createElement("canvas");
          const [w, h] = ratioSizes[pack.scene.ratio];
          canvas.width = w * 14;
          canvas.height = h * 14;
          try {
            await hydrate(pack.assets);
            s = pack.scene;
            view.begin(canvas);
            view.reconcile();
            view.frame(canvas, s, 12 * s.duration);
            return canvas.toDataURL("image/jpeg", 0.76);
          } finally {
            s = before;
            view.reconcile();
            prune();
            view.finish();
          }
        }
        if (command === "play") {
          if (p.select !== undefined) {
            if (!s.items.some((o) => o.id === p.select))
              throw Error("Unknown object");
            ids = [];
            clearFilter();
            selected = p.select;
          }
          setMode(p.view);
          jump(p.frame ?? f);
          if (p.play) play();
          return { frame: f, mode, playing, selected };
        }
        if (command === "track") {
          const progress = work("Analyzing motion · AI", true);
          try {
            const bytes = decodeBytes(p.data);
            return await track(
              new File([bytes], p.name, {
                type: p.data.split(";")[0].slice(5),
              }),
              progress,
              () => cancel,
            );
          } finally {
            done();
          }
        }
        const canvas = document.createElement("canvas"),
          factor =
            command === "preview" ? 40 : p.resolution === "1080" ? 120 : 80;
        if (command === "sequence") {
          const original = s,
            progress = work("Rendering sequence", true);
          try {
            const packs = (p.packs as unknown[]).map(unpack);
            const [w, h] = ratioSizes[packs[0].scene.ratio];
            canvas.width = w * factor;
            canvas.height = h * factor;
            view.begin(canvas);
            let idx = -1,
              offset = 0,
              limit = 0;
            const result = await encode(
              canvas,
              p.seconds,
              async (t) => {
                const at = Math.round(t * p.seconds * 24);
                if (at >= limit) {
                  const pack = packs[++idx];
                  await hydrate(pack.assets);
                  s = pack.scene;
                  dialog.querySelector("h2")!.textContent =
                    "Shot " + (idx + 1) + " / " + packs.length + " · " + s.name;
                  view.reconcile();
                  disposeUnused(
                    new Set([
                      ...Object.keys(assets),
                      ...Object.keys(pack.assets),
                    ]),
                  );
                  offset = limit;
                  limit += s.duration * 24;
                }
                view.frame(canvas, s, at - offset);
              },
              progress,
              () => cancel,
            );
            if (cancel) throw Error("Canceled");
            return result;
          } finally {
            s = original;
            view.reconcile();
            prune();
            view.finish();
            done();
          }
        }
        canvas.width = ratioSizes[s.ratio][0] * factor;
        canvas.height = ratioSizes[s.ratio][1] * factor;
        try {
          view.begin(canvas);
          if (command === "preview")
            return p.frames.map((k: number) => {
              view.frame(canvas, s, k);
              return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
            });
          const progress = work("Local export · AI", true);
          if (p.format === "mp4") {
            const blob = await encode(
              canvas,
              s.duration,
              async (t) => view.frame(canvas, s, Math.round(t * total())),
              progress,
              () => cancel,
            );
            if (cancel) throw Error("Canceled");
            return blob;
          }
          view.frame(canvas, s, p.frame ?? f);
          return await new Promise<Blob>((ok, no) =>
            canvas.toBlob((b) => (b ? ok(b) : no(Error("PNG unavailable")))),
          );
        } finally {
          if (busy) done();
          view.finish();
        }
      },
    });
    return;
  }
  click("claude", () => {
    popup(
      "Control TAKE with AI",
      `<p>TAKE 0.5.3 · Set up the studio in Codex, Claude, Gemini CLI or LM Studio. Ask your assistant to open TAKE with <b>take_open</b>.</p>
    <p>For a simple brief without an MCP client, use the local launcher with LM Studio or Ollama. Review the summary before creating the shot.</p><p>The connected workspace has its own shots. Download a copy and drop it onto a new empty shot there.</p>
    <button class="outline" id="s-backup">Download this scene</button>
    <a class="s-openlive" target="_blank" rel="noopener noreferrer" href="http://127.0.0.1:47831/">Open connected studio ↗</a>
    <p>Assistants share connected shots. A cloud assistant may send names, paths and requested previews to its provider. Connected limits apply per MCP source (90 MiB), shot (128 MiB) and sequence (125 MiB and 100 seconds). The gallery limit is 25 MiB. The MCP connector starts the local server. Use Pause AI to suspend control or Protect to lock one shot while assistants work on others.</p>`,
    );
    click("backup", projectFile);
  });
  const link = location.hash.match(/^#scene=([a-f0-9-]{36})$/);
  if (shared && link) {
    history.replaceState(null, "", "/");
    receive(link[1]);
  } else
    storage("last", "read")
      .then(async (data) => {
        if (!data || writes.revision() || undo.length || busy || dialog.open)
          return;
        const v = unpack(data);
        await hydrate(v.assets);
        if (writes.revision() || undo.length || busy || dialog.open) {
          prune();
          return;
        }
        Object.assign(assets, v.assets);
        s = v.scene;
        selected = s.target || s.items[0]?.id || "";
        sync();
      })
      .catch(
        () => (
          prune(),
          notice("Session could not be restored. Open your saved TAKE project.")
        ),
      )
      .finally(() => (desk.dataset.ready = "1"));
}
