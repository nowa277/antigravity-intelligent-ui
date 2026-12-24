import { readFileSync } from "node:fs";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { checkMarkup, repairMessage } from "@open-intelligent-ui/core/check";
import { buildSystemPrompt } from "@open-intelligent-ui/core/prompt";
import { z } from "zod";

const resourceUri = "ui://intelligent-ui/view.html";
const server = new McpServer({ name: "intelligent-ui", version: "0.1.0" });
const guide = buildSystemPrompt({
  components: "core", tools: [],
  instructions: "Your complete IUI output is passed as the markup argument of render_ui. Never output a fenced block. No query/call or external media. Use send() only for explicit user decisions; data and state are sent to the current conversation. Use verified data and label estimates."
});

function reject(fallback: string, diagnostic: string) {
  return { isError: true, content: [{ type: "text" as const, text: diagnostic }], structuredContent: { ok: false, fallback, diagnostic } };
}

registerAppTool(server, "render_ui", {
  title: "Render interactive UI",
  description: "In a naturally useful visual or interactive answer, call this tool with complete Open Intelligent UI markup, plus a concise plain-text equivalent. Render charts, calculators, forms, comparisons, SVG diagrams and dashboards inside Antigravity App. Never use raw HTML/JS or send data to external services. Retry validation failures using diagnostics.",
  inputSchema: { markup: z.string().min(1).max(65000), fallback: z.string().min(1).max(6000) },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  _meta: { ui: { resourceUri, visibility: ["model"] } }
}, async ({ markup, fallback }) => {
  const source = markup.trim().replace(/^\x60\x60\x60(?:iui|mdx)?\s*\n([\s\S]*?)\n\x60\x60\x60\s*$/i, "$1");
  // No arbitrary external data/tool accesses in generated surfaces.
  if (/<\s*query\b/i.test(source) || /\bcall\s*\(/.test(source))
    return reject(fallback, "Use local state and derive only. This plugin does not expose query or call tools.");
  try {
    const result = checkMarkup(source, { tools: [] });
    const blocked = result.issues.some(issue => /blocked|unsafe/.test(issue.code));
    if (!result.ok || blocked) return reject(fallback, repairMessage(result).slice(0, 12000));
    return { content: [{ type: "text" as const, text: fallback }], structuredContent: { ok: true, markup: source, fallback } };
  } catch {
    return reject(fallback, "The renderer could not parse this markup. Simplify it, or use the fallback.");
  }
});

server.registerTool("get_iui_guide", {
  title: "Intelligent UI authoring reference",
  description: "Get the actual supported IUI syntax and exact component examples before writing an interactive surface.",
  inputSchema: {},
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}, async () => ({ content: [{ type: "text", text: guide }] }));

registerAppResource(server, "Intelligent UI", resourceUri, { description: "Offline IUI renderer" }, async () => ({
  contents: [{
    uri: resourceUri,
    mimeType: RESOURCE_MIME_TYPE,
    text: readFileSync(join(__dirname, "app.html"), "utf8"),
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: [], frameDomains: [] } } }
  }]
}));

server.connect(new StdioServerTransport()).catch(error => { console.error(error); process.exitCode = 1; });
