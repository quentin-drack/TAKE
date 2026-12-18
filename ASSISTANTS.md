# Connect an assistant to TAKE Studio 0.5.3

[Home](README.md) · [Studio guide](GUIDE.md) · [Claude setup](CLAUDE-MCP.md) · [Privacy](SECURITY.md)

## Choose a workflow

| Goal | Connection |
| --- | --- |
| Let an assistant edit objects, inspect frames and assemble a film | Use a client with Model Context Protocol (MCP) tool support. |
| Turn a short brief into one editable shot | Run the [local adapter](#local-models-without-tool-calling) with Ollama or LM Studio. |
| Work by hand without a server | Open [TAKE.html](TAKE.html) directly. |

Install Node.js 24 for the command-line tools. The launcher and server are prebuilt. Run commands from the extracted TAKE folder. Keep it at the same path after configuring a client.

## Start the connected editor

On macOS open **Open TAKE.command**. On any supported system run `node mcp/local.cjs --open`. An assistant can also call `take_open`. One browser tab controls a workspace at a time. The default editor is at [127.0.0.1:47831](http://127.0.0.1:47831/).

For a first test, copy [Awakening](examples/signal/02.take.json) to `Documents/TAKE Studio/imports`. The file includes the drone. Ask your assistant to do the following.

> Use take-studio. List the shots, then import 02.take.json as a new shot called “Awakening”. Duplicate it as “Awakening B”. Move the camera closer to the drone. Keep the pilot’s hand in view. Check frames 0, 48 and 95. If the pilot blocks the drone, shift the camera and check again. Leave the copy paused at frame 48 for review.

To work on a standalone scene, [move a copy into the connected workspace](GUIDE.md#move-between-workspaces). The demo workspace uses a separate folder and port.

## Configure an MCP client

### Codex

From the project directory on macOS or Linux, register the server and inspect the resulting entry.

```sh
codex mcp add take-studio -- "$(command -v node)" "$PWD/mcp/server.cjs"
codex mcp get take-studio
```

Start a new Codex session. To remove the registration, run `codex mcp remove take-studio`. See [Codex MCP documentation](https://developers.openai.com/codex/mcp/).

### Gemini CLI

```sh
gemini mcp add -s user --timeout 180000 take-studio "$(command -v node)" "$PWD/mcp/server.cjs"
gemini mcp list
```

Start `gemini` and sign in. Use `/permissions` to review folder trust and `/mcp` to check the server. An untrusted folder can disable servers. Remove the entry with `gemini mcp remove -s user take-studio`. See [Gemini MCP servers](https://geminicli.com/docs/tools/mcp-server/) and [trusted folders](https://geminicli.com/docs/cli/trusted-folders/).

### Claude Desktop and Claude Code

Claude Desktop uses the [TAKE extension](TAKE-Studio.mcpb). Claude Code can load [.mcp.json](.mcp.json) from this folder. See the [installation guide and eleven MCP tools](CLAUDE-MCP.md).

### LM Studio and other stdio clients

Run `node mcp/local.cjs --config` to print a configuration with absolute paths. Copy the `take-studio` entry into the existing `mcpServers` section of your client’s configuration. Preserve other registrations. Select a model that supports tools and enable the server. For clients with different configuration keys, use the displayed Node executable and absolute path to `server.cjs`. To disconnect, disable or remove just that entry and restart the client. See [LM Studio MCP setup](https://lmstudio.ai/docs/app/mcp).

### Windows PowerShell

Run the command for your client from the extracted folder.

```powershell
$node = (Get-Command node.exe).Source
$bridge = Join-Path (Get-Location) 'mcp/server.cjs'
codex mcp add take-studio -- $node $bridge
gemini mcp add -s user --timeout 180000 take-studio $node $bridge
```

## Local models without tool calling

Start Ollama or the LM Studio local server and load a chat model. On macOS, **Create with Local AI.command** asks for the engine, model and brief. Its default Ollama model is [Qwen3 0.6B](https://ollama.com/library/qwen3:0.6b).

```sh
node mcp/local.cjs --review --open "A yellow car in Tokyo, side tracking shot, 5 seconds"
node mcp/local.cjs --base http://127.0.0.1:1234/v1 --model qwen3-0.6b --review --open "A red bottle in a studio, orbit, 4 seconds"
```

With `--review`, press **c** to edit the proposed fields, **y** to create or **Enter** to cancel. Without `--open`, the adapter creates and exports the project without asking the browser to open.

The adapter asks the model for structured JSON, validates the response and applies unambiguous English directions. It can set one subject, color, environment, camera move and duration of 2–12 seconds. The model receives the brief only. To inspect images, edit individual objects or assemble a film, use the MCP workflow.

Other local engines can work if they support `/v1/chat/completions` and structured output. Set `--base` and `--model`. Try `--json` when only JSON object mode is supported. The adapter accepts unauthenticated loopback endpoints only.

## Review and permissions

| State | Assistant access | Your controls |
| --- | --- | --- |
| Available | Inspect, create, edit the current revision and export | Edit manually or protect a shot. |
| Protected | Read, copy, preview and export. Editing, tracking, archiving and changing the original’s history are blocked. | Edit manually or choose **Unlock** in **AI · MCP**. |
| AI paused | Check pause status and open the studio without changing shots | Keep working. **Resume AI control** restores access for all clients. |
| Browser offline | The server can still edit shot data. Visual tools require the browser. | Keep the tab open, save a copy and reconnect. |

Use **Pause AI** before a manual correction. In **Draw**, move a point. Use **Camera** to check the result. Wait for **Saved** or **Synced**. After a conflict, read the current shot with `take_inspect` and the sequence with `take_list`. Refused commands are not retried automatically.

The **AI · MCP** panel shows the workspace, last action and folders. See [size limits and recovery](GUIDE.md#limits-and-recovery).

## Demo and workspace isolation

Run `node mcp/local.cjs --demo` or open **Try The Signal.command**. The first run creates five shots in `Documents/TAKE Studio 0.5 - Demo` on port 47835. Later runs resume that copy. The ordinary workspace uses `Documents/TAKE Studio` and port 47831. Give independent productions distinct folders and ports.

To attach Codex to the isolated demo on macOS or Linux, use the same settings for the client and the launcher.

```sh
codex mcp add take-demo --env "TAKE_HOME=$HOME/Documents/TAKE Studio 0.5 - Demo" --env TAKE_PORT=47835 --env TAKE_DEMO=1 -- "$(command -v node)" "$PWD/mcp/server.cjs"
node mcp/local.cjs --demo
```

On Windows, use the PowerShell variables above.

```powershell
codex mcp add take-demo --env "TAKE_HOME=$HOME/Documents/TAKE Studio 0.5 - Demo" --env TAKE_PORT=47835 --env TAKE_DEMO=1 -- $node $bridge
& $node (Join-Path (Get-Location) 'mcp/local.cjs') --demo
```

Remove this registration with `codex mcp remove take-demo`. Closing the browser tab and all connected clients lets the server stop after about 15 seconds. Saved shots stay on disk. Stop the optional group gallery separately with **Ctrl+C**.

## Verification by client

| Client | Evidence | Still unverified |
| --- | --- | --- |
| Codex app-server | 0.5.2 exposed eleven tools. Scripted calls opened the studio, created and duplicated shots, edited the camera and requested previews. The browser exported the cut. | Free-form conversation on this release |
| MCP test client | A 5,000-object scene with 20,000 keys, a 100-model group, undo, redo, previews and Full HD export | Behavior of other model providers |
| Claude Desktop | Extension contents checked against the distribution | Installation and a full session in Claude Desktop |
| Claude Code, Gemini CLI and LM Studio | Setup instructions provided | End-to-end use in each client |
| Ollama | Qwen3 0.6B created a five-second yellow car shot from an English brief on 0.5.2 | Full sequence editing through the single-shot adapter is outside its scope |

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Node unavailable | Install Node.js 24, reopen the terminal and run `node --version`. |
| Port busy or older studio visible | Close the previous session’s tabs and clients. Wait for shutdown or use a separate workspace. |
| Another tab is active | Return to the first tab or close it before reconnecting. |
| Blank 3D view | Check WebGL 2 and graphics acceleration in desktop Chrome. |
| H.264 unavailable | Try HD on a browser with H.264 WebCodecs support. Save a PNG and an editable copy. |
| Missing texture | Load the model and all companion files together, or use a self-contained GLB. |
| Local model unavailable | Check the local server, model name and port. Test with `node mcp/local.cjs --review "A yellow car in Tokyo"`. |
| Studio busy | Finish the current edit or close the sequence dialog, then read the latest revision. |
