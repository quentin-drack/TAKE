const { chromium } = require("playwright");
(async () => {
  const dir = require("node:fs").mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "take-quick-"),
  );
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 840 } });
    p.on("pageerror", console.error);
    const url = require("node:url").pathToFileURL(
      require("node:path").resolve("TAKE.html"),
    ).href;
    await p.goto(url);
    const click = (sel) => p.locator(sel).click();
    await click("#s-quick");
    p.setDefaultTimeout(5000);
    const save = async (sel, name) => {
      const a = p.waitForEvent("download", { timeout: 120000 });
      await click(sel);
      await (await a).saveAs(dir + "/" + name);
      console.log(name);
    };
    for (let i of [1, 2]) {
      await click('#subject [data-index="' + i + '"]');
      await p.waitForTimeout(500);
      await p
        .locator("#viewer")
        .screenshot({ path: dir + "/model" + i + ".jpg" });
    }
    await click("#cuts");
    await click('[data-shot="12"]');
    await click('#ratio [data-index="2"]');
    await p.locator("#duration").press("Home");
    await click("#export");
    await p.selectOption("#quality", "1080");
    await save("#mp4", "flash.mp4");
    await click('[data-shot="11"]');
    await click('#subject [data-index="1"]');
    await click("#export");
    await save("#part1", "part1.mp4");
    await click("#export");
    await save("#part2", "part2.mp4");
    await click("#export");
    await click("#mp4");
    await click("#cancel");
    await p.waitForSelector("dialog:not([open])", { state: "attached" });
    console.log("cancelled");
    await click("#play");
    await p.waitForTimeout(700);
    await click("#play");
    console.log("played", await p.locator("#timer").innerText());
  } finally {
    await browser.close();
    require("node:fs").rmSync(dir, { recursive: true, force: true });
  }
})();
