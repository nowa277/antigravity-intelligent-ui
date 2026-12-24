import assert from "node:assert/strict";
import { test, after, before } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFile } from "node:fs/promises";
const client = new Client({name:"iui-smoke-test",version:"0.1.0"});
before(async () => {
  await client.connect(new StdioClientTransport({command:process.execPath,args:["dist/bootstrap.cjs"],stderr:"pipe"}));
});
after(async()=>{ await client.close(); });
test("advertises MCP App with inline resource URI", async()=>{
  const {tools} = await client.listTools();
  const tool = tools.find(t=>t.name==="render_ui");
  assert.equal(tool._meta.ui.resourceUri, "ui://intelligent-ui/view.html");
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.ok(tools.some(t=>t.name==="get_iui_guide"));
});
test("returns valid interactive markup and fallback", async()=>{
  const markup = '<state n={1} /><derive total={n * 3} /><card><text>{total}</text><Button on:click={n += 1}>Increase</Button></card>';
  const result = await client.callTool({name:"render_ui",arguments:{markup,fallback:"Quantity 1; total 3."}});
  assert.equal(result.structuredContent.ok,true);
  assert.equal(result.structuredContent.markup,markup);
  assert.equal(result.content[0].text,"Quantity 1; total 3.");
});
test("rejects unknown components, script and tool access",async()=>{
  for(const markup of ['<MissingWidget />','<script>alert(1)</script>','<query id="x" tool="readSecret" />','<Button on:click={call("writeFile")}>Write</Button>']){
    const result = await client.callTool({name:"render_ui",arguments:{markup,fallback:"Text."}});
    assert.equal(result.isError,true,markup);
    assert.equal(result.structuredContent.ok,false,markup);
  }
});
test("serves a single self-contained HTML resource with restrictive CSP",async()=>{
  const result = await client.readResource({uri:"ui://intelligent-ui/view.html"});
  assert.equal(result.contents[0].mimeType,"text/html;profile=mcp-app");
  assert.equal(result.contents[0].text,await readFile("dist/app.html","utf8"));
  assert.equal(result.contents[0]._meta.ui.csp.connectDomains.length,0);
  assert.ok(Buffer.byteLength(result.contents[0].text) < 10*1024*1024);
});
test("provides actual upstream syntax",async()=>{
  const result=await client.callTool({name:"get_iui_guide",arguments:{}});
  assert.ok(result.content[0].text.includes("Writing an interface"));
  assert.ok(result.content[0].text.includes("<state"));
});
