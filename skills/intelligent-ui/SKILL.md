---
name: intelligent-ui
description: Automatically render useful interactive visual explanations, calculators, charts, comparison cards, dashboards, SVG diagrams, quizzes, forms, filters, selectors and progress trackers directly in Antigravity chat. Use when interactivity helps the user understand, compare, calculate or choose, even without an explicit visual request.
---

# Intelligent UI

Use only when a visual or interactive surface improves understanding. Obtain real values and sources first; distinguish estimates from facts. Use the user's language, accessible labels, responsive layouts and native theme tokens. Prefer one coherent surface over many cards.

Call the renderer MCP tool `render_ui` with `markup` (complete IUI markup) and `fallback` (plain-language equivalent). Do not output the markup as regular assistant text. Use local state for changes and explicit `send()` only when the user wants to hand a decision back to the agent. Do not register or call other tools; do not use `<query>`, `call()`, external images, scripts, iframes, or arbitrary JavaScript. Use only read-only calculations and in-widget interactions. No links that perform actions. Avoid collecting sensitive data.

Read [authoring reference](references/authoring.md) or call the plugin's `get_iui_guide` tool when needed for exact syntax and widget props. If the renderer rejects markup, read the validation diagnostics, repair it, and retry no more than twice. If unsuccessful, give the fallback in text.

Example (a local calculator):

```iui
<state quantity={3} price={20} />
<derive total={quantity * price} />
<card gap={3} padding={3}>
  <text color="muted" size="sm">Total price</text>
  <text size="2xl" weight="semibold"><Number value={total} format="currency" digits={2} /></text>
  <row wrap>
    <text>Quantity: {quantity}</text>
    <spacer />
    <Button on:click={quantity = max(1, quantity - 1)} aria-label="Decrease quantity">−</Button>
    <Button on:click={quantity += 1} aria-label="Increase quantity">+</Button>
  </row>
  <Button on:click={send("Use quantity " + quantity, { quantity, total })}>Use this quantity</Button>
</card>
```

IUI is a restricted markup language, not JSX. Close all tags, put declarations first, use `{#if ...}` and `{#each ...}` rather than JSX, use normal `on:click` handlers, and deliver only the markup string (no Markdown code fence) to the MCP tool. When a number changes, calculate it using state/derive; do not invent data. Interactions that do not need the agent should remain local. If the App cannot display the MCP view, give a normal concise answer.
