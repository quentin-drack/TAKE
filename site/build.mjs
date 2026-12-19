// Run from the repository root. Only public, allowlisted files go into dist/pages.
import {mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync} from "node:fs";
const base = "https://quentin-drack.github.io/TAKE/";
const read = f=>readFileSync(f,"utf8");
const {version} = JSON.parse(read("package.json"));
const out = "dist/pages/";
rmSync(out,{force:true,recursive:true});
mkdirSync(out+"first-light",{recursive:true});
for (const name of ["style.css","compare.js","icon.svg","compare.jpg","film.vtt","flight.jpg","shot1.jpg","shot2.jpg","shot3.jpg","shot4.jpg","social.jpg"]) {
  copyFileSync("site/"+name, out+name);
}
const first = "examples/first-light/";
const files = {
  "first-light.mp4": first+"First-Light-Before-After-Quentin-Drack.mp4",
  "final.mp4": first+"First-Light-Quentin-Drack.mp4",
  "prompt.txt": first+"Kling-O3-Edit.txt",
  "03-first-sight.take.json": first+"03-first-sight.take.json",
  "draw.gif":"docs/media/Draw-Camera-Path.gif",
  "codex.gif":"docs/media/Codex-Camera.gif",
  "space.woff2":"node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2",
  "inter.woff2":"node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  "inter-license.txt":"node_modules/@fontsource-variable/inter/LICENSE",
  "space-license.txt":"node_modules/@fontsource/space-grotesk/LICENSE",
  "TAKE.html":"TAKE.html", "LICENSE.txt":"LICENSE", "NOTICES.txt":"NOTICES.txt"
};
for (const [to,from] of Object.entries(files)) copyFileSync(from,out+to);
function page(slug,source,title,description,entity) {
  const root = slug?"../":"./";
  const canonical = base+slug;
  const repo = "https://github.com/quentin-drack/TAKE";
  const body = read("site/"+source+".html").replaceAll("{{version}}",version);
  writeFileSync(out+slug+"index.html",`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="author" content="Quentin Drack">
${slug ? '' : '<meta name="google-site-verification" content="xV8EwYmQacGe4ZJbHBd5LZlOTCQ0e_LCg6S6lPCYt8c">'}
<meta name="theme-color" content="#0e1011">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="${root}icon.svg">
<link rel="stylesheet" href="${root}style.css">
<link rel="preload" href="${root}space.woff2" as="font" type="font/woff2" crossorigin>
<meta property="og:type" content="${slug?'video.other':'website'}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="TAKE Studio by Quentin Drack">
<meta property="og:image" content="${base}social.jpg">
<meta property="og:image:width" content="1280"><meta property="og:image:height" content="640">
<meta property="og:image:alt" content="First Light drone in TAKE Studio 3D and after the Kling O3 edit.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${base}social.jpg">
<script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org",...entity,url:canonical,description,creator:{"@type":"Person",name:"Quentin Drack"}})}</script>
</head><body>
<a class="skip" href="#main">Skip to content</a>
<header><a href="${root}" class="brand"><img width="35" height="35" alt="" src="${root}icon.svg">TAKE Studio <small>by Quentin Drack</small></a>
<nav aria-label="Main"><a class="extra" href="${root}#workflow">How it works</a><a href="${root}first-light/">First Light</a><a class="guide" href="${root}#mcp">MCP</a><a class="gh" href="${repo}">GitHub ↗</a></nav></header>
${body}
<footer><span>TAKE Studio by Quentin Drack</span><nav aria-label="Resources"><a href="${repo}/blob/main/GUIDE.md">Guide</a><a href="${repo}/issues">Feedback</a><a href="${repo}/blob/main/MEDIA.md">Media credits</a><a href="${root}NOTICES.txt">Licenses</a></nav></footer>
</body></html>`);
}
page("", "home","TAKE Studio — Free 3D Camera Path Editor",
  "Draw camera moves in a 3D scene, preview shots and export a silent MP4 offline. Try the open-source editor or compare a drone sequence with a Kling O3 edit.",
  {"@type":"SoftwareApplication",name:"TAKE Studio",applicationCategory:"MultimediaApplication",operatingSystem:"Desktop Chrome",softwareVersion:version,downloadUrl:base+"TAKE.html",license:base+"LICENSE.txt",offers:{"@type":"Offer",price:0,priceCurrency:"USD"}});
page("first-light/","film","First Light — 3D Camera Movement in Kling O3 | TAKE Studio",
  "Compare four 3D shots with a Kling O3 video edit in 10 seconds. Download the drone camera path, read the prompt and see which cut changed.",
  {"@type":"VideoObject",name:"First Light — TAKE Studio and Kling O3 comparison",thumbnailUrl:base+"compare.jpg",uploadDate:"2026-12-18T21:23:30Z",duration:"PT10S",contentUrl:base+"first-light.mp4?v=2"});
writeFileSync(out+"sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${base}</loc></url><url><loc>${base}first-light/</loc></url>
</urlset>\n`);
writeFileSync(out+".nojekyll","");
