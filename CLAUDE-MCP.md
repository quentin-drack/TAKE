# TAKE Studio 0.5.3 with Claude

[Home](README.md) · [Studio guide](GUIDE.md) · [Other assistants](ASSISTANTS.md)

Claude can compose a shot, inspect camera frames and export a video. You can adjust any shot in the connected editor.

## Claude Desktop

1. Extract TAKE and locate [TAKE-Studio.mcpb](TAKE-Studio.mcpb).
2. In Claude Desktop settings, open **Desktop app** and select **Manage** beside **Extensions**. Some layouts list **Extensions** directly.
3. In **Advanced settings**, look for **Extension Developer**. Choose **Install Extension…** and select the local file. Verify the name **TAKE Studio** and the source of the package before confirming. Organization policies may restrict custom extensions.
4. Enable the extension and start a new conversation. Review the tool permissions when prompted.

[Anthropic’s guide to local extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)

## Claude Code

Install Node.js 24. From the extracted TAKE folder, review [.mcp.json](.mcp.json). It registers **take-studio** and starts the bundled connector with `node mcp/server.cjs`. Launch `claude` from that directory. Approve the project server if you trust its configuration. Check its status with `/mcp`.

[Claude Code project configuration](https://code.claude.com/docs/en/mcp)

## Try a shot

> Use TAKE Studio. Call take_list and take_open. Create a new four-second shot named “Camera test” with a red car. Add a side tracking move and show frames 0, 48 and 95. Pause at frame 48 and wait for my changes before exporting.

The default connected studio opens at [127.0.0.1:47831](http://127.0.0.1:47831/). Check for **Connected studio · 0.5.3** in **AI · MCP**. One tab controls a session. If you opened TAKE.html directly, [transfer your standalone project](GUIDE.md#move-between-workspaces) to a new shot first.

![Camera controls in the connected editor](claude-studio.jpg)

1. Select **Pause AI**. Open **Draw**, move a point and check the framing in **Camera**.
2. Wait for **Saved** or **Synced**. Choose **Protect** to preserve your angle. You can still edit the shot manually. Claude can read, copy or export it. Select **Unlock** in **AI · MCP** to allow edits again.
3. Choose **Resume AI control** and ask for the final export.

> Read “Camera test” again with take_inspect. Keep my angle. Show the three updated previews, then export just this shot as a Full HD MP4 and give me its file path.

## The eleven MCP tools

| Tool | Purpose |
| --- | --- |
| `take_list` | Read shots, revisions and available files. During a pause, only the pause state and studio address are returned. |
| `take_open` | Open the editor. Omit the shot while paused. |
| `take_inspect` | Read objects, keys, camera settings and the shot revision. |
| `take_create` | Create a shot, duplicate one or import a project from the imports folder. |
| `take_edit` | Apply an ordered set of edits to one shot. |
| `take_restore` | Undo or redo a shot change with `undo` or `redo`. |
| `take_preview` | Request one to six JPEG camera frames. |
| `take_play` | Set a view and frame, play or pause. |
| `take_track` | Estimate motion from a reference video and apply it to a shot. |
| `take_export` | Save an editable project, a PNG or a silent 24 fps MP4. |
| `take_sequence` | Order, select, archive or restore shots, or render a cut. |

Use the latest `revision` to change a shot. Supply the `sequenceRevision` from `take_list` when changing the cut. Read again after manual edits. Connected history keeps up to 16 states per shot while the server runs.

## Files and limits

The default `Documents/TAKE Studio` workspace contains `sequence.json`, `imports` and `exports`. The demo on port 47835 has separate data. Cloud providers may receive shot data, paths and requested previews. [Review privacy settings](SECURITY.md) before sharing.

MCP can grow a shot to 5,000 objects. Larger imported shots can be edited without increasing their object count. See [size and export limits](GUIDE.md#limits-and-recovery).

To disconnect, disable the Desktop extension or remove the **take-studio** entry from the Claude Code project configuration. Close connected tabs and clients to stop the server. Existing shots stay on disk.

The bundled extension has been checked against the distribution. Full sessions in Claude Desktop and Claude Code remain unverified. [Client tests and troubleshooting](ASSISTANTS.md#verification-by-client)
