import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@modelcontextprotocol/ext-apps";
import { IntelligentUI } from "@open-intelligent-ui/react";
import type { SurfaceAction } from "@open-intelligent-ui/core";
import "@open-intelligent-ui/react/styles.css";
import "./view.css";

type Answer = { ok: boolean; markup?: string; fallback: string; diagnostic?: string };
const app = new App({ name: "Intelligent UI", version: "0.1.0" });
const root = createRoot(document.getElementById("root")!);
const initial = { answer: null as Answer | null, theme: "light" as "light" | "dark", error: "" };
let current = initial;

function update(patch: Partial<typeof initial>) {
  current = { ...current, ...patch };
  document.documentElement.dataset.theme = current.theme;
  root.render(<View {...current} />);
}
function normalizeResult(value: unknown): Answer | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<Answer>;
  if (typeof v.ok !== "boolean" || typeof v.fallback !== "string") return null;
  if (v.ok && typeof v.markup !== "string") return null;
  return { ok: v.ok, markup: v.markup, fallback: v.fallback, diagnostic: v.diagnostic };
}
function View({ answer, theme, error }: typeof initial) {
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState(false);
  useEffect(() => { setWarning(false); setNotice(""); }, [answer]);

  function onAction(action: SurfaceAction) {
    if (action.type === "send") {
      if (sending) return true;
      setSending(true);
      setNotice("");
      // Keep data plain and bounded. This is a user-triggered message, not permission to execute.
      let context = "";
      try {
        const data = JSON.stringify({ selection: action.data, state: action.state });
        if (data && data.length <= 8000) context = "\n\nSelected widget data: " + data;
      } catch { /* text still works */ }
      void app.sendMessage({
        role: "user",
        content: [{ type: "text", text: action.text.slice(0, 4000) + context }]
      }).then(result => {
        setNotice(result?.isError ? "Could not send the selection. Please retry." : "Selection sent to the conversation.");
      }).catch(() => setNotice("Could not send the selection. Please retry.")).finally(() => setSending(false));
      return true;
    }
    if (action.type === "open") {
      try {
        const url = new URL(action.url);
        if (url.protocol !== "https:") throw new Error("unsupported link");
        void app.openLink({ url: url.href }).catch(() => setNotice("The host could not open this link."));
      } catch { setNotice("Only HTTPS links can be opened."); }
      return true;
    }
    if (action.type === "copy") {
      void navigator.clipboard?.writeText(action.text).then(() => setNotice("Copied.")).catch(() => setNotice("Clipboard access is unavailable."));
      return true;
    }
    return undefined;
  }
  if (error) return <div className="status">{error}</div>;
  if (!answer) return <div className="status" role="status">Preparing interactive view…</div>;
  if (!answer.ok || !answer.markup) return <div className="fallback">{answer.fallback}</div>;
  return <main>
    <IntelligentUI key={answer.markup} source={answer.markup} scheme={theme} streaming={false}
      tools={{}} onAction={onAction} onWarning={() => setWarning(true)}
      allowUrl={(url, kind) => kind === "link" && /^https:\/\//i.test(url)}
      />
    {(warning || notice || sending) && <div className="status" role="status">{sending ? "Sending…" : notice || "Some elements could not render."}</div>}
    {warning && <details className="fallback"><summary>Plain-text answer</summary>{answer.fallback}</details>}
  </main>;
}
app.ontoolresult = result => {
  const answer = normalizeResult(result.structuredContent);
  if (answer) update({ answer, error: "" });
  else {
    const message = result.content?.find(item => item.type === "text")?.text;
    update({ answer: { ok: false, fallback: message || "No interactive content received." }, error: "" });
  }
};
app.onhostcontextchanged = context => {
  if (context.theme === "dark" || context.theme === "light") update({ theme: context.theme });
};
app.ontoolcancelled = () => update({ error: "The tool invocation was cancelled." });
app.onerror = () => { /* host may still deliver a result; do not discard a valid view */ };
update({});
void app.connect().then(() => {
  const theme = app.getHostContext()?.theme;
  if (theme === "dark" || theme === "light") update({ theme });
}).catch(() => update({ error: "Could not connect to the MCP Apps host." }));
