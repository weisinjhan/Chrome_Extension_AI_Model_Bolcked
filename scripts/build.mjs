import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

await rm("dist", { recursive: true, force: true });

const compilerPath = fileURLToPath(
  new URL("../node_modules/typescript/bin/tsc", import.meta.url)
);
const compiler = spawn(process.execPath, [compilerPath], { stdio: "inherit" });
const exitCode = await new Promise((resolve, reject) => {
  compiler.once("error", reject);
  compiler.once("exit", (code) => resolve(code ?? 1));
});

if (exitCode !== 0) {
  process.exit(exitCode);
}

await mkdir("dist", { recursive: true });
await cp("manifest.json", "dist/manifest.json");
await mkdir("dist/config", { recursive: true });
await cp("config/blocked-extensions.json", "dist/config/blocked-extensions.json");
await mkdir("dist/popup", { recursive: true });
await cp("src/popup/popup.html", "dist/popup/popup.html");
await cp("src/popup/popup.css", "dist/popup/popup.css");

const contentScriptPath = "dist/content/demo-result-bridge.js";
const contentScript = await readFile(contentScriptPath, "utf8");
await writeFile(
  contentScriptPath,
  contentScript.replace(/\r?\nexport \{\};?\s*$/, "\n"),
  "utf8"
);
