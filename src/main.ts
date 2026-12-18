import "./style.css";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat2,
  Expand,
  Shrink,
  Download,
  Share2,
  Copy,
  Grid3x3,
  RotateCcw,
  Clapperboard,
  ScanLine,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  X,
  Check,
  FileJson,
  Film,
  Box,
  SlidersHorizontal,
  Contrast,
  Layers,
  Upload,
  Info,
  Camera,
  Undo2,
  Redo2,
} from "lucide";
import {
  sets,
  shots,
  paints,
  ratios,
  defaults,
  parse,
  prompt,
  type Take,
} from "./shots";
import { stage } from "./stage";
import { combine, encode, size, fps } from "./export";
const $ = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
const icon = (i: typeof Play, size = 17) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  i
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
    .join("") +
  "</svg>";
const btn = (id: string, label: string, i: typeof Play, size = 17) =>
  `<button id="${id}" title="${label}" aria-label="${label}">${icon(i, size)}</button>`;
const range = (key: string, label: string, min: number, max: number) =>
  `<div class="range"><label for="${key}">${label}<output id="${key}V"></output></label><input id="${key}" type="range" min="${min}" max="${max}"></div>`;
const options = (id: string, arr: readonly string[]) =>
  `<div class="options" id="${id}">${arr.map((a, i) => `<button data-index="${i}">${a}</button>`).join("")}</div>`;
const app = $("app");
app.innerHTML = `
<header><div class="logo"><b></b><span>TAKE<span class="brand-suffix"> Studio</span></span></div><span class="by">by Quentin Drack</span><div class="divider"></div>
<button id="project"><span id="name"></span>${icon(ChevronDown, 14)}</button>
<div class="spacer"></div><div class="history">${btn("undo", "Undo", Undo2)}${btn("redo", "Redo", Redo2)}</div>
<button id="share" class="outline">${icon(Share2, 15)}<span>Share</span></button><button id="export" class="primary">${icon(Download, 16)} Export</button>
</header>
<main><aside id="library">
<h2>${icon(Clapperboard)} Library</h2>
<nav><button id="moves">Shots <small>10</small></button><button id="cuts">Transitions <small>3</small></button></nav>
<div id="items"></div>
</aside>
<section id="editor">
<div class="toolbar"><div class="viewtabs"><button id="render">${icon(Box, 15)} Shaded</button><button id="clay">${icon(Layers, 15)} Clay</button><button id="compare">${icon(Contrast, 15)} Compare</button></div>
<div class="spacer"></div>${btn("grid", "Rule of thirds", Grid3x3)}${btn("expand", "Expand", Expand)}</div>
<div id="viewer"><div id="frame"><div id="guides" hidden></div></div><div id="result" hidden><video muted playsinline preload="auto"></video>${btn("closevideo", "Remove video", X)}</div></div>
<div class="transport"><span id="timer"></span><span id="total"></span><div class="spacer"></div><div class="playback">${btn("back", "Start", SkipBack, 16)}${btn("play", "Play (Space)", Play, 18)}${btn("next", "End", SkipForward, 16)}</div><div class="spacer"></div>${btn("loop", "Loop playback", Repeat2, 19)}<span class="fps">24 fps</span></div>
<div id="timeline"><div id="ruler"></div><div id="strip"></div><div id="cursor"></div><div id="join" hidden></div><input id="scrub" aria-label="Image" type="range" min="0" value="0"></div>
<div id="promptbox"><div class="row"><h3>${icon(ScanLine, 17)} AI prompt</h3><div class="spacer"></div><button id="regenerate" title="Reset shot prompt" hidden>${icon(RotateCcw, 14)} Reset</button><button id="copy">${icon(Copy, 14)} Copy</button></div>
<textarea id="prompt" aria-label="AI prompt" spellcheck="false"></textarea></div>
</section>
<aside id="controls">
<div class="row"><h2>${icon(SlidersHorizontal)} Settings</h2><div class="spacer"></div>${btn("reset", "Reset shot settings", RotateCcw, 16)}</div>
<section><div class="caption">Scene</div>${options("subject", ["Car", "Character", "Perfume"])}<div id="world">${sets.map((a, i) => `<button data-index="${i}"><img alt="" id="world${i}"/>${a}</button>`).join("")}</div>
<div id="destination" hidden><label>Destination</label>${options("end", sets)}</div>
<div class="row paint"><label id="paintLabel">Paint</label><div class="spacer"></div><div id="color">${paints.map((a, i) => `<button data-index="${i}" aria-label="${["Orange", "White", "Blue", "Yellow"][i]}" style="--paint:${a}"></button>`).join("")}</div></div>
<label id="action">Vehicle</label>${options("speed", ["Parked", "Cruise", "Sport"])}</section>
<section>
<div class="caption">Camera</div>
${range("duration", "Duration", 3, 12)}${range("intensity", "Intensity", 10, 100)}
<div id="cutwrap" hidden>${range("cut", "Cut point", 25, 75)}</div>
<label>Path</label>${options("reverse", [icon(ArrowRight, 15) + " Forward", icon(ArrowLeft, 15) + " Reverse"])}
</section>
<section><div class="caption">Aspect ratio</div>${options(
  "ratio",
  ratios.map((a, i) => '<i class="aspect a' + i + '"></i>' + a),
)}</section>
<button id="assemble" class="outline" hidden>${icon(Film)} Assemble my videos</button>
<div class="footer"><button id="about">${icon(Info, 14)} Guide</button><span>TAKE · 0.5.3</span></div>
</aside></main>
<input type="file" id="video" accept="video/*" hidden><input type="file" id="json" accept=".json" hidden>
<dialog id="modal"></dialog><div role="status" id="toast" hidden></div>`;
let s = { ...defaults },
  t = 0,
  playing = false,
  loop = true,
  focus = false,
  listing = false,
  editing = false,
  comparing = false,
  loading = false;
