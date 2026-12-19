import path from "node:path";
import { Store } from "./store.ts";
import { Engine } from "./engine.ts";
import { startServer } from "./server.ts";
import { demoWorkflows } from "./workflows.ts";

const [, , command, ...args] = process.argv;

function usage(): void {
  console.error(
    "Usage:\n" +
      "  node src/cli.ts run <name> [dbPath]\n" +
      "  node src/cli.ts list [dbPath]\n" +
      "  node src/cli.ts show <runId> [dbPath]\n" +
      "  node src/cli.ts serve [dbPath] [port]"
  );
  process.exit(1);
}

const dbPath = (arg: string | undefined) => arg ?? path.resolve("flowforge.db");

if (command === "run") {
  const name = args[0];
  if (!name) usage();
  const store = new Store({ dbPath: dbPath(args[1]) });
  const engine = new Engine(store);
  for (const def of demoWorkflows) engine.register(def);
  const run = await engine.start(name);
  console.log(`${run.id}  ${run.name}  ${run.status}`);
  for (const s of run.steps) {
    console.log(`  - ${s.name}: ${s.status}${s.output !== undefined ? " => " + JSON.stringify(s.output) : ""}${s.error ? " !! " + s.error : ""}`);
  }
  store.close();
} else if (command === "list") {
  const store = new Store({ dbPath: dbPath(args[0]) });
  for (const r of store.listRuns()) {
    console.log(`${r.id}  ${r.name}  ${r.status}`);
  }
  store.close();
} else if (command === "show") {
  const id = args[0];
  if (!id) usage();
  const store = new Store({ dbPath: dbPath(args[1]) });
  const r = store.getRun(id);
  if (!r) {
    console.error("not found");
    process.exit(1);
  }
  console.log(JSON.stringify(r, null, 2));
  store.close();
} else if (command === "serve") {
  startServer({ dbPath: dbPath(args[0]), port: args[1] ? Number(args[1]) : 4174 });
} else {
  usage();
}
