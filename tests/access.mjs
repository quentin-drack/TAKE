import { p, open, loc, click, run } from "./browser.mjs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
await run(async () => {
  await open();
  await p.addScriptTag({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  for (const id of ["studio", "draw", "export"]) {
    if (id !== "studio") await click("#s-" + id);
    const errors = await p.evaluate(async () => {
      let x = await axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      return x.violations.map((v) => [v.id, v.nodes.map((n) => n.target[0])]);
    });
    console.log(id, errors);
    assert.deepEqual(errors, []);
  }
  await p.keyboard.press("Escape");
  await loc("#s-export").press("Space");
  await loc("#s-dialog[open]").waitFor();
  await p.keyboard.press("Escape");
  await loc("#s-new").press("Space");
  assert.equal(await loc("#s-count").innerText(), "0");
  await loc("[data-kind=car]").press("Enter");
  await loc("[data-pick]").first().press("Enter");
  assert.equal(await loc(".s-node.chosen").count(), 1);
  await loc("#s-undo").press("Enter");
  assert.equal(await loc("#s-count").innerText(), "0");
  await click("#s-camera");
  await p.keyboard.press("Space");
  for (const action of ["Pause", "Play"]) {
    if (action === "Play") await p.keyboard.press("Space");
    for (const attr of ["aria-label", "title"]) {
      assert.equal(await loc("#s-play").getAttribute(attr), action);
    }
    assert.equal(await loc("#s-play").getAttribute("aria-pressed"), String(action === "Pause"));
  }
  await click("#s-help");
  assert.match(await loc("#s-dialog").innerText(), /above the canvas/);
  await click("#s-close");
  for (const width of [390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 820 });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
});
