# The Signal · TAKE Studio by Quentin Drack

[Watch the 45-second walkthrough](docs/media/TAKE.mp4) · [English captions](docs/media/TAKE.en.vtt) · [Still image](docs/media/TAKE.jpg) · [Editable production](examples/signal/Signal.take-sequence.json)

![The three shots in the sequence editor](docs/media/sequence.jpg)

The walkthrough is silent with English captions on screen. Codex app-server issued scripted calls to TAKE’s MCP server. The displayed prompt summarizes those calls. Browser automation replayed the manual controls in Chrome. The recording shortens waits and speeds up the render.

For a video-to-video example, [watch First Light and follow the post-production steps](FIRST-LIGHT.md).

## Transcript

| Time | What happens |
| --- | --- |
| 00–04 | Kibo lifts off. Draw your camera path in 3D. |
| 04–11 | Draw a path around the character from above. Switch to **Camera**. |
| 11–21 | Protect **Awakening**. Codex duplicates it with `take_create` and frames Kibo at 38° with `take_edit`. |
| 21–31 | Check frames 0, 48 and 95. Set the first point’s height to 0.76. Protect the alternate shot to prevent further AI edits. |
| 31–40 | Archive the test shot. Select **Approach**, **Awakening B** and **Flight**, in order. Export in Full HD. |
| 40–45 | The drone flies away. Open TAKE.html and draw your first shot. |

## Recreate the film

1. Install Node.js 24. From the extracted folder, run `node mcp/local.cjs --demo`. On macOS you can also open **Try The Signal.command**.
2. The first run creates a separate workspace with five shots. The original is protected. The supplied alternate stays editable so you can experiment.
3. Open **Edit sequence**, check the order, select **Full HD 1080** and choose **Export MP4**. The [13-second film](examples/signal/The-Signal.mp4) contains 312 frames. The cuts occur at frames 96 and 192, counting from zero.

To move the sample into a different connected workspace, choose **Edit sequence → Import copies** and select the editable production linked above. Your existing shots remain in the library. The imported cut becomes the selected cut.

[User guide](GUIDE.md) · [Connect an assistant to the demo](ASSISTANTS.md#demo-and-workspace-isolation)
