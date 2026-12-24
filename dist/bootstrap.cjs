/* Trusted, prebuilt plugin launcher. No generated IUI markup is executed here. */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { gunzipSync } = require("node:zlib");
const { createHash } = require("node:crypto");
const dir = path.join(__dirname, "bundle");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "antigravity-iui-"));
process.on("exit", () => { try { fs.rmSync(temp, { recursive: true, force: true }); } catch {} });
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  for (const name of ["server.cjs", "app.html"]) {
    const entry = manifest[name];
    if (!entry || !Number.isSafeInteger(entry.chunks) || entry.chunks < 1 || entry.chunks > 100) throw new Error("Invalid bundle manifest");
    const chunks = Array.from({ length: entry.chunks }, (_, i) => fs.readFileSync(path.join(dir, name + "." + String(i).padStart(3, "0") + ".b64"), "ascii").trim());
    const data = gunzipSync(Buffer.from(chunks.join(""), "base64"));
    if (createHash("sha256").update(data).digest("hex") !== entry.sha256) throw new Error("Plugin bundle integrity check failed: " + name);
    fs.writeFileSync(path.join(temp, name), data, { mode: 0o600 });
  }
  require(path.join(temp, "server.cjs"));
} catch (error) {
  console.error("Intelligent UI failed to start:", error.message);
  process.exitCode = 1;
}
