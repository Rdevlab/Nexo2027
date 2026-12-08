import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRepositoryApi } from "./server/repositoryApi.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(root, ".env");

if (existsSync(envPath)) {
  const envText = readFileSync(envPath, "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }
    process.env[match[1]] = value;
  }
}

const dist = path.join(root, "dist");
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};
const handleRepositoryApi = createRepositoryApi(process.env);

createServer(async (req, res) => {
  if (req.url?.startsWith("/api/")) {
    try {
      await handleRepositoryApi(req, res);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ message: error.message }));
      }
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  const requestedPath = path.resolve(dist, `.${pathname}`);
  const safePath = requestedPath.startsWith(`${dist}${path.sep}`) || requestedPath === dist;
  let filePath = safePath ? requestedPath : path.join(dist, "index.html");
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    filePath = path.join(dist, "index.html");
  }
  if (!existsSync(filePath)) {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Production build not found. Run npm run build first.");
    return;
  }

  res.writeHead(200, {
    "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    createReadStream(filePath).pipe(res);
  }
}).listen(Number(process.env.PORT) || 3000, process.env.HOST || "0.0.0.0", () => {
  console.log(`Nexo register server listening on port ${Number(process.env.PORT) || 3000}`);
});
