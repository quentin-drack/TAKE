import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
export const dir = await fs.mkdtemp(resolve(tmpdir(), "take-test-"));
export const browser = await chromium.launch({
  channel: process.env.TAKE_CHANNEL || "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
});
export const p = await browser.newPage({
  viewport: { width: 1440, height: 910 },
});
p.setDefaultTimeout(process.env.CI ? 30000 : 7500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
export const click = (s) => p.locator(s).click(),
  loc = (s) => p.locator(s);
export const wait = (ms) => p.waitForTimeout(ms);
export async function download(s) {
  const d = p.waitForEvent("download", { timeout: 90000 });
  await click(s);
  return (await d).path();
}
export const save = async () =>
  JSON.parse(await fs.readFile(await download("#s-save"), "utf8")).scene;
export async function open() {
  await p.goto(
    pathToFileURL(resolve(process.env.TAKE_HTML || "TAKE.html")).href,
  );
  await loc("#s-new").waitFor();
}
export async function run(test) {
  let ok = false;
  try {
    await test();
    if (errors.length) throw Error(errors.join("\n"));
    ok = true;
    console.log("PASS");
  } catch (e) {
    console.error(e.message.slice(0, 440), e.stack?.split("\n").slice(-3), dir);
    await p.screenshot({ path: resolve(dir, "failure.jpg") }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await browser.close();
    if (ok) await fs.rm(dir, { recursive: true, force: true });
  }
}
