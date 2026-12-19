import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Store } from "../src/store.ts";
import { Engine } from "../src/engine.ts";
import type { WorkflowDef } from "../src/types.ts";

function tmpDb(): { dbPath: string; cleanup: () => void } {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flowforge-"));
  return {
    dbPath: path.join(tmp, "flowforge.db"),
    cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
  };
}

test("runs a workflow sequentially and records step outputs", async () => {
  const { dbPath, cleanup } = tmpDb();
  try {
    const store = new Store({ dbPath });
    const engine = new Engine(store);

    const def: WorkflowDef = {
      name: "add-then-double",
      steps: [
        { name: "add", run: (ctx) => 2 + 3 },
        { name: "double", run: (ctx) => (ctx.outputs.add as number) * 2 },
      ],
    };
    engine.register(def);

    const run = await engine.start("add-then-double");
    assert.equal(run.status, "done");
    assert.deepEqual(
      run.steps.map((s) => [s.name, s.status, s.output]),
      [
        ["add", "done", 5],
        ["double", "done", 10],
      ]
    );
    store.close();
  } finally {
    cleanup();
  }
});

test("stops at the first failing step and marks the run failed", async () => {
  const { dbPath, cleanup } = tmpDb();
  try {
    const store = new Store({ dbPath });
    const engine = new Engine(store);
    engine.register({
      name: "boom",
      steps: [
        { name: "ok", run: () => "fine" },
        {
          name: "bad",
          run: () => {
            throw new Error("kaboom");
          },
        },
        { name: "never", run: () => "should not run" },
      ],
    });

    const run = await engine.start("boom");
    assert.equal(run.status, "failed");
    assert.deepEqual(
      run.steps.map((s) => [s.name, s.status]),
      [
        ["ok", "done"],
        ["bad", "failed"],
        ["never", "pending"],
      ]
    );
    assert.equal(run.steps[1].error, "kaboom");
    store.close();
  } finally {
    cleanup();
  }
});

test("run state persists across store restarts", async () => {
  const { dbPath, cleanup } = tmpDb();
  try {
    const store1 = new Store({ dbPath });
    const engine = new Engine(store1);
    engine.register({
      name: "persist",
      steps: [
        { name: "a", run: () => 1 },
        { name: "b", run: () => 2 },
      ],
    });
    const run = await engine.start("persist");
    store1.close();

    const store2 = new Store({ dbPath });
    const reloaded = store2.getRun(run.id);
    assert.ok(reloaded);
    assert.equal(reloaded!.status, "done");
    assert.equal(reloaded!.steps[0].output, 1);
    assert.equal(reloaded!.steps[1].output, 2);
    store2.close();
  } finally {
    cleanup();
  }
});
