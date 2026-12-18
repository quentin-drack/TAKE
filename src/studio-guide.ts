export function showStudioGuide(popup: (title: string, html: string) => void) {
  popup(
    "Studio guide",
    `
 <p><b>Frame a shot.</b> Select Draw above the canvas. Drag to sketch a path. Click to add a point or drag a point to move it. Select Camera above the canvas and press Space to play or pause.</p>
 <p><b>Adjust the camera.</b> Open Camera in the properties panel to change the field of view, choose a target or set the height of a path point with Y.</p>
 <p><b>Compose.</b> Drag to orbit, right-drag to pan and scroll to zoom. Select an object and drag its axes. W moves, E rotates, R scales and F frames the selection.</p>
 <p><b>Import.</b> Drop a GLB or select the glTF, BIN and textures together. For OBJ, include the MTL and images. TAKE centers models and scales them to two meters.</p>
 <p><b>Animate.</b> Move the playhead and adjust an object to create a key automatically. Arrow keys step through frames.</p>
 <p><b>Organize.</b> Use Shift + click or Multi-select to pick several objects. Group and move them at the current frame. In the connected studio, use Edit sequence to choose shots for your film.</p>
 <p><b>Share.</b> The disk icon downloads the scene. The library stores local and shared projects you can remix. Quick shots opens the preset editor and transitions.</p>`,
  );
}
