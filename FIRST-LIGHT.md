# First Light · TAKE Studio by Quentin Drack

[Interactive slider](https://quentin-drack.github.io/TAKE/) · [Watch on mobile](https://quentin-drack.github.io/TAKE/first-light/) · [Watch the film with sound](examples/first-light/First-Light-Quentin-Drack.mp4) · [Compare both versions on a phone](examples/first-light/First-Light-Before-After-Quentin-Drack.mp4) · [Watch the silent 3D source](examples/first-light/First-Light-Source.mp4)

[![The pilot switches on Kibo. The camera pulls back, cuts to the drone’s view and follows it through a ring. TAKE on the left, Kling on the right.](examples/first-light/First-Light.gif)](examples/first-light/First-Light-Before-After-Quentin-Drack.mp4)

The pilot switches on Kibo. For four seconds, we see the canyon through the drone’s eye. Watch the dishes on the right, the rocket on the left and the ring straight ahead. Their positions let you check whether the generated camera follows the original move.

## Try the camera without an AI account

Download and extract the project. Open [TAKE.html](TAKE.html) in desktop Chrome, then drop [03-first-sight.take.json](examples/first-light/03-first-sight.take.json) onto the stage. Choose **Camera** above the canvas and press **Space**. Switch to **Draw**, move a point on the approach to the ring and play it again. The entire four-second shot is editable offline.

## Rebuild the ten-second cut

1. Install Node.js 24 and run `node mcp/local.cjs --open` from the extracted project folder. Save your current cut before importing. The new selection replaces the active cut and keeps your existing shots.
2. Choose **Edit sequence → Import copies**. Select [First-Light.take-sequence.json](examples/first-light/First-Light.take-sequence.json), review the four shots and click **Confirm**.
3. Check the framing against the table below. Choose **Full HD 1080 → Export MP4**. TAKE exports silent video. For the exact input used in this test, use the [original 1080p MP4](examples/first-light/First-Light-Source.mp4). We exported each shot in TAKE and joined them locally at 24 fps.

| Source time | Shot | What to check |
| --- | --- | --- |
| 0–2 s | Ignition | The pilot presses the red switch. The cyan eye lights up at frame 24. |
| 2–4 s | Over the edge | Pull back and rise to reveal the drop. Keep the pilot on the platform as Kibo lifts off. |
| 4–8 s | First sight POV | Look right at the dishes, left at the rocket, then center the gate and fly through. |
| 8–10 s | Breakaway | Reverse the camera beyond the gate. Kibo banks toward the lens. |

## After export

**1. Choose the look.** The 3D cut sets the action, lens direction and timing. The [spaceport reference](examples/first-light/Spaceport.png) sets the light, surface detail and scale. The [image prompt](examples/first-light/Spaceport-prompt.txt) describes the copper cliffs and blue haze. Keep sound, credits and viewfinder graphics out of the input so they stay editable.

**2. Run an optional external video edit.** We uploaded the clean MP4 and the reference image to **Kling O3 Standard Video Edit** on WaveSpeedAI and used [this exact prompt](examples/first-light/Kling-O3-Edit.txt). It describes each shot by time and names the landmarks in order. The single ten-second edit cost **US$1.26** in this test. Check the current quote and your rights to share the files before submitting. TAKE does not upload the cut or pay for a render. You can skip this step and study the included comparison.

**3. Check the result frame by frame.** Match the switch click, lift and gate crossing before adding graphics. At 24 fps the source cuts at frames 48, 96 and 192, counting from zero. Kling preserved the first two cuts and returned to the exterior at frame 186 (7.75 s), six frames early. Kling also added a binocular mask and a second drone in the distance. We kept the mask and the original cut timing. For tighter control, render the shots separately and cut them together in your editor.

**4. Clean up the background.** In the last shot we tracked the unwanted drone across frames 200–234 and filled its outline from the surrounding canyon haze. We masked the right thruster to preserve Kibo as the two drones overlapped. Both the comparison and the finished film include this local correction. No additional generation was needed.

**5. Finish in a video editor.** We kept the first 240 frames of the 241-frame result, added the viewfinder only on frames 96–185 and synced the [stereo effects track](examples/first-light/First-Light-Sound.m4a) to the switch, glances and gate crossing. We placed **TAKE Studio by Quentin Drack** above the action and exported a 720p H.264 MP4 with AAC audio. The comparison stacks the 3D source above the cleaned-up footage, before the viewfinder was added.

[Media credits and reuse](MEDIA.md) · [Back to TAKE Studio](README.md) · [Sequence controls](GUIDE.md#edit-and-restore-a-sequence) · [The Signal walkthrough](DEMO.md)
