import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Engine } from "./engine.ts";
import { Store } from "./store.ts";
import { demoWorkflows } from "./workflows.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..", "web");

export interface ServerOptions {
  dbPath: string;
  port?: number;
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

export function startServer(opts: ServerOptions): http.Server {
  const { dbPath, port = 4174 } = opts;
  const store = new Store({ dbPath });
  const engine = new Engine(store);
  for (const def of demoWorkflows) engine.register(def);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://localhost:${port}`);
    const p = url.pathname;

    try {
      if (p === "/api/workflows" && req.method === "GET") {
        return sendJson(res, 200, {
          workflows: [...new Set(demoWorkflows.map((w) => w.name))],
        });
      }

      if (p === "/api/runs" && req.method === "GET") {
        return sendJson(res, 200, { runs: store.listRuns() });
      }

      if (p === "/api/runs" && req.method === "POST") {
        const name = url.searchParams.get("name");
        if (!name) return sendJson(res, 400, { error: "missing name" });
        const run = await engine.start(name);
        return sendJson(res, 201, run);
      }

      const runMatch = p.match(/^\/api\/runs\/([^/]+)$/);
      if (runMatch && req.method === "GET") {
        const run = store.getRun(runMatch[1]);
        if (!run) return sendJson(res, 404, { error: "not found" });
        return sendJson(res, 200, run);
      }

      // Static files
      const filePath =
        p === "/" ? path.join(webDir, "index.html") : path.join(webDir, p);
      if (
        filePath.startsWith(webDir) &&
        fs.existsSync(filePath) &&
        fs.statSync(filePath).isFile()
      ) {
        const ext = path.extname(filePath);
        const type =
          ext === ".html" ? "text/html" :
          ext === ".js" ? "text/javascript" :
          ext === ".css" ? "text/css" : "application/octet-stream";
        res.writeHead(200, { "content-type": type });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      sendJson(res, 404, { error: "not found" });
    } catch (e) {
      sendJson(res, 500, { error: e instanceof Error ? e.message : String(e) });
    }
  });

  server.listen(port, () => {
    console.log(`flowforge server: http://localhost:${port}  (db: ${dbPath})`);
  });
  return server;
}
