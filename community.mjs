// Optional private catalogue for a trusted group. The offline build never contacts a server.
import { createServer } from "node:http";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
const dir = process.env.TAKE_DATA || "./community-data";
const port = Number(process.env.PORT || 4180),
  host = process.env.TAKE_HOST || "127.0.0.1";
const limit = 25 * 1024 * 1024;
await mkdir(dir, { recursive: true });
const html = (
  await readFile(new URL("./TAKE.html", import.meta.url), "utf8")
).replace("<head>", '<head><meta name="take-library" content="enabled">');
const hash = (value) => createHash("sha256").update(value).digest("hex");
const server = createServer(async (req, res) => {
  const send = (code, obj) => {
    res.writeHead(code, {
      "Content-Type": "application/json;charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(obj));
  };
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/" && req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      res.end(html);
      return;
    }
    const match = path.match(/^\/scenes(?:\/([a-f0-9-]{36}))?$/);
    if (!match) return send(404, {});
    const id = match[1];
    if (req.method === "GET") {
      if (id)
        return send(
          200,
          JSON.parse(await readFile(join(dir, id + ".json"), "utf8")).data,
        );
      const entries = await readdir(dir);
      const list = [];
      for (const k of entries.filter((n) => /^[a-f0-9-]{36}\.json$/.test(n))) {
        const { date, data } = JSON.parse(await readFile(join(dir, k), "utf8"));
        list.push({ id: k.slice(0, -5), date, name: data.scene.name });
      }
      return send(
        200,
        list.sort((a, b) => b.date - a.date),
      );
    }
    if (
      req.headers["x-take-studio"] !== "1" ||
      (req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host)
    )
      return send(403, {});
    if (!id && req.method === "POST") {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit)
          return send(413, {
            error: "Scene exceeds the 25 MiB gallery limit.",
          });
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (
        data.scene?.version !== 2 ||
        typeof data.scene.name !== "string" ||
        !Array.isArray(data.scene.items)
      )
        return send(400, {});
      const ref = randomUUID(),
        key = randomBytes(24).toString("hex");
      await writeFile(
        join(dir, ref + ".json"),
        JSON.stringify({ date: Date.now(), owner: hash(key), data }),
        { flag: "wx" },
      );
      return send(201, { id: ref, key });
    }
    if (id && req.method === "DELETE") {
      const path = join(dir, id + ".json");
      if (
        hash(req.headers["x-take-owner"] || "") !==
        JSON.parse(await readFile(path, "utf8")).owner
      )
        return send(403, {});
      await unlink(path);
      return send(200, {});
    }
    return send(405, {});
  } catch (e) {
    send(e.code === "ENOENT" ? 404 : 400, {
      error: "File unavailable or invalid",
    });
  }
});
server.listen(port, host, () =>
  console.log("TAKE · http://" + host + ":" + port),
);
