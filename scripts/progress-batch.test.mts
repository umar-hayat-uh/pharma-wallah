/**
 * applyProgressEvents (src/lib/progress-server.ts) against an in-memory fake of
 * the few PostgREST calls it makes. No database, no network.
 *
 *   node --test scripts/progress-batch.test.mts
 *
 * What it pins down (2026-11-30, performance Phase 3): a batch costs a fixed
 * number of database calls whatever its size, and an event still fails exactly
 * when one of its own writes fails — the contract the batched route reports
 * back to the client (`applied`, `failed`, `errors[]`).
 */
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./lib/ts-resolve.mjs", import.meta.url);

const { applyProgressEvents, applyProgressEvent, ProgressEventValidationError } = await import(
  "../src/lib/progress-server.ts"
);

type Row = Record<string, any>;

/** A fake service-role client: tables are arrays; `failOn` makes a write fail. */
function fakeDb(opts: { progress?: Row | null; failOn?: (table: string, op: string, row: Row | Row[]) => boolean } = {}) {
  const tables: Record<string, Row[]> = {
    progress: opts.progress ? [{ ...opts.progress }] : [],
    unit_progress: [],
    flashcard_progress: [],
    quiz_attempts: [],
    spotting_progress: [],
    activity_log: [],
  };
  const calls: string[] = [];
  const fail = (t: string, op: string, r: Row | Row[]) =>
    opts.failOn?.(t, op, r) ? { message: `${op} ${t} failed` } : null;

  const client = {
    from(table: string) {
      return {
        select() {
          return {
            eq(_col: string, val: string) {
              return {
                async maybeSingle() {
                  calls.push(`select ${table}`);
                  return { data: tables[table].find((r) => r.user_id === val) ?? null, error: null };
                },
              };
            },
          };
        },
        insert(rows: Row | Row[]) {
          const list = Array.isArray(rows) ? rows : [rows];
          const run = () => {
            calls.push(`insert ${table} x${list.length}`);
            const error = fail(table, "insert", rows);
            if (!error) for (const r of list) tables[table].push(table === "progress" ? { id: "p1", ...r } : { ...r });
            return error;
          };
          return {
            select() {
              return {
                async single() {
                  const error = run();
                  return { data: error ? null : { id: "p1" }, error };
                },
              };
            },
            then(resolve: (v: unknown) => void) {
              resolve({ error: run() });
            },
          };
        },
        async upsert(row: Row) {
          calls.push(`upsert ${table}`);
          const error = fail(table, "upsert", row);
          if (!error) tables[table].push({ ...row });
          return { error };
        },
        update(patch: Row) {
          return {
            async eq(_col: string, id: string) {
              calls.push(`update ${table}`);
              const error = fail(table, "update", patch);
              if (!error) Object.assign(tables[table].find((r) => r.id === id) ?? {}, patch);
              return { error };
            },
          };
        },
      };
    },
  };
  return { client: client as any, tables, calls };
}

const user = { id: "u1", email: "student@example.org", user_metadata: { full_name: "A Student" } };

const unit = (n: number, extra: Row = {}) => ({ type: "unit", unitId: `u${n}`, unitTitle: `Unit ${n}`, ...extra });

test("a batch costs the same number of database calls whatever its size", async () => {
  for (const size of [1, 5, 25]) {
    const db = fakeDb({ progress: { id: "p1", user_id: "u1", total_time_spent_min: 0 } });
    await applyProgressEvents(db.client, user, Array.from({ length: size }, (_, i) => unit(i)));
    // read progress + N upserts (parallel, one stage) + 1 activity insert + 1 update
    assert.equal(db.calls.filter((c) => c.startsWith("select")).length, 1);
    assert.equal(db.calls.filter((c) => c.startsWith("insert activity_log")).length, 1);
    assert.equal(db.calls.filter((c) => c.startsWith("update progress")).length, 1);
    assert.equal(db.tables.activity_log.length, size);
  }
});

test("creates the progress row once for a brand-new account", async () => {
  const db = fakeDb();
  const errs = await applyProgressEvents(db.client, user, [unit(1), { type: "activity", label: "x" }]);
  assert.deepEqual(errs, [null, null]);
  assert.equal(db.tables.progress.length, 1);
  assert.equal(db.tables.progress[0].display_name, "A Student");
});

