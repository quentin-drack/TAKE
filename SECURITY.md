# Security and privacy

TAKE.html can run offline. Connected clients can access shots in their workspace, available filenames, working paths and requested preview images. A remote provider may receive this information. Keep only the assets intended for the production in `imports/`. Keep personal copies of `sequence.json`, backup files and client profiles out of public releases. Review embedded media before sharing a production.

## Shared control

Use separate folders and ports for separate productions. Clients in one workspace share permissions. **Protect** blocks AI edits to a shot while allowing reading and copying. **Pause AI** suspends control for all assistants. Clients can still check the pause state and open the studio without changing shots.

Close connected tabs and clients to stop the server. The optional gallery runs separately. It has no built-in accounts. See the [gallery guide](GUIDE.md#optional-group-gallery).

## Private reporting

On the project repository, use **Security → Report a vulnerability** if available. If there is no private reporting button, open a public issue requesting a private reporting channel. Include only that request. Wait for a private channel before sending any details.

In the private report, give the version, operating system, affected component and observed impact. Use a fictional scene. Omit private project files, credentials and client profiles.
