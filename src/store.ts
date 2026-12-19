import { DatabaseSync } from "node:sqlite";
import type { WorkflowRun, StepRun } from "./types.ts";

export interface StoreOptions {
  dbPath: string;
}

export function initDb(dbPath: string): DatabaseSync {
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS steps (
      run_id TEXT NOT NULL,
      name TEXT NOT NULL,
      position INTEGER NOT NULL,
      status TEXT NOT NULL,
      output TEXT,
      error TEXT,
      started_at INTEGER,
      finished_at INTEGER,
      PRIMARY KEY (run_id, name),
      FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
    );
  `);
  return db;
}

export class Store {
  private db: DatabaseSync;

  constructor(opts: StoreOptions) {
    this.db = initDb(opts.dbPath);
  }

  createRun(id: string, name: string, stepNames: string[]): void {
    const now = Date.now();
    this.db.exec("BEGIN");
    try {
      this.db
        .prepare("INSERT INTO runs (id, name, status, created_at) VALUES (?, ?, 'running', ?)")
        .run(id, name, now);
      const insertStep = this.db.prepare(
        "INSERT INTO steps (run_id, name, position, status) VALUES (?, ?, ?, 'pending')"
      );
      stepNames.forEach((s, i) => insertStep.run(id, s, i));
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }

  markStepRunning(runId: string, stepName: string): void {
    this.db
      .prepare("UPDATE steps SET status = 'running', started_at = ? WHERE run_id = ? AND name = ?")
      .run(Date.now(), runId, stepName);
  }

  markStepDone(runId: string, stepName: string, output: unknown): void {
    this.db
      .prepare(
        "UPDATE steps SET status = 'done', output = ?, finished_at = ? WHERE run_id = ? AND name = ?"
      )
      .run(JSON.stringify(output ?? null), Date.now(), runId, stepName);
  }

  markStepFailed(runId: string, stepName: string, error: string): void {
    this.db
      .prepare(
        "UPDATE steps SET status = 'failed', error = ?, finished_at = ? WHERE run_id = ? AND name = ?"
      )
      .run(error, Date.now(), runId, stepName);
  }

  markRunDone(runId: string): void {
    this.db.prepare("UPDATE runs SET status = 'done' WHERE id = ?").run(runId);
  }

  markRunFailed(runId: string): void {
    this.db.prepare("UPDATE runs SET status = 'failed' WHERE id = ?").run(runId);
  }

  getRun(runId: string): WorkflowRun | null {
    const row = this.db
      .prepare("SELECT id, name, status, created_at FROM runs WHERE id = ?")
      .get(runId) as { id: string; name: string; status: string; created_at: number } | undefined;
    if (!row) return null;

    const stepRows = this.db
      .prepare(
        "SELECT name, status, output, error, started_at, finished_at FROM steps WHERE run_id = ? ORDER BY position"
      )
      .all(runId) as {
      name: string;
      status: string;
      output: string | null;
      error: string | null;
      started_at: number | null;
      finished_at: number | null;
    }[];

    const steps: StepRun[] = stepRows.map((s) => ({
      name: s.name,
      status: s.status as StepRun["status"],
      output: s.output === null ? undefined : JSON.parse(s.output),
      error: s.error ?? undefined,
      startedAt: s.started_at ?? undefined,
      finishedAt: s.finished_at ?? undefined,
    }));

    return {
      id: row.id,
      name: row.name,
      status: row.status as WorkflowRun["status"],
      createdAt: row.created_at,
      steps,
    };
  }

  listRuns(): WorkflowRun[] {
    const rows = this.db
      .prepare("SELECT id FROM runs ORDER BY created_at DESC")
      .all() as { id: string }[];
    return rows.map((r) => this.getRun(r.id)!).filter(Boolean);
  }

  close(): void {
    this.db.close();
  }
}