let scene: ReturnType<typeof stage>;
try {
  scene = stage();
} catch (e) {
  $("viewer").textContent =
    "WebGL 2 unavailable. Enable graphics acceleration in your browser.";
  throw e;
}
const { render, canvas } = scene;
$("frame").prepend(canvas);
const video = $("result").querySelector("video")!;
const modal = $<HTMLDialogElement>("modal");
let notice = 0;
function say(msg: string) {
  $("toast").textContent = msg;
  $("toast").hidden = false;
  clearTimeout(notice);
  notice = window.setTimeout(() => ($("toast").hidden = true), 3500);
}
function local() {
  try {
    return localStorage.getItem("take-v1");
  } catch {
    return null;
  }
}
function load() {
  try {
    const hash = location.hash.slice(1),
      value = hash.startsWith("take=")
        ? decodeURIComponent(hash.slice(5))
        : local();
    if (value) s = parse(value);
  } catch {
    say("Could not read the shot. Opening the default template.");
  }
  listing = s.shot >= 10;
}
load();
const historyStack: Take[] = [],
  future: Take[] = [];
let custom = "";
function store() {
  try {
    localStorage.setItem("take-v1", JSON.stringify(s));
  } catch {}
  if (location.hash) {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {}
  }
}
function change(v: Partial<Take>, remember = true) {
  if (remember) {
    historyStack.push({ ...s });
    if (historyStack.length > 60) historyStack.shift();
    future.length = 0;
  }
  Object.assign(s, v);
  if (s.world === s.end) s.end = (s.world + 1) % 3;
  store();
  sync();
}
const pad = (n: number) => String(n).padStart(2, "0");
function time(n: number) {
  return "00:" + pad(Math.floor(n / fps)) + ":" + pad(n % fps);
}
const input = (id: string) => $<HTMLInputElement>(id);
function draw() {
  const [w, h] = size(s, comparing ? 360 : 720);
  render(s, t, w, h);
  if (comparing && isFinite(video.duration))
    video.currentTime = Math.min(t * video.duration, video.duration - 0.01);
  $("cursor").style.left = t * 100 + "%";
  const n = Math.round(t * s.duration * fps);
  input("scrub").value = String(n);
  $("timer").textContent = time(n);
}
function resize() {
  const v = $("viewer"),
    a = [16 / 9, 9 / 16, 1][s.ratio];
  const w = Math.min(v.clientWidth / (comparing ? 2 : 1), v.clientHeight * a);
  for (const el of [$("frame"), $("result")]) {
    el.style.width = w + "px";
    el.style.height = w / a + "px";
  }
  if (!app.hidden && !loading) draw();
}
new ResizeObserver(resize).observe($("viewer"));
let last = 0,
  raf = 0;
