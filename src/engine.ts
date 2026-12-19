import { randomUUID } from "node:crypto";
import type { Store } from "./store.ts";
import type { WorkflowDef, StepContext, WorkflowRun } from "./types.ts";

export class Engine {
  private store: Store;
  private defs = new Map<string, WorkflowDef>();

  constructor(store: Store) {
    this.store = store;
  }

  register(def: WorkflowDef): void {
    this.defs.set(def.name, def);
  }

  getDef(name: string): WorkflowDef | undefined {
    return this.defs.get(name);
  }

  async start(name: string): Promise<WorkflowRun> {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown workflow: ${name}`);

    const id = randomUUID();
    this.store.createRun(id, name, def.steps.map((s) => s.name));

    const outputs: Record<string, unknown> = {};

    for (const step of def.steps) {
      this.store.markStepRunning(id, step.name);
      const ctx: StepContext = { workflowId: id, stepName: step.name, outputs };
      try {
        const out = await step.run(ctx);
        outputs[step.name] = out;
        this.store.markStepDone(id, step.name, out);
      } catch (e) {
        this.store.markStepFailed(id, step.name, e instanceof Error ? e.message : String(e));
        this.store.markRunFailed(id);
        return this.store.getRun(id)!;
      }
    }

    this.store.markRunDone(id);
    return this.store.getRun(id)!;
  }
}
