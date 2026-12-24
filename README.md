# Intelligent UI for Antigravity

An unofficial, open-source Antigravity plugin that automatically turns useful answers into interactive interfaces using [Open Intelligent UI](https://github.com/wzc520pyfm/open-intelligent-ui) and the [MCP Apps standard](https://antigravity.google/docs/mcp-apps/). It uses the model already running in Antigravity; it does not require a new API key, account, cloud service, or model subscription.

## Install

**Prerequisites:** Antigravity **App** v2.34.0 or newer, the `agy` CLI, and Node.js 22+ available on PATH. The IDE and CLI can use the text fallback but cannot display MCP App views.

Run once in a terminal:

```sh
agy plugin install https://github.com/nowa277/antigravity-intelligent-ui
```

Open the Antigravity App, confirm Intelligent UI is enabled under Plugins → Installed, and start a new chat. The distribution includes the compiled MCP server and UI renderer, so no npm install or build is needed on the user's machine.

To update, use the App's plugin management or reinstall from the repository as supported by your Antigravity version. To disable, turn the plugin off under Plugins → Installed.

## Try it

Ask ordinary questions; no slash command required. For example:

- "Compare 3 VPS configurations and let me change CPU, RAM and monthly price."
- "Explain TCP congestion control with an interactive diagram."
- "Make a savings calculator showing years to my goal as I change the monthly amount."
- "Create a quiz about protein translation."

The always-on rule encourages the agent to select UI when it helps. The model calls the `render_ui` MCP tool, which checks the markup and returns a self-contained inline view. The fallback is accessible as ordinary text. `/intelligent-ui` explicitly loads the authoring skill if required.

## Architecture

`rules/AGENTS.md` → authoring skill → existing Antigravity model → `render_ui` → upstream `checkMarkup` → MCP Apps → upstream React renderer. Local state, controls, charts, SVG and derived values update in the iframe, without model calls. Explicit `send()` interactions forward a bounded message to the current conversation through the host's MCP Apps bridge. The host controls the model's next turn and any external action. Theme follows the host's light/dark setting.

This is intentionally not a patch to the Antigravity chat renderer. Automatic invocation is model-selected and may vary. Because Antigravity typically mounts UI after a tool result, this version renders the completed validated markup rather than promising ChatGPT-style token-by-token rendering. It does not expose live external tool queries or destructive actions from inside the view.

## Develop

```sh
npm ci
npm run build
npm run typecheck
npm test
agy plugin validate . --strict
agy plugin install .
```

Browser regression test (requires Playwright Chromium; run `npx playwright install chromium` as needed): `npm run test:browser`. Set `CHROMIUM_BIN` to an existing Chromium executable if preferred.

Build creates an offline, single-file HTML resource and a standalone Node server, then splits compressed, integrity-checked bundles into text chunks under `dist/bundle/`. These are generated files, not runtime dependencies. Source is in `src/` and build logic in `scripts/`.

## Safety

No arbitrary model-generated JavaScript is executed. The upstream IUI expression interpreter and markup validator are used; scripts, invalid components and unregistered tool calls are rejected. The iframe requests no network domains or file-system access. Outbound media is disabled; HTTPS links are delegated to the host. Only explicit UI selections are sent back to the active chat. Never put passwords, private keys or other unnecessary sensitive values in a generated widget.

The plugin is an independent integration, not an official Google or OpenAI product. Code is MIT-licensed. Open Intelligent UI and bundled dependencies keep their original licenses; see `THIRD_PARTY_NOTICES.md`.

## 中文说明

需要 Antigravity App 2.34.0+ 以及 Node.js 22+，在终端执行上面的安装命令后启用插件并开启新对话。它会在适合可视化、图表、计算器或交互式选择的场景尝试自动调用 UI，无需额外模型 API。最终是否触发由当前 Agent 判断；IDE/CLI 不支持 MCP App 交互界面时会返回文本。插件遵循原生 MCP Apps 接口，不修改客户端源码。