function tick(now: number) {
  if (!playing) return;
  t += (now - last) / 1000 / s.duration;
  last = now;
  if (t >= 1) {
    if (loop) t %= 1;
    else {
      t = 1;
      pause();
    }
  }
  draw();
  if (playing) raf = requestAnimationFrame(tick);
}
function pause() {
  playing = false;
  cancelAnimationFrame(raf);
  $("play").innerHTML = icon(Play, 18);
  $("play").ariaLabel = "Play";
}
function toggle() {
  if (playing) return pause();
  if (t >= 1) t = 0;
  playing = true;
  last = performance.now();
  $("play").innerHTML = icon(Pause, 18);
  $("play").ariaLabel = "Pause";
  raf = requestAnimationFrame(tick);
}
$("play").onclick = toggle;
function jump(n: number) {
  pause();
  t = n;
  draw();
}
$("back").onclick = () => jump(0);
$("next").onclick = () => jump(1);
$("loop").onclick = () => {
  $("loop").classList.toggle("on", (loop = !loop));
};
$("loop").classList.add("on");
input("scrub").oninput = (e) =>
  jump(+input("scrub").value / (s.duration * fps));
$("grid").onclick = () => {
  $("grid").classList.toggle("on", $("guides").hidden);
  $("guides").hidden = !$("guides").hidden;
};
$("expand").onclick = () => {
  app.classList.toggle("focus", (focus = !focus));
  $("expand").innerHTML = icon(focus ? Shrink : Expand);
  $("expand").ariaLabel = focus ? "Collapse" : "Expand";
};
document.addEventListener("keydown", (e) => {
  if (
    app.hidden ||
    modal.open ||
    ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)
  )
    return;
  if (e.key === "Escape" && focus) $("expand").click();
  if (
    e.code === "Space" &&
    (e.target as HTMLElement).closest("button,summary,a")
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  }
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    jump(
      Math.min(
        1,
        Math.max(0, t + (e.key === "ArrowRight" ? 1 : -1) / s.duration / fps),
      ),
    );
  }
  if ((e.metaKey || e.ctrlKey) && e.key === "z") {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
});
const thumbs: string[] = [];
function shot(i: number) {
  return {
    ...defaults,
    shot: i,
    world: shots[i][3],
    end: (shots[i][3] + 2) % 3,
  };
}
function thumb(i: number) {
  return (thumbs[i] ??= render(
    shot(i),
    [0.14, 0.6, 0.35, 0.7, 0.5, 0.5, 0.86, 0.54, 0.35, 0.75, 0.41, 0.42, 0.45][
      i
    ],
    192,
    108,
  ).toDataURL("image/jpeg", 0.91));
}
function list() {
  $("moves").classList.toggle("active", !listing);
  $("cuts").classList.toggle("active", listing);
  const oldScroll = $("items").scrollLeft;
  const oldTop = $("items").scrollTop;
  $("items").innerHTML =
    shots
      .map(([a, b], i) =>
        i >= 10 !== listing
          ? ""
          : `<button data-shot="${i}" class="item ${s.shot === i ? "selected" : ""}"><img alt="" src="${thumb(i)}"><span>${a}<small>${b}</small></span>${s.shot === i ? icon(Check, 15) : ""}</button>`,
      )
      .join("") +
    (listing
      ? "<p>Choose a transition to move between environments or assemble your videos.</p>"
      : "");
  $("items").scrollLeft = oldScroll;
  $("items").scrollTop = oldTop;
  $("items")
    .querySelectorAll("button")
    .forEach(
      (b) =>
        (b.onclick = () => {
          const i = +b.dataset.shot!;
          pause();
          t = 0;
          custom = "";
          change({ shot: i, world: shots[i][3], end: shot(i).end });
          if (innerWidth <= 900)
            window.scrollTo({ top: 0, behavior: "smooth" });
        }),
    );
}
$("moves").onclick = () => {
  listing = false;
  $("items").scrollTo(0, 0);
  list();
  draw();
};
$("cuts").onclick = () => {
  listing = true;
  $("items").scrollTo(0, 0);
  list();
  draw();
};
function film() {
  const row = $("strip");
  row.replaceChildren();
  for (let i = 0; i < 10; i++) {
    const img = document.createElement("img");
    img.alt = "";
    const [w, h] = size(s, 90);
    img.src = render(s, (i + 0.5) / 10, w, h).toDataURL("image/jpeg", 0.8);
    row.append(img);
  }
  draw();
}
let filmTimer = 0;
function sync() {
  const cut = s.shot >= 10;
  list();
  $("name").textContent = s.name;
  $("viewer").classList.toggle("tall", s.ratio === 1);
  $("paintLabel").textContent = ["Paint", "Suit", "Bottle"][s.subject];
  $("action").textContent = s.subject === 1 ? "Motion" : "Vehicle";
  $("action").hidden = $("speed").hidden = s.subject === 2;
  Array.from($("speed").children).forEach(
    (el, i) =>
      (el.textContent = (
        s.subject === 1
          ? ["Still", "Walk", "Run"]
          : ["Parked", "Cruise", "Sport"]
      )[i]),
  );
  for (const x of ["undo", "redo"])
    ($(x) as HTMLButtonElement).disabled = !(
      x === "undo" ? historyStack : future
    ).length;
  for (const k of [
    "subject",
    "ratio",
    "reverse",
    "world",
    "color",
    "speed",
    "end",
  ] as const) {
    Array.from($(k).children).forEach((el, i) => {
      el.setAttribute("aria-pressed", String(+s[k] === i));
      (el as HTMLButtonElement).disabled = k === "end" && s.world === i;
    });
  }
  for (const k of ["intensity", "duration", "cut"] as const) {
    const r = input(k);
    r.value = String(s[k]);
    r.style.setProperty(
      "--pos",
      ((s[k] - Number(r.min)) / (+r.max - +r.min)) * 100 + "%",
    );
    $(k + "V").textContent =
      k === "cut"
        ? ((s.duration * s.cut) / 100).toFixed(2) + " s"
        : s[k] + (k === "intensity" ? " %" : " s");
  }
  for (const k of ["cutwrap", "assemble", "destination", "join"])
    $(k).hidden = !cut;
  $("join").style.left = s.cut + "%";
  $("render").classList.toggle("active", !s.clay);
  $("clay").classList.toggle("active", s.clay);
  $("total").textContent = " / " + time(s.duration * fps);
  input("scrub").max = String(s.duration * fps);
  $("ruler").innerHTML = Array.from(
    { length: 7 },
    (_, i) =>
      "<small>" + Number(((s.duration * i) / 6).toFixed(1)) + "s</small>",
  ).join("");
  const p = prompt(s);

  $<HTMLTextAreaElement>("prompt").value = custom || p;
  $("regenerate").hidden = !custom;
  clearTimeout(filmTimer);
  filmTimer = window.setTimeout(() => {
    if (!loading) film();
  }, 120);
  resize();
}
for (const k of [
  "subject",
  "ratio",
  "reverse",
  "world",
  "end",
  "speed",
  "color",
] as const) {
  $(k)
    .querySelectorAll("button")
    .forEach(
      (b, i) => (b.onclick = () => change({ [k]: k === "reverse" ? !!i : i })),
    );
}
for (const k of ["intensity", "duration", "cut"] as const) {
  input(k).oninput = () => {
    change({ [k]: +input(k).value }, !editing);
    editing = true;
  };
  input(k).onchange = () => (editing = false);
}
$("undo").onclick = () => {
  if (historyStack.length) {
    future.push({ ...s });
    listing = historyStack.at(-1)!.shot >= 10;
    change(historyStack.pop()!, false);
  }
};
$("redo").onclick = () => {
  if (future.length) {
    historyStack.push({ ...s });
    listing = future.at(-1)!.shot >= 10;
    change(future.pop()!, false);
  }
};
$("reset").onclick = () => {
  jump(0);
  custom = "";
  change({ ...shot(s.shot), name: s.name });
};
$("render").onclick = () => change({ clay: false });
$("clay").onclick = () => change({ clay: true });
$("prompt").oninput = () => {
  custom = $<HTMLTextAreaElement>("prompt").value;
  $("regenerate").hidden = !custom;
};
$("regenerate").onclick = () => {
  custom = "";
  sync();
};
function compare(on: boolean) {
  comparing = on;
  $("result").hidden = !on;
  $("compare").classList.toggle("active", on);
  resize();
}
$("compare").onclick = () => {
  if (comparing) compare(false);
  else if (video.src) compare(true);
  else input("video").click();
};
$("closevideo").onclick = () => {
  compare(false);
  URL.revokeObjectURL(video.src);
  video.removeAttribute("src");
  input("video").value = "";
};
input("video").onchange = () => {
  const f = input("video").files?.[0];
  if (!f) return;
  pause();
  video.onloadeddata = () => {
    compare(true);
    say(
      "Reference on the left, your video on the right. Playback follows the same relative timeline.",
    );
  };
  video.onerror = () => {
    $("closevideo").click();
    say("Unsupported video format");
  };
  video.src = URL.createObjectURL(f);
};
for (let i = 0; i < 3; i++)
  $<HTMLImageElement>("world" + i).src = render(
    { ...defaults, world: i, shot: 9 },
    0.96,
    180,
    102,
  ).toDataURL();
