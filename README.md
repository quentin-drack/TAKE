# TAKE Studio by Quentin Drack

**Draw your camera move before you generate the video.** TAKE Studio is a free, open-source 3D camera path editor for film previsualization and AI video. Import a model, draw a path by hand, check the framing and export a silent MP4.

**[Try the editor](https://quentin-drack.github.io/TAKE/TAKE.html)** · **[Download for offline use](https://github.com/quentin-drack/TAKE/releases/download/v0.5.3/TAKE.html)** · **[Compare the shots](https://quentin-drack.github.io/TAKE/)**

Public beta 0.5.3 · Desktop Chrome · No account or API key needed · [Installation](#download-and-install) · [Guide](GUIDE.md)

## First Light · From 3D to video

[![First Light · TAKE Studio by Quentin Drack. Original TAKE footage on the left and the Kling O3 edit on the right.](examples/first-light/First-Light.gif)](https://quentin-drack.github.io/TAKE/first-light/)

**[Watch the film with sound · 10 s](examples/first-light/First-Light-Quentin-Drack.mp4)** · [Before and after](examples/first-light/First-Light-Before-After-Quentin-Drack.mp4) · [Silent 3D source](examples/first-light/First-Light-Source.mp4)

TAKE supplied the four shots, camera moves and timing. We paid **US$1.26** for one external Kling O3 edit that reimagined the canyon, pilot and drone. The final cut came back six frames early. We removed a stray background drone in post, kept the original cut timing and added sound and credits. The finished film also includes a viewfinder overlay.

You can change the flight path and render the 3D sequence for free. [Get the scene, reference image and prompts](FIRST-LIGHT.md) · [See the finishing steps](FIRST-LIGHT.md#after-export)

## Draw a camera path

[![Draw a curved camera path by hand and watch the framing change in the live viewfinder](docs/media/Draw-Camera-Path.gif)](docs/media/TAKE.mp4)

[Watch the 45-second walkthrough](docs/media/TAKE.mp4) · [Get the editable drone shot](https://quentin-drack.github.io/TAKE/#workflow)

## Make your first shot

1. Choose **Draw** above the canvas. Drag a curve around the character. Move a point to change the path.
2. Select **Camera** above the canvas and press **Space**. Use **Camera** in the properties panel to change the lens or the height of a path point.
3. Save an editable `.take.json` with the disk icon. Choose **Export** for a still or a 24 fps video.

[![The TAKE editor with an imported drone, camera preview and keyframes](docs/media/studio.jpg)](GUIDE.md)

Start an original scene with **Empty → Import 3D**. Drop in [Kibo, the sample drone](examples/signal/Kibo.glb), or [bring your own GLB, glTF, OBJ, FBX or STL](GUIDE.md#import-models-and-backgrounds).

## Direct with an assistant

In *The Signal*, Codex duplicates a protected shot and reframes the drone. The director checks three frames, adjusts the camera height by hand and keeps the original angle available.

[![Recorded Codex tool calls create Awakening B and frame Kibo at 38 degrees in TAKE](docs/media/Codex-Camera.gif)](docs/media/TAKE.mp4)

[Watch The Signal walkthrough](docs/media/TAKE.mp4) · [Transcript and recording method](DEMO.md) · [English captions](docs/media/TAKE.en.vtt)

The walkthrough uses scripted Model Context Protocol (MCP) calls and replayed mouse actions. To try the same idea in the [demo workspace](ASSISTANTS.md#demo-and-workspace-isolation), connect your assistant and ask it to do this.

> Duplicate “Awakening”. Follow Kibo with a 38° field of view. Show frames 0, 48 and 95, then wait while I adjust the angle.

**Pause AI** suspends all assistants. **Protect** prevents AI edits to one shot. Cloud clients may receive scene data and preview images.

[Codex, Gemini CLI and LM Studio](ASSISTANTS.md) · [Claude](CLAUDE-MCP.md) · [Local models](ASSISTANTS.md#local-models-without-tool-calling) · **[Which clients have been tested?](ASSISTANTS.md#verification-by-client)**

## Download and install

**[Get TAKE.html · about 1.2 MB](https://github.com/quentin-drack/TAKE/releases/download/v0.5.3/TAKE.html)**. Open the saved file in desktop Chrome. The standalone editor runs offline without an account, Node.js or an API key. **Blender is optional.** If you use it, export a self-contained GLB.

For all examples, the MCP server and source, choose **Code → Download ZIP** and extract it first. Run commands from the folder containing `package.json`.

| Goal | Start here |
| --- | --- |
| Draw a path or animate objects | Open `TAKE.html` in a browser with WebGL 2. MP4 export requires WebCodecs with H.264 encoding. |
| Edit the First Light drone view | Drop [03-first-sight.take.json](examples/first-light/03-first-sight.take.json) onto the stage. No server needed. |
| Edit all four First Light shots | With Node.js 24, run `node mcp/local.cjs --open`. Choose **Edit sequence → Import copies** and select the [production file](examples/first-light/First-Light.take-sequence.json). [Full steps](FIRST-LIGHT.md#rebuild-the-ten-second-cut) |
| Recreate The Signal | With Node.js 24, run `node mcp/local.cjs --demo` to open a [separate demo workspace](DEMO.md#recreate-the-film). |
| Connect an assistant | Follow the [MCP guide](ASSISTANTS.md) or install the [Claude Desktop extension](CLAUDE-MCP.md). Review [privacy and shared controls](SECURITY.md). |

## Remix a shot

Drag a self-contained `.take.json` file into TAKE. Each includes the scene, assets, keyframes and camera path.

| Film | Try it | Editable shots |
| --- | --- | --- |
| [First Light · 10 s](examples/first-light/First-Light-Quentin-Drack.mp4) | Change the approach to the flight ring. | [Drone POV](examples/first-light/03-first-sight.take.json) |
| [The Signal · 13 s](examples/signal/The-Signal.mp4) | Follow the drone and pull back to reveal the landscape. | [Approach](examples/signal/01.take.json) · [Awakening](examples/signal/02.take.json) · [Flight](examples/signal/03.take.json) |
| [Perfume · 9 s](examples/perfume/Perfume.mp4) | Move closer and adjust the bottle lighting. | [Bottle](examples/perfume/TAKE-1.take.json) · [Detail](examples/perfume/TAKE-2.take.json) · [Hero shot](examples/perfume/TAKE-3.take.json) |
| [First Contact · 6 s](First-contact.mp4) | Move the portal and redraw the camera path. | [Full scene](First-contact.take.json) |

## From shot to film

Use **Shift + click** or **Multi-select** to select several objects. Choose **Group objects** and move them together at the current frame. The camera keeps following the same target.

In the connected studio, open **Edit sequence**, reorder shots and click **Save selection**. **Export MP4** renders the selected shots. **Back up all** includes alternate and archived shots.

[![Three selected shots in the connected sequence editor](docs/media/sequence.jpg)](DEMO.md)

[The Signal production](examples/signal/Signal.take-sequence.json) · [Move a standalone shot into the connected studio](GUIDE.md#move-between-workspaces) · [Save and recover work](GUIDE.md#save-and-recover-work)

## Beta limits

Desktop Chrome on macOS is the tested setup. Windows, Linux, lower-end hardware and multi-hour sessions still need independent testing. The 0.5.1 stress run preserved 240,000 keyframes after 1,200 edits and a reload. The longest test lasted about five minutes. MCP can grow a scene to 5,000 objects.

[Watch the 10,000-object shot](docs/media/Set-10000.mp4) · [Test conditions](CHANGELOG.md#stability-tests) · [Release notes](CHANGELOG.md) · [Upgrade instructions](CHANGELOG.md#upgrade-from-05)

## Contribute

Use Node.js 24 and npm to work from source.

```sh
npm ci
npm run dev
```

Stop the development server before building. Run `npm run build:all` and `npm test`. The [contribution guide](CONTRIBUTING.md) explains the generated files, how to test First Light and how to propose an example.

[MIT code license](LICENSE) · [Scene, model and media permissions](MEDIA.md) · [Third-party notices](NOTICES.txt) · [Security](SECURITY.md)
