import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
test("sandboxed widget renders, increments state, sends selection and receives dark theme", async () => {
  const markup = '<state n={1} /><derive total={n * 3} /><card><text>Total: {total}</text><Button on:click={n += 1}>Increase</Button><Button on:click={send("Selected " + n, { n })}>Send selection</Button></card>';
  const payload = { content:[{type:"text",text:"Total: 3"}], structuredContent:{ok:true,markup,fallback:"Total: 3"} };
  const html = await readFile("dist/app.html", "utf8");
  const fixture = '<!doctype html><html><body><iframe sandbox="allow-scripts" id="app" src="/app.html" style="width:400px;height:600px;border:0"></iframe><script>const frame=document.getElementById("app");window.messages=[];const result='+JSON.stringify(payload)+';const post=(m)=>frame.contentWindow.postMessage({jsonrpc:"2.0",...m},"*");window.addEventListener("message",e=>{if(e.source!==frame.contentWindow)return;const m=e.data;window.messages.push(m);if(m.method==="ui/initialize")post({id:m.id,result:{protocolVersion:m.params.protocolVersion,hostInfo:{name:"test-host",version:"1.0.0"},hostCapabilities:{message:{text:{}}},hostContext:{theme:"dark"}}});else if(m.method==="ui/notifications/initialized"){post({method:"ui/notifications/tool-input",params:{arguments:{markup:result.structuredContent.markup}}});post({method:"ui/notifications/tool-result",params:result});}else if(m.method==="ui/message")post({id:m.id,result:{}});});</script></body></html>';
  const server = createServer((req,res)=>{res.setHeader("Content-Type","text/html;charset=utf-8");res.end(req.url==="/app.html"?html:fixture)});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{})});
    const page = await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto("http://127.0.0.1:"+server.address().port);
    const frame=page.frameLocator("#app");
    await frame.getByText("Total: 3",{exact:true}).waitFor({timeout:15000});
    await frame.getByRole("button",{name:"Increase"}).click();
    await frame.getByText("Total: 6",{exact:true}).waitFor();
    assert.equal(await frame.locator("html").getAttribute("data-theme"),"dark");
    await frame.getByRole("button",{name:"Send selection"}).click();
    await page.waitForFunction(()=>window.messages.some(m=>m.method==="ui/message"));
    const message=await page.evaluate(()=>window.messages.find(m=>m.method==="ui/message"));
    assert.match(message.params.content[0].text,/Selected 2/);
    assert.deepEqual(errors,[]);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
