export type StepStatus = "pending" | "running" | "done" | "failed";

export interface WorkflowDef {
  name: string;
  steps: StepDef[];
}

export interface StepDef {
  name: string;
  /** Runs the step. Returning a value records it as the step output. */
  run: (ctx: StepContext) => Promise<unknown> | unknown;
}

export interface StepContext {
  workflowId: string;
  stepName: string;
  /** Outputs of previously completed steps, keyed by step name. */
  outputs: Record<string, unknown>;
}

export interface WorkflowRun {
  id: string;
  name: string;
  status: "running" | "done" | "failed";
  createdAt: number;
  steps: StepRun[];
}

export interface StepRun {
  name: string;
  status: StepStatus;
  output?: unknown;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
}
