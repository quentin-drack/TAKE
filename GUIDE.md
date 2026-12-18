# TAKE Studio 0.5.3 user guide

[Home](README.md) · [Sample film](DEMO.md) · [Assistant setup](ASSISTANTS.md) · [Troubleshooting](ASSISTANTS.md#troubleshooting)

Open [TAKE.html](TAKE.html) in desktop Chrome to work offline. You need WebGL 2 for the 3D view and a WebCodecs H.264 encoder for MP4 export. The editor runs without Blender, Node.js, an account or an API key.

![The 3D editor and its camera preview](docs/media/studio.jpg)

## Make a shot in one minute

1. Keep the starter scene or select **Empty**. **Undo** restores the previous scene.
2. Click a shape or drop a model onto the stage. Drag the colored arrows to move it. Use **W** to move, **E** to rotate, **R** to scale and **F** to frame the selection. Drag the background to orbit, right-drag to pan and scroll to zoom.
3. Select a subject. In **Object**, choose **Follow this object**. **Camera target** marks the current camera target. To aim at a fixed point, edit **Look at** in the camera panel.
4. Choose **Draw** above the canvas and sketch a path from above. A new stroke replaces the path. A single click appends a point. Drag points to adjust them. Set a point’s Y coordinate or raise the whole path in **Camera**. The lower-right preview shows the framing.
5. Choose **Camera** above the canvas and press **Space** to play. Adjust vertical field of view, duration and aspect ratio. **Add 3D view** adds the working view’s position to the path while keeping the target.
6. Click the disk icon to keep an editable project. Choose **Export** for a still PNG or a silent H.264 MP4 at 24 fps. The text at the bottom of the dialog can guide an external video model.

Try dropping [First Contact](First-contact.take.json) onto the stage. It contains a hand-drawn path and two poses. [Watch the result](First-contact.mp4).

## Import models and backgrounds

- **GLB** is the easiest format to share. If you model in Blender, export a self-contained GLB with embedded textures. You can also use [Kibo](examples/signal/Kibo.glb) directly.
- For **glTF**, drop the model, BIN and textures together. For **OBJ**, include the MTL and images. Give companion files distinct names. TAKE does not fetch external links.
- **FBX** and **STL** loaders are included. Assets requiring additional decoders, such as Draco or KTX2, are unsupported. For a complex asset, try an uncompressed GLB.
- TAKE centers each model, places it on the ground and scales its largest dimension to two meters. Adjust **Scale** to match your scene. For an entire environment, enlarge it and reselect the subject the camera should follow.
- In **World**, load a PNG, JPEG or WebP background, adjust the ground and lights, or select a landscape. A flat image has no parallax.
- Editable projects include the imported assets. Larger textures increase file size. For reference videos, TAKE saves the estimated motion and leaves the original footage on your computer.

## Animate a subject

Each object has its own keyframes. Move the playhead, then transform the object to create a key automatically. Diamonds mark the selected object’s keys. Keyboard arrows move by one frame. Timeline arrows jump between keys. The first key is required.

Changing the duration redistributes keys. If two poses would land on the same frame, TAKE keeps the original duration and suggests a compatible one.

For the built-in character, open **Pose joints** to animate arms, thighs and knees on top of a walk or run. Imported models can play embedded animation clips. Manual bone posing is limited to the built-in character.

### Match a reference video

Use **Camera → Video motion** with a continuous clip lasting 0.4 to 60 seconds. Start with the **Fixed** path to see the estimate on its own. TAKE rounds the duration to the nearest second and adds the estimated image translation, zoom and roll to the camera. You can reduce or remove this contribution.

The tracker follows blocks of pixels. It cannot recover scene depth. Cuts, moving subjects and featureless areas can distort the estimate.

### Select and animate a group

In **Scene**, search by name or filter by type. **Target** clears the filter and frames the tracked subject. Use **Shift + click** or **Multi-select** to select several rows. Click again to remove an object. Press **F** to frame the selection or **Esc** to leave multiple selection.

Check the count of hidden members before moving a group. If the filter hides part of the selection, show everything or restrict the selection to the results.

Name the group and click **Group objects**. Each object belongs to one group. Confirm a transfer if prompted. At the desired frame, drag the pivot or enter offsets in meters, angles in degrees and a scale factor. **Apply to selection** adds a key for each changed member. **Esc** cancels a drag. **Ungroup** ungroups objects without deleting them. Deleting the camera target leaves the camera facing the last aim point.

## Save and recover work

The standalone editor keeps the last scene and library copies in IndexedDB when the browser allows storage. Check for **Saved on this device** below the object list. If saving fails, download a copy, free some space and click **Retry**. A forced close can interrupt a write. Download a `.take.json` before clearing browser storage or changing devices.

| Workspace | Undo history | How to keep a version |
| --- | --- | --- |
| Standalone | Up to 55 states in the current tab | Save a project with the disk icon. |
| Connected | Up to 16 states per shot, shared by manual and MCP edits during the server session | Duplicate and rename the shot, then back up the production. |

History ends with its tab or server session. Saved projects remain available.

## Move between workspaces

Save the standalone shot with the disk icon. From the extracted folder, use Node.js 24 to run `node mcp/local.cjs --open`. On macOS, you can also open **Open TAKE.command**. Click **+** in the shot bar and drop the saved file onto this new shot. Wait for **Saved**. The standalone workspace keeps its own copy.

If the server disconnects, keep the tab open, download a copy and retry the connection. When changes conflict, look for a separate correction shot. Use [the assistant guide](ASSISTANTS.md) to connect a client to the same workspace.

## Edit and restore a sequence

Open **Edit sequence** in the connected studio. Checked shots appear first. Drag them or use the arrows to reorder them. You can review a shot independently of the cut. Click **Save selection**. Select at least one shot before exporting.

**Archive** removes a shot from the cut. **Restore** makes it available again without selecting it. Immediately undoing an archive restores the previous cut.

Choose **Back up all** to create a `.take-sequence.json` with shots, variants, locks, archives, assets and order. Review the summary. If you use **Choose file…**, TAKE can confirm the write. For a regular download, check your downloads folder.

**Import copies** validates the production and assigns new IDs. Existing shots and the session’s pause state are preserved. The imported selection becomes the current cut, so save your current cut first.

For a worked example, [open the four shots from First Light](FIRST-LIGHT.md#rebuild-the-ten-second-cut) and [see how we checked the AI edit and added sound](FIRST-LIGHT.md#after-export).

## Limits and recovery

| Limit | What to do |
| --- | --- |
| 1–60 seconds per shot | If keys would collide, accept the suggested duration or choose another clip. |
| 5,000 objects when growing a shot through MCP | You can still edit a larger imported shot without increasing its object count. |
| 90 MiB per MCP source file, 128 MiB per connected shot | Reduce texture sizes or simplify models. Embedded assets increase project size. TAKE checks the size before replacing the current shot. |
| 100 seconds and 125 MiB per sequence export | Use the same aspect ratio for all shots. Split the cut or deselect shots. A 126 MiB shot can show a thumbnail yet exceed the cut limit. Try exporting it individually. |
| 150 MiB per portable production | If the backup is too large, stop the server and copy the entire production folder. |
| 25 MiB per group gallery scene | Share the project file directly if needed. |

**Large imports.** You can open a large project in standalone mode, reduce its assets and save a smaller copy. Browser storage, system memory and graphics performance still matter. See the [10,000-object test](CHANGELOG.md#stability-tests).

**Interrupted rendering.** If the WebGL context is lost, TAKE stops the export. Dismiss the message, wait for the view to return, check the framing and restart **Export** from the beginning. If the view stays blank, save a project copy before reloading.

## Share a project

The **Library** includes four editable scenes. To share offline, send your project file and TAKE.html. Only share assets you have permission to redistribute.

### Optional group gallery

With Node.js 22.12+ or 24, run `npm run community` from the extracted folder. Open [the local gallery](http://127.0.0.1:4180/) and choose **Library → Share with group**. Others with access can open or remix a published copy. Deletion from the interface uses a key stored in the publishing browser.

The service writes copies to `community-data/` and listens locally by default. Configure the address, port and data folder with `TAKE_HOST`, `PORT` and `TAKE_DATA`. It has no accounts, moderation or global quota. For a trusted team, put it behind authenticated HTTPS access. Stop it with **Ctrl+C**.

## Quick shots

Open **Quick shots** for preset camera moves and video transitions.

1. Choose a shot or transition and change the starting environment.
2. Pick the car, character or bottle. Adjust color, framing, direction and amplitude. The bottle stays on its stand.
3. Press **Space** to play and use the arrow keys to step through frames. The framing grid stays out of the export.
4. Choose **Shaded** or **Clay** and export an HD or Full HD video or a PNG.
5. For external AI rendering, supply the exported video as a motion reference. Copy the English prompt and adapt the style. A custom prompt lasts until you change shots. **Reset** resets it.
6. **Compare** loads your render on the right. Both videos play at the same relative position in their timelines. Use the close button to remove the comparison.

### Build a transition

In **Transitions**, choose a **Pillar**, **Tunnel** or **Flash**. Set the environments, duration and cut point. Export the sequence or download references A and B with their separate prompts. The individual references omit the transition mask. They include one extra second before the useful part of A and after the useful part of B.

Open **Assemble my videos** and import the two generated clips. For a six-second sequence cut at two seconds, TAKE keeps the last two seconds of A and the first four seconds of B. It centers and crops the clips, then adds a 2D transition mask. It flags short clips and omits audio. The mask cannot fix mismatched camera motion or subject identity between generated clips.

### Save a quick shot

Use the project name menu to rename, save and reopen the preset JSON. The browser remembers the last project when storage is available. These presets use their own format. When hosted, **Share** copies a URL whose fragment includes the settings and project name. Imported files, edited prompts and generated media are excluded from both the preset JSON and the link. Recipients edit their own copy.

## Development and licensing

See [Contributing](CONTRIBUTING.md) to rebuild the app or host `dist/index.html` on a static HTTPS server. The editor uses [MIT-licensed code](LICENSE). Original TAKE scenes and models are available under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Fonts, dependencies and imported assets retain their own licenses. See [media credits and reuse](MEDIA.md) and [third-party notices](NOTICES.txt).
