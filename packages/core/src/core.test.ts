import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { tasksId, tick, type Storage } from "@clepse/domain";
import { load, commit, type Sql } from "../../storage/src/sqlite";
import { Core } from "./index";

function setup() {
  const db = new DatabaseSync(":memory:");
  const sql: Sql = {
    exec(query, values = []) {
      db.prepare(query).run(...values);
    },
    column(query) {
      return db
        .prepare(query)
        .all()
        .map((row) => Object.values(row)[0]);
    },
  };
  const storage: Storage = {
    load: async () => load(sql),
    commit: async (changes, clock) => commit(sql, changes, clock),
  };
  return { db, sql, storage };
}

test("HLC survives clock rollback and counter overflow", () => {
  expect(tick({ wallMs: 42, counter: 10 }, 30)).toEqual({ wallMs: 42, counter: 11 });
  expect(tick({ wallMs: 42, counter: 9999 }, 30)).toEqual({ wallMs: 43, counter: 0 });
});

test("serialized commands survive a fresh core and record only changed fields", async () => {
  const { sql, storage } = setup();
  const core = await Core.open(storage);
  const id = await core.createTask(tasksId, "Test");
  await Promise.all([core.editTask(id, { title: "New" }), core.editTask(id, { notes: "Details" })]);
  const fresh = await Core.open(storage);
  expect(fresh.snapshot().tasks[0]).toMatchObject({ title: "New", notes: "Details" });
  expect(fresh.snapshot().lists).toHaveLength(1);
  const ops = sql.column("SELECT mutation FROM outbox ORDER BY sequence").map((x) => JSON.parse(String(x)));
  expect(new Set(ops.map((op) => op.opId)).size).toBe(4);
  expect(ops[3].fields).toEqual({ notes: "Details" });
  expect(ops[3].fieldClocks.notes > ops[2].fieldClocks.title).toBe(true);
  await expect(core.remove(tasksId)).rejects.toThrow();
  await expect(core.editTask(id, { title: " " })).rejects.toThrow();
});

test("a failed outbox insert rolls back the whole import and clock, then accepts another command", async () => {
  const { db, storage } = setup();
  const core = await Core.open(storage);
  const prev = await storage.load();
  db.exec(`CREATE TRIGGER fail BEFORE INSERT ON outbox WHEN json_extract(NEW.mutation, '$.entityType')='task'
    BEGIN SELECT RAISE(ABORT,'test failure'); END`);
  await expect(
    core.importGroups([
      {
        name: "List",
        tasks: [{ title: "Example", isCompleted: false, steps: [], importance: 0, dueDate: null }],
      },
    ]),
  ).rejects.toThrow();
  expect(await storage.load()).toEqual(prev);
  expect(core.snapshot().lists).toHaveLength(1);
  db.exec("DROP TRIGGER fail");
  await core.createTask(tasksId, "Works");
  expect(core.snapshot().tasks).toHaveLength(1);
});

test("list deletion and undo include steps but preserve previous deletions", async () => {
  const { storage } = setup();
  const core = await Core.open(storage);
  const list = await core.createList("Home");
  const task = await core.createTask(list, "Shopping");
  await core.addStep(task, "Milk");
  await core.remove(await core.addStep(task, "Bread"));
  const receipt = await core.remove(list);
  expect(core.snapshot().tasks).toHaveLength(0);
  expect(core.snapshot().steps).toHaveLength(0);
  await core.undo(receipt);
  expect(core.snapshot().steps.map((step) => step.title)).toEqual(["Milk"]);
});

test("a database from a newer build is left untouched", () => {
  const { sql } = setup();
  sql.exec("PRAGMA user_version=2");
  expect(() => load(sql)).toThrow("newer");
  expect(sql.column("PRAGMA user_version")).toEqual([2]);
});

test("re-importing a list creates fresh IDs and leaves the existing tasks alone", async () => {
  const { storage } = setup();
  const core = await Core.open(storage);
  const group = {
    name: "Work",
    tasks: [{ title: "Read", isCompleted: true, importance: 0 as const, dueDate: null, steps: [] }],
  };
  const [first] = await core.importGroups([group]);
  const task = core.snapshot().tasks[0];
  await core.editTask(task.id, { title: "Original" });
  const [second] = await core.importGroups([group]);
  expect(first).not.toBe(second);
  expect(core.snapshot().tasks.map((row) => row.title)).toEqual(["Original", "Read"]);
  expect(core.snapshot().tasks[1].id).not.toBe(task.id);
});
