# flowforge

Durable workflow execution engine — define multi-step workflows, run them
sequentially, persist execution state in SQLite, and inspect runs from a CLI
or a local web UI.

## What it does

- Define workflows as ordered steps (each step is a function that can read
  previous step outputs).
- Execute a workflow sequentially and persist state after every step.
- Record per-step status: `pending`, `running`, `done`, `failed` — plus output
  or error, and start/finish timestamps.
- Stop at the first failing step and mark the run `failed`.
- Start and inspect runs from the CLI or a local browser UI.
- State survives restarts (SQLite).

## How it works

1. **Store** — SQLite schema with `runs` and `steps` tables. Every state
   transition is written to disk.
2. **Engine** — runs steps in order, passing previous outputs to each step;
   records running/done/failed per step and the run's terminal status.
3. **API + CLI** — start a run (`POST /api/runs?name=…`), list runs, fetch a
   run, list workflows.
4. **Web UI** — pick a workflow, start a run, see step statuses and outputs;
   click a past run to inspect it.

## Requirements

- Node.js 22+ (uses the built-in `node:sqlite` module; no native deps)
- A browser for the local UI

## Usage

    node src/cli.ts run <name> [dbPath]
    node src/cli.ts list [dbPath]
    node src/cli.ts show <runId> [dbPath]
    node src/cli.ts serve [dbPath] [port]

Example:

    node src/cli.ts run hello /tmp/ff.db
    node src/cli.ts serve /tmp/ff.db 4174
    # open http://localhost:4174

Built-in demo workflows: `hello` (two steps, succeeds) and `flaky` (fails on
the second step).

## Tests

    npm test            # unit tests (engine + store)
    npx playwright test # end-to-end UI test

## Project status

This is a functional starting point: workflow definitions, sequential
execution, SQLite persistence, failure tracking, CLI, HTTP API, minimal web
UI, unit tests, and an E2E test are all working.

The durable-execution features below are **planned development work, not yet
implemented**.

## Development Roadmap

### Session 1 — durable execution and replay
- Recover interrupted runs on restart: resume from persisted state without
  re-executing completed steps.
- Record step outputs and replay them deterministically.
- Failure injection: kill the process mid-workflow and verify recovery.

### Session 2 — retries and timeouts
- Configurable retry policies per step (attempts, backoff).
- Per-step and per-run timeouts.

### Session 3 — parallel step dependencies
- Declare step dependencies and run independent steps in parallel.
- Deterministic completion semantics and state persistence.

### Session 4 — exactly-once verification
- Append-only step-execution log.
- Kill -9 at random points; verify no completed step is re-executed and the
  final state equals an uninterrupted run.

### Session 5 — local distributed workers
- Multiple local worker processes on one machine sharing the SQLite store.
- Claim/lease semantics so a crashed worker's steps are recovered.

### Session 6 — benchmarks and UI
- Benchmarks on large generated histories, memory limits, expanded web UI
  and filters.
