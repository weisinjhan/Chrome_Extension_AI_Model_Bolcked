import { cp, mkdir, rm } from "node:fs/promises";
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
await cp("distribution/README.md", "dist/README.md");
await cp("distribution/DIST-CONTENTS.md", "dist/DIST-CONTENTS.md");
await cp("distribution/start-local-resolver-api.cmd", "dist/start-local-resolver-api.cmd");
await mkdir("dist/local-resolver-api", { recursive: true });
await cp("local-resolver-api/local-resolver-api.ps1", "dist/local-resolver-api/local-resolver-api.ps1");
await cp("local-resolver-api/README.md", "dist/local-resolver-api/README.md");
await mkdir("dist/popup", { recursive: true });
await cp("src/popup/popup.html", "dist/popup/popup.html");
await cp("src/popup/popup.css", "dist/popup/popup.css");