test("activity rows keep the events' order and labels", async () => {
  const db = fakeDb({ progress: { id: "p1", user_id: "u1" } });
  await applyProgressEvents(db.client, user, [
    unit(1, { completed: true }),
    { type: "quiz", quizId: "q", subject: "Biochem", score: 3, total: 5 },
    { type: "spotting", lessonId: "kidney" },
    { type: "flashcard", category: "antibiotics" },
    { type: "activity", label: "Opened tool", href: "/x" },
  ]);
  const log = db.tables.activity_log;
  assert.deepEqual(
    log.map((r) => r.label),
    ["Finished: Unit 1", "Quiz: Biochem – 3/5", "Spotting: kidney", "Practiced flashcards: antibiotics", "Opened tool"],
  );
  assert.deepEqual(log.map((r) => r.type), ["unit", "quiz", "spotting", "flashcard", "generic"]);
  const ts = log.map((r) => Date.parse(r.timestamp));
  for (let i = 1; i < ts.length; i++) assert.ok(ts[i] > ts[i - 1], "timestamps strictly increase");
});

test("an invalid event fails alone; the rest are applied", async () => {
  const db = fakeDb({ progress: { id: "p1", user_id: "u1", total_time_spent_min: 10 } });
  const errs = await applyProgressEvents(db.client, user, [
    unit(1, { timeSpentMin: 2 }),
    { type: "quiz", quizId: "q" }, // no score/total
    unit(2, { timeSpentMin: 3 }),
  ]);
  assert.equal(errs[0], null);
  assert.ok(errs[1] instanceof ProgressEventValidationError);
  assert.equal(errs[2], null);
  assert.equal(db.tables.unit_progress.length, 2);
  assert.equal(db.tables.progress[0].total_time_spent_min, 15);
});

test("a failed child write fails that event, logs nothing for it, and adds none of its time", async () => {
  const db = fakeDb({
    progress: { id: "p1", user_id: "u1", total_time_spent_min: 0 },
    failOn: (t, op, r) => t === "unit_progress" && (r as Row).unit_id === "u2",
  });
  const errs = await applyProgressEvents(db.client, user, [
    unit(1, { timeSpentMin: 1 }),
    unit(2, { timeSpentMin: 100 }),
    unit(3, { timeSpentMin: 1 }),
  ]);
  assert.equal(errs[0], null);
  assert.ok(errs[1]);
  assert.equal(errs[2], null);
  assert.deepEqual(db.tables.activity_log.map((r) => r.label), ["Visited: Unit 1", "Visited: Unit 3"]);
  assert.equal(db.tables.progress[0].total_time_spent_min, 2);
});

test("a failure at a shared step fails every event that reached it", async () => {
  const db = fakeDb({ failOn: (t, op) => t === "progress" && op === "insert" });
  const errs = await applyProgressEvents(db.client, user, [unit(1), unit(2)]);
  assert.ok(errs.every((e: unknown) => e));
  assert.equal(db.tables.unit_progress.length, 0);

  const db2 = fakeDb({ progress: { id: "p1", user_id: "u1" }, failOn: (t) => t === "activity_log" });
  const errs2 = await applyProgressEvents(db2.client, user, [unit(1), { type: "bogus" } as any]);
  assert.ok(errs2[0]);
  assert.ok(errs2[1] instanceof ProgressEventValidationError);
  assert.equal(db2.calls.filter((c) => c.startsWith("update")).length, 0);
});

test("applyProgressEvent (single) throws the event's own error", async () => {
  const db = fakeDb({ progress: { id: "p1", user_id: "u1" } });
  await applyProgressEvent(db.client, user, unit(1));
  assert.equal(db.tables.unit_progress.length, 1);
  await assert.rejects(applyProgressEvent(db.client, user, { type: "unit" }), ProgressEventValidationError);
});

test("all-invalid batch makes no database call", async () => {
  const db = fakeDb();
  const errs = await applyProgressEvents(db.client, user, [{ type: "unit" }, { type: "nope" } as any]);
  assert.equal(errs.length, 2);
  assert.deepEqual(db.calls, []);
});
