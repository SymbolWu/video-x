import { AsyncLocalStorage } from "node:async_hooks";

export interface Delivery {
  id: string;
  createdOn: Date;
  startedOn: Date;
  retryCount: number;
}

type Phase =
  | "lock"
  | "preflight"
  | "prepare"
  | "publish"
  | "cleanup"
  | "finish";
type Operation =
  | "copy"
  | "digest"
  | "sync"
  | "link"
  | "publishLock"
  | "relations";
type Outcome =
  | "published"
  | "queued"
  | "inProgress"
  | "done"
  | "skipped"
  | "cleanupPending"
  | "failed";
const elapsed = (start: number) =>
  Math.round((performance.now() - start) * 10) / 10;

// One context per request or queue delivery. A retry gets its own timings even
// when it resumes a file plan created several days earlier.
const active = new AsyncLocalStorage<PublishTiming>();
export class PublishTiming {
  private readonly start = performance.now();
  private since = this.start;
  private phase: Phase = "lock";
  private phases: Partial<Record<Phase, number>> = {};
  private operations: Record<string, number> = {};
  private counts: Record<string, number> = {};
  private errorCode?: string;
  runId?: string;
  itemId?: string;
  outcome: Outcome = "failed";
  files = 0;
  bytes = 0;
  copiedBytes = 0;
  fastMoves = 0;
  reusedTargets = 0;

  constructor(
    private readonly kind: "request" | "move",
    private readonly job?: Delivery,
  ) {}

  next(phase: Phase) {
    this.phases[this.phase] = elapsed(this.since);
    this.phase = phase;
    this.since = performance.now();
  }

  static current() {
    return active.getStore();
  }

  async measure<T>(operation: Operation, work: () => Promise<T>) {
    const key = this.phase + "." + operation;
    const start = performance.now();
    try {
      return await work();
    } finally {
      this.operations[key] =
        Math.round(((this.operations[key] ?? 0) + elapsed(start)) * 10) / 10;
      this.counts[key] = (this.counts[key] ?? 0) + 1;
    }
  }

  fail(error: unknown, cleanup = false) {
    this.outcome = cleanup ? "cleanupPending" : "failed";
    const code = (error as { code?: unknown } | null)?.code;
    this.errorCode =
      typeof code === "string" && /^[A-Z0-9_]{1,64}$/.test(code)
        ? code
        : "UNKNOWN";
  }

  async track<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await active.run(this, work);
    } catch (error) {
      this.fail(error);
      throw error;
    } finally {
      // Never serialize a job payload, path, exception message or stack.
      try {
        this.phases[this.phase] = elapsed(this.since);
        const job = this.job;
        const queueMs =
          job && Math.max(0, job.startedOn.getTime() - job.createdOn.getTime());
        const durationMs = elapsed(this.start);
        console.log(
          JSON.stringify({
            event: "import.publish",
            at: new Date().toISOString(),
            kind: this.kind,
            itemId: this.itemId,
            runId: this.runId,
            jobId: job?.id,
            retryCount: job?.retryCount,
            outcome: this.outcome,
            errorCode: this.errorCode,
            failedPhase: this.errorCode ? this.phase : undefined,
            queueMs,
            durationMs,
            totalMs:
              queueMs === undefined
                ? undefined
                : Math.round((queueMs + durationMs) * 10) / 10,
            phasesMs: this.phases,
            operationsMs: this.operations,
            counts: this.counts,
            ...(this.kind === "move"
              ? {
                  files: this.files,
                  bytes: this.bytes,
                  copiedBytes: this.copiedBytes,
                  fastMoves: this.fastMoves,
                  reusedTargets: this.reusedTargets,
                }
              : {}),
          }),
        );
      } catch {
        /* Telemetry must not affect a committed publication. */
      }
    }
  }
}

export function timed<T>(op: Operation, work: () => Promise<T>): Promise<T> {
  const timing = PublishTiming.current();
  return timing ? timing.measure(op, work) : work();
}