sync();
window.addEventListener("hashchange", () => {
  if (!loading) {
    load();
    custom = "";
    jump(0);
    sync();
  }
});
function download(data: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = "TAKE-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function projectFile() {
  download(
    new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }),
    s.name + ".json",
  );
}
function open(title: string, html: string) {
  pause();
  modal.innerHTML =
    '<div class="row"><h2>' +
    title +
    '</h2><div class="spacer"></div>' +
    btn("dismiss", "Close", X) +
    "</div>" +
    html;
  $("dismiss").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
}
modal.oncancel = (e) => {
  if (loading) {
    e.preventDefault();
    cancelled = true;
  }
};
let pair: HTMLVideoElement[] = [];
modal.onclose = () => {
  for (const v of pair) URL.revokeObjectURL(v.src);
  pair = [];
};
async function copyText(str: string) {
  try {
    await navigator.clipboard.writeText(str);
    if (modal.open) modal.close();
    say("Copied to clipboard");
  } catch {
    open("Copy manually", '<textarea id="manual"></textarea>');
    $<HTMLTextAreaElement>("manual").value = str;
    $<HTMLTextAreaElement>("manual").select();
  }
}
$("copy").onclick = () => copyText($<HTMLTextAreaElement>("prompt").value);
$("project").onclick = () => {
  open(
    "My project",
    `<label for="title">Project name</label><input id="title" maxlength="40"><button class="primary" id="rename">Rename</button><hr><button id="saveFile">${icon(FileJson)} Save shot as JSON</button><button id="readFile">${icon(Upload)} Open shot JSON</button>`,
  );
  input("title").value = s.name;
  $("rename").onclick = () => {
    change({ name: input("title").value.trim() || s.name });
    modal.close();
  };
  input("title").onkeydown = (e) => {
    if (e.key === "Enter") $("rename").click();
  };
  $("saveFile").onclick = projectFile;
  $("readFile").onclick = () => input("json").click();
};
input("json").onchange = async () => {
  const f = input("json").files?.[0];
  if (!f) return;
  try {
    if (f.size > 10000) throw Error();
    const v = parse(await f.text());
    listing = v.shot >= 10;
    t = 0;
    custom = "";
    change(v);
    modal.close();
  } catch {
    $("toast").hidden = true;
    open("Invalid file", "<p>Choose a JSON file saved by TAKE.</p>");
  } finally {
    input("json").value = "";
  }
};
$("share").onclick = () => {
  const link =
    location.protocol.startsWith("http") &&
    !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  open(
    "Share this shot",
    `<p>The shot includes 3D settings. Your videos and custom text stay on this device.</p>
 ${link ? '<button class="primary" id="link">Copy remix link</button>' : "<p>Local mode. Send the JSON file with TAKE.html so others can open it from the project menu.</p>"}
 <button id="saveFile" class="outline">${icon(FileJson)} Download shot JSON</button>`,
  );
  if (link)
    $("link").onclick = () =>
      copyText(
        location.href.split("#")[0] +
          "#take=" +
          encodeURIComponent(JSON.stringify(s)),
      );
  $("saveFile").onclick = projectFile;
};
$("about").onclick = () =>
  open(
    "TAKE Studio by Quentin Drack",
    `
<p>Choose a shot, adjust the movement and press Space to play or pause. Arrow keys step through frames.</p>
<p>Export a shaded or clay render, then give your AI video model the motion reference and suggested prompt. Use Compare to open the result from your device.</p>
<p>For a transition, export both references separately. After generation, select Assemble my videos. TAKE joins the end of A to the start of B at your cut point. The output is silent.</p>
<p>This browser remembers the last shot if storage is available. Save multiple JSON files from the project menu. Files stay on your device.</p><small>MIT code · Original scenes CC0 · WebGL 2 and H.264 required for MP4</small>`,
  );
