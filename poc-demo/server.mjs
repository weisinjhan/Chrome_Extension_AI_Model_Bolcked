import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./", import.meta.url));
const port = 8080;
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".gguf": "application/octet-stream",
  ".html": "text/html; charset=utf-8",
  ".onnx": "application/octet-stream",
  ".pdf": "application/pdf",
  ".safetensors": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8"
};

function resolveRequestPath(requestUrl) {
  const pathname = decodeURIComponent(new URL(requestUrl, `http://localhost:${port}`).pathname);
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = resolve(root, relativePath);
  return filePath.startsWith(root.endsWith(sep) ? root : `${root}${sep}`) ? filePath : undefined;
}

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url ?? "/", `http://localhost:${port}`);
    if (requestUrl.pathname === "/redirect") {
      const targetValue = requestUrl.searchParams.get("target");
      if (targetValue === null) {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Missing target URL");
        return;
      }

      const target = new URL(targetValue);
      if (target.protocol !== "http:" && target.protocol !== "https:") {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Only HTTP and HTTPS targets are allowed");
        return;
      }

      response.writeHead(302, {
        "Cache-Control": "no-store",
        "Location": target.toString()
      });
      response.end();
      return;
    }

    const filePath = resolveRequestPath(request.url ?? "/");
    if (filePath === undefined || !(await stat(filePath)).isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const headers = {
      "Cache-Control": "no-store",
      "Content-Type": contentTypes[extname(filePath)] ?? "application/octet-stream"
    };
    const isFixture = filePath.startsWith(resolve(root, "files") + sep);
    response.writeHead(200, isFixture
      ? { ...headers, "Content-Disposition": `attachment; filename="${filePath.split(sep).at(-1)}"` }
      : headers);
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`POC Demo: http://localhost:${port}`);
  console.log("Press Ctrl+C to stop the server.");
});
