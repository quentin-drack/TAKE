# Contributing to TAKE Studio

For a visual change, include a small reusable scene and an image of the expected result. Report the build, browser, operating system, steps and actual result. Share only files you have permission to distribute. See [SECURITY.md](SECURITY.md) for private reports.

## Your first pull request

A useful first contribution is a small camera example or a clearer instruction for a step that confused you. Keep changes focused. For example, a playback fix should include the keyboard steps, expected tooltip and a regression assertion in `tests/access.mjs`.

- Explain what a user sees before and after the change. List test commands and skipped checks. Include a small screenshot for visible changes.
- For code changes, commit the edited source and any changed outputs from `npm run build:all` (`TAKE.html`, `mcp/local.cjs`, `mcp/server.cjs`, `mcp/NOTICES.txt`). If the extension contents changed, run `npm run package:mcp` and include `TAKE-Studio.mcpb`. Avoid rebuilding binary files for a documentation-only change.
- For example assets, list the creator, source, permission to redistribute, edits and any AI tools used. Follow [media credits and reuse](MEDIA.md). Original sample scenes and models use CC0 and credited media use CC BY 4.0 within the contributor’s rights. Do not include private projects, client configurations or credentials.
- Keep local builds, test outputs and release archives out of the PR. Run `node scripts/check.mjs --bundle` to check the files readers will receive.

## Development

Use Node.js 24, npm and desktop Chrome. From the extracted folder, run `npm ci`, then `npm run dev`. Stop the development server before building.

| Area | Source files |
| --- | --- |
| Studio and viewport | `src/studio.ts`, `src/studio-guide.ts`, `src/studio.css`, `src/viewport.ts` |
| Scenes, animation and media | `src/project.ts`, `src/selection.ts`, `src/assets.ts`, `src/tracking.ts` |
| Quick shots and transitions | `src/main.ts`, `src/style.css`, `src/shots.ts`, `src/stage.ts`, `src/car.ts`, `src/subjects.ts` |
| Sequence and encoding | `src/montage.ts`, `src/sequence.ts`, `src/export.ts` |
| Connected editor | `src/live.ts`, `mcp/server.ts`, `mcp/edit.ts`, `mcp/local.mjs` |

Run `npm run build:all` after source changes. This rebuilds TAKE.html and both connectors. Use `npm run preview` to preview the static build. A static HTTPS host can serve `dist/index.html`.

## Focused checks

| Change | Commands |
| --- | --- |
| HTML or MCP server | `npm test` |
| Duration, saving or history | `npm run test:rules`, `npm run test:loss`, `npm run test:mcp` |
| Keyboard and emulated touch | `npm run test:access`, `npm run test:desktop` |
| Groups, clips and models | `npm run test:groups`, `npm run test:imports`, `npm run test:memory` |
| Shared control and permissions | `npm run test:control`, `npm run test:offline`, `npm run test:incidents`, `npm run test:matrix` |
| Sequence and production | `npm run test:cut`, `npm run test:migration`, `npm run test:film` |
| First Light | `npm run test:first-light` for offline reload and timing, `npm run test:first-light:render` for a 240-frame 1080p export |
| Quick shots and transitions | `npm run test:quick` |

Browser tests use temporary profiles. On failure, check the printed directory for a screenshot. For rollback testing, set `TAKE_LEGACY` to an extracted 0.4 directory and run `npm run test:rollback`. Tests use a separate data folder. Set `TAKE_EVIDENCE` to an existing absolute directory to retain output.

## Prepare a release

Use the directory containing `README.md`, `.github/` and `package.json` as the repository root. Start with a clean checkout. The workflow checks the existing extension before rebuilding, then compares the editor and connectors to the committed files.

```sh
npm ci
node scripts/check.mjs --bundle
npm run build:all
git diff --exit-code --stat -- TAKE.html mcp/local.cjs mcp/server.cjs mcp/NOTICES.txt
npm run package:mcp
npm run test:release
npm run test:stress
npm run archive
```

Packaging uses the locked MCPB version. The archive script checks the six extension files against the distribution and verifies the compressed ZIP. Find the deliverables and SHA-256 checksums in `release/`. To verify a clean extraction, run `npm ci`, `npm run build:all` and `npm run test:release` before rebuilding the extension. Packaging does not publish or install the release.

For a release, tag the exact reviewed commit with `v` and the package version. Attach the standalone `TAKE.html`, full versioned ZIP, MCPB and checksums from the same run. Include the release notes. Check the archive from a new folder. Verify that private reporting is available through the repository’s Security tab before announcing it. Keep the local documentation preview outside the repository.

## Endurance tests

After building, run `npm run test:stress` with Chrome. It covers keyframes, a GLB with a 2K texture, near-limit imports, MCP edits, exports, WebGL loss and 55 levels of undo.

- `npm run test:soak` makes 1,200 visibility changes on 5,000 objects with 160,000 keys.
- `TAKE_PLAY_SECONDS=100 node tests/endurance.mjs 10000 24 1200 240` adds 100 seconds of playback. The arguments are object count, keys per object, edits and GLB instances.
- `TAKE_EXPORT_COUNT=200 node tests/dense.mjs` renders 200 clips of 24 frames each in one tab. Allow around 50 MiB for retained videos. Compare decoded frame hashes using `ffmpeg -v error -i dense-1.mp4 -pix_fmt rgb24 -f framemd5 -` for each output.

The test compares every key and visibility flag after reload. Memory readings measure JavaScript heap in MiB after forced garbage collection. Click times cover synchronous handling only. Rendering and asynchronous saves are separate.

## Website

After `npm ci`, run `node site/build.mjs` from the repository root. This assembles only the public files for [GitHub Pages](https://quentin-drack.github.io/TAKE/) in `dist/pages/`, including the committed editor and the credited films. Run this after the app build because Vite empties its output directory. Preview with `npx vite preview --outDir dist/pages`. Use a server supporting HTTP range requests for seeking in MP4 files.

Check the divider, a first click on the third thumbnail, playback, and keyboard navigation. Download the drone scene and drop it into the editor. The project should show **03 - First sight POV** and 238 objects. Confirm the stacked video, captions and download on the First Light page. The divider uses the crop positions and timing of the 1080 × 1352 comparison. Check them again if the film changes.

The public site is served from the root of the separate `gh-pages` branch. Maintainers can refresh that branch from the contents of `dist/pages/` after reviewing the diff. Keep campaign drafts and traffic data out of both branches.
