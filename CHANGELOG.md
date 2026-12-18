# TAKE Studio release notes

[Home](README.md) · [User guide](GUIDE.md) · [Contributing](CONTRIBUTING.md)

## 0.5.3 · December 18, 2026

- The README opens with a hand-drawn camera path, the editor, a recorded MCP example and the First Light comparison. [Download the standalone editor](README.md#download-and-install) or try either film.
- [First Light](FIRST-LIGHT.md) includes an offline drone shot, four editable shots, a clean 3D export, the finished film, stereo effects and production notes. [Media credits](MEDIA.md) distinguish the example assets from the code.
- Playback tooltips and accessible names now agree. The Studio guide distinguishes the preview tab from the camera settings.
- The default suite checks offline import and all four First Light shot timings. The release suite checks a 240-frame Full HD render. CI verifies the committed editor, connectors and extension before repackaging.

## 0.5.2 · December 18, 2026

- The standalone editor, quick shots, connected studio, sequence editor and group gallery use English controls, help, status messages and validation errors.
- English launchers, sample projects, filenames, camera presets, tool descriptions and local model prompts. In review mode, press **y** to create, **c** to edit or **Enter** to cancel.
- New English recording of the [45-second demo](docs/media/TAKE.mp4), screenshots, captions and [transcript](DEMO.md).
- English README, setup instructions, troubleshooting, release notes and contributor documentation.

### Upgrade from 0.5

Save your work with **Back up all**. Close the old browser tabs and clients. Extract the new release into its own folder. Open **TAKE.html** for standalone work. If using MCP, replace the extension or point the client to the new `mcp/server.cjs`. Restart the client and verify the version in **AI · MCP**.

The ordinary connected workspace still uses `Documents/TAKE Studio`. Existing projects keep their names and content. The English demo starts a separate copy in `Documents/TAKE Studio 0.5 - Demo`. To bring edits from an earlier demo across, export the old production first and use **Import copies** in the new workspace. Update paths in scripts that reference older launchers, example filenames or sample object IDs.

## 0.5.1 · December 18, 2026

- History shares unchanged poses and keeps 55 local undo states. Redo clears after a new pose edit.
- Faster keyframe interpolation, object list updates and media decoding.
- MCP can grow a shot to 5,000 objects and edit larger imports without increasing their object count.
- Connected imports check size before replacing the current shot. Individual shots can show thumbnails up to the 128 MiB shot limit.
- Losing the graphics context stops a render. Restart the export after the view returns.

### Stability tests

| Scenario | Observed result |
| --- | --- |
| 3,000 objects, 72,000 keys and 60 visibility changes | JavaScript heap after forced garbage collection fell from 1,172 MiB on 0.5.0 to 72 MiB on 0.5.1. This excludes graphics memory. |
| [10,000 objects including 240 GLB instances](docs/media/Set-10000.mp4) | All 240,000 keys and visibility states survived 1,200 edits, 100 seconds of playback and a reload. |
| 16 instances of one textured model, 3,133,440 triangles in total | All 200 one-second HD exports decoded to the same sequence of 24 frames. |
| Simulated WebGL interruption | No incomplete download. A fresh export succeeded after recovery. |

These measurements come from the 0.5.1 stabilization work on an M5 Pro Mac with 48 GiB, Chrome 159 and Node.js 24. The longest run took 4 minutes 58 seconds. The final 0.5.1 build also reopened the original large scene and exported all 96 frames in Full HD. Multi-hour sessions, other platforms and lower-end hardware remain unverified.

[Reproduce the tests](CONTRIBUTING.md#endurance-tests) · [Assistant checks](ASSISTANTS.md#verification-by-client)

## 0.5.0 · December 17, 2026

- Object search, multiple selection and group animation around a shared pivot.
- Shared manual and MCP history. Concurrent corrections can be preserved in a separate shot.
- Visual sequence editor, independent shot order, reversible archiving and portable projects with shared assets.
- Resource cleanup, keyboard navigation and recovery controls.
- The Signal sample film, isolated demo launcher and reproducible tests.

### Upgrade from 0.4

Stop the old session and copy the data folder before opening it with 0.5. The first migration also creates a uniquely named backup. To roll back, stop the test session and use 0.4 with a copy of the original backup renamed to `sequence.json`. Keep new work separate. Changes made after the backup remain in the version where you made them.

Order and selection changes through `take_sequence` require the `sequenceRevision` returned by `take_list`. Exports with no shot list use the saved cut or, if none exists, the active shots. `take_restore` defaults to undo. Individual scenes use format version 2. Portable productions use take-sequence version 1.

The 0.5.0 build was tested on macOS with desktop Chrome. All 312 decoded frames matched between Codex MCP and the restored studio export. Touch tests used emulation. Physical touch devices, VoiceOver, Windows and Linux remain unverified.

## 0.4.1

- Immediate saving after completed edits, write confirmation, retry and backup.
- Atomic rejection of duration changes that would merge keys, with a suggested compatible duration.
