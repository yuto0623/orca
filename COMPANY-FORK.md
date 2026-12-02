# Updating the company fork

Keep `main` aligned with `upstream/main`. Keep company changes on `work`, which is the branch to build or distribute internally.

```sh
git fetch upstream
git switch main
git merge --ff-only upstream/main
git switch work
git merge main
pnpm check:changed --base=upstream/main
```

If the fast-forward fails, inspect the differences in `main` before updating it. Resolve merge conflicts on `work` and run the gate after the final edit. When sharing updates through a fork, verify its remote and account before pushing. Open an update pull request against `work` once it is tracked on the fork.

When upstream changes usage tracking, verify that Claude usage comes from the Claude Code status line, or from one minimal headless Claude Code turn (`claude -p` on Haiku) when the user clicks refresh, and Codex usage comes from the App Server RPC. Check startup, manual refresh, WSL, and inactive account previews for new direct calls. If Codex App Server fails, the latest usage is unavailable until a later refresh succeeds.

This fork changes usage reads. Redeeming a Codex reset credit remains a separate action that sends a direct request to ChatGPT.

The company build blocks publishing and updating public artifact links, accepting remote desktop connections, mobile pairing, in-app updates, and product telemetry. Plugins and MCP servers remain available.

It also blocks Orca Cloud sign-in, the bot connector relay (Slack, Linear, GitHub, webhooks), bot and skill sharing, Composio, bot tool OAuth sign-ins, and bot Google access. Bots still run locally with plain MCP tools. Without sign-in, existing artifact links can no longer be removed from Orca. The flags are in `src/shared/settings/company-build-policy.ts`. `src/shared/network/company-blocked-hosts.ts` refuses the Orca Cloud and Composio hosts in Orca's HTTP client, Node's global `fetch`, and WebSocket connections. When upstream adds a cloud service or host, add it there. `src/main/network/company-cloud-block.test.ts` fails if any of these is reachable again.

Build the Windows installer from `work` with `pnpm run build:win --publish never`. Install `dist/orca-windows-setup.exe` manually to update.
