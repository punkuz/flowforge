import type { WorkflowDef } from "./types.ts";

export const demoWorkflows: WorkflowDef[] = [
  {
    name: "hello",
    steps: [
      { name: "greet", run: () => "hello" },
      { name: "shout", run: (ctx) => String(ctx.outputs.greet).toUpperCase() },
    ],
  },
  {
    name: "flaky",
    steps: [
      { name: "ok", run: () => "fine" },
      {
        name: "boom",
        run: () => {
          throw new Error("intentional failure for demo");
        },
      },
    ],
  },
];