const quality =
  '<label for="quality">Resolution · 24 fps</label><select id="quality"><option value="720">HD · 720p</option><option value="1080">Full HD · 1080p</option></select>';
$("export").onclick = () => {
  open(
    "Export shot",
    `<p>${shots[s.shot][0]} · ${s.duration} s · ${ratios[s.ratio]} · ${s.clay ? "Clay" : "Color"}<br>Silent 3D reference without controls or watermarks.</p>
 ${quality}
 <button class="primary" id="mp4">${icon(Download)} Download MP4</button>
 ${s.shot >= 10 ? '<hr><p>Clean references for generating each shot separately. Each file includes one extra second.</p><div class="row"><button id="part1">A · ' + sets[s.world] + '</button><button id="desc1">Copy prompt A</button></div><div class="row"><button id="part2">B · ' + sets[s.end] + '</button><button id="desc2">Copy prompt B</button></div>' : ""}
 <button id="png">${icon(Camera)} Current frame · PNG</button>`,
  );
  $("mp4").onclick = () => save(0);
  for (const i of [1, 2])
    if ($("part" + i)) {
      $("part" + i).onclick = () => save(i);
      $("desc" + i).onclick = () => copyText(prompt(s, i));
    }
  $("png").onclick = () => {
    const [w, h] = size(s, +input("quality").value);
    render(s, t, w, h).toBlob((b) => {
      if (b) download(b, s.name + ".png");
    });
    modal.close();
    draw();
  };
};
$("assemble").onclick = () => {
  open(
    "Assemble two videos",
    `<p>The cut uses the last ${((s.duration * s.cut) / 100).toFixed(2)} seconds of A and the first ${(s.duration * (1 - s.cut / 100)).toFixed(2)} seconds of B. Center crop, no audio.</p>
 <label for="va">Shot A · ${sets[s.world]}</label><input id="va" type="file" accept="video/*">
 <label for="vb">Shot B · ${sets[s.end]}</label><input id="vb" type="file" accept="video/*">
 ${quality}<p role="alert" id="error"></p><button class="primary" id="merge">Assemble and export</button>`,
  );
  for (const [i, id] of ["va", "vb"].entries()) {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    pair.push(v);
    input(id).onchange = () => {
      URL.revokeObjectURL(v.src);
      const f = input(id).files?.[0];
      if (f) v.src = URL.createObjectURL(f);
      else v.removeAttribute("src");
    };
  }
  $("merge").onclick = () => {
    if (pair.some((v) => !v.videoWidth || !Number.isFinite(v.duration)))
      $("error").textContent =
        "Select two playable videos and wait for them to load.";
    else if (
      pair[0].duration + 0.001 < (s.duration * s.cut) / 100 ||
      pair[1].duration + 0.001 < s.duration * (1 - s.cut / 100)
    )
      $("error").textContent =
        "One clip is too short. Adjust the duration or cut point.";
    else save(3);
  };
};
let cancelled = false;
async function save(part: number) {
  const [w, h] = size(s, +input("quality").value);
  cancelled = false;
  loading = true;
  open(
    "Rendering",
    '<p id="percent"></p><progress max="1" value="0"></progress><button id="cancel">Cancel</button>',
  );
  $("dismiss").hidden = true;
  $("cancel").onclick = () => {
    cancelled = true;
  };
  const c = part === 3 ? document.createElement("canvas") : canvas;
  c.width = w;
  c.height = h;
  const split = s.cut / 100,
    secs = s.duration;
  const duration =
    part === 1 ? secs * split + 1 : part === 2 ? secs * (1 - split) + 1 : secs;
  try {
    const b = await encode(
      c,
      duration,
      async (n) => {
        if (part === 3) return combine(c, s, n, pair);
        const u =
          part === 1
            ? split - ((1 - n) * duration) / secs
            : part === 2
              ? split + (n * duration) / secs
              : n;
        render(s, u, w, h, part);
      },
      (p) => {
        $("percent").textContent =
          w + " × " + h + " · " + Math.round(p * 100) + " %";
        modal.querySelector("progress")!.value = p;
      },
      () => cancelled,
    );
    if (!cancelled)
      download(b, s.name + ["", "-A", "-B", "-sequence"][part] + ".mp4");
    modal.close();
    say(cancelled ? "Export canceled" : "MP4 ready · Download started");
  } catch (e) {
    if (cancelled) {
      modal.close();
      say("Export canceled");
    } else {
      open("Export failed", '<p id="failure"></p>');
      $("failure").textContent = String(e);
    }
  } finally {
    loading = false;
    resize();
    film();
  }
}
import { studio } from "./studio";
const quick = document.createElement("button");
quick.innerHTML = icon(Box, 15) + " 3D Studio";
quick.className = "outline";
$("project").before(quick);
const desk = document.createElement("div");
desk.id = "desk";
document.body.append(desk);
function goQuick() {
  desk.hidden = true;
  app.hidden = false;
  resize();
}
quick.onclick = () => {
  pause();
  app.hidden = true;
  desk.hidden = false;
  window.dispatchEvent(new Event("resize"));
};
if (location.hash.startsWith("#take=")) desk.hidden = true;
else app.hidden = true;
studio(desk, goQuick);
