import {
  importSchema,
  newId,
  nextKey,
  serializeClock,
  taskPatch,
  tasksId,
  tick,
  titleSchema,
  type Change,
  type Clock,
  type ImportGroup,
  type InitialData,
  type List,
  type Row,
  type Step,
  type Storage,
  type Task,
  type TaskPatch,
} from "@clepse/domain";

type View = { lists: List[]; tasks: Task[]; steps: Step[] };
type Fields = Record<string, unknown>;

function viewOf(rows: Iterable<Row>): View {
  const view: View = { lists: [], tasks: [], steps: [] };
  for (const row of rows) {
    if (row.deletedAt) continue;
    if (row.type === "list") view.lists.push(row);
    else if (row.type === "task") view.tasks.push(row);
    else view.steps.push(row);
  }
  for (const items of [view.lists, view.tasks, view.steps]) {
    items.sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : a.id.localeCompare(b.id)));
  }
  return view;
}

// A command builds its entire write set before the first durable write.
class Batch {
  readonly changes: Change[] = [];
  private tail: Record<Row["type"], string | null>;
  constructor(
    public clock: Clock,
    private device: string,
    view: View,
  ) {
    this.tail = {
      list: view.lists.at(-1)?.sortKey ?? null,
      task: view.tasks.at(-1)?.sortKey ?? null,
      checklistItem: view.steps.at(-1)?.sortKey ?? null,
    };
  }

  private write(row: Row, fields: Fields) {
    const now = Date.now();
    this.clock = tick(this.clock, now);
    const stamp = serializeClock(this.clock, this.device);
    const fieldClocks = Object.fromEntries(Object.keys(fields).map((key) => [key, stamp]));
    this.changes.push({
      row: {
        ...row,
        ...fields,
        updatedAt: new Date(now).toISOString(),
        fieldClocks: { ...row.fieldClocks, ...fieldClocks },
      },
      mutation: {
        opId: newId(),
        entityType: row.type,
        entityId: row.id,
        op: fields.deletedAt ? "delete" : "upsert",
        baseRev: row.rev,
        fields,
        fieldClocks,
      },
    });
    return row.id;
  }

  update(row: Row, patch: Fields) {
    this.write(row, patch);
  }

  private base(type: Row["type"]) {
    this.tail[type] = nextKey(this.tail[type]);
    const createdAt = new Date().toISOString();
    return {
      id: newId(),
      sortKey: this.tail[type],
      rev: 0,
      createdAt,
      updatedAt: createdAt,
      fieldClocks: {},
      deletedAt: null,
    };
  }

  list(name: string, builtin = false) {
    const base = this.base("list");
    const kind = builtin ? "tasks" : "user";
    return this.write(
      { ...base, type: "list", id: builtin ? tasksId : base.id, kind, name },
      { name, kind, sortKey: base.sortKey },
    );
  }

  task(listId: string, title: string, patch: TaskPatch = {}) {
    const base = this.base("task");
    const fields = {
      notes: "",
      importance: 0 as const,
      myDayDate: null,
      dueDate: null,
      isCompleted: false,
      ...patch,
      completedAt: patch.isCompleted ? base.createdAt : null,
      sortKey: base.sortKey,
      listId,
      title,
    };
    return this.write({ ...base, type: "task", ...fields }, fields);
  }

  step(taskId: string, title: string, isCompleted = false) {
    const base = this.base("checklistItem");
    const fields = { taskId, title, isCompleted, sortKey: base.sortKey };
    return this.write({ ...base, type: "checklistItem", ...fields }, fields);
  }
}

export class Core {
  private rows = new Map<string, Row>();
  private view: View;
  private listeners = new Set<() => void>();
  private pending = Promise.resolve();
  private clock: Clock;
  private device: string;

  private constructor(
    private storage: Storage,
    initial: InitialData,
  ) {
    this.clock = initial.clock;
    this.device = initial.deviceId;
    for (const row of initial.rows) this.rows.set(row.id, row);
    this.view = viewOf(this.rows.values());
  }

  static async open(storage: Storage) {
    const core = new Core(storage, await storage.load());
    if (!core.rows.has(tasksId)) await core.run((b) => b.list("Tasks", true));
    return core;
  }

  snapshot = () => this.view;
  subscribe = (listen: () => void) => {
    this.listeners.add(listen);
    return () => {
      this.listeners.delete(listen);
    };
  };

  // Queue commands across worker round trips. A failed transaction must
  // neither publish an optimistic snapshot nor block the following command.
  private run<T>(build: (batch: Batch) => T): Promise<T> {
    const result = this.pending.then(async () => {
      const batch = new Batch(this.clock, this.device, this.view);
      const value = build(batch);
      await this.storage.commit(batch.changes, batch.clock);
      this.clock = batch.clock;
      for (const { row } of batch.changes) this.rows.set(row.id, row);
      this.view = viewOf(this.rows.values());
      for (const listener of this.listeners) listener();
      return value;
    });
    this.pending = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  private find(id: string, type: Row["type"]) {
    const row = this.rows.get(id);
    if (!row || row.type !== type || row.deletedAt) throw Error("missing");
    return row;
  }

  createList(name: string) {
    return this.run((b) => b.list(titleSchema.parse(name)));
  }
  renameList(id: string, name: string) {
    return this.run((b) => {
      if (id === tasksId) throw Error("builtin");
      b.update(this.find(id, "list"), { name: titleSchema.parse(name) });
    });
  }
  createTask(listId: string, title: string, patch: TaskPatch = {}) {
    return this.run((b) => {
      this.find(listId, "list");
      return b.task(listId, titleSchema.parse(title), taskPatch.parse(patch));
    });
  }
  editTask(id: string, input: TaskPatch) {
    return this.run((b) => {
      const patch = taskPatch.parse(input);
      if (patch.listId) this.find(patch.listId, "list");
      const fields: Fields = { ...patch };
      if (patch.isCompleted !== undefined)
        fields.completedAt = patch.isCompleted ? new Date().toISOString() : null;
      b.update(this.find(id, "task"), fields);
    });
  }
  addStep(taskId: string, title: string) {
    return this.run((b) => {
      this.find(taskId, "task");
      return b.step(taskId, titleSchema.parse(title));
    });
  }
  checkStep(id: string, isCompleted: boolean) {
    return this.run((b) => b.update(this.find(id, "checklistItem"), { isCompleted }));
  }
  remove(id: string) {
    return this.run((b) => {
      const root = this.rows.get(id);
      if (!root || root.deletedAt || id === tasksId) throw Error("missing");
      const ids = new Set([id]);
      for (const task of this.view.tasks) if (task.listId === id) ids.add(task.id);
      for (const step of this.view.steps) if (ids.has(step.taskId)) ids.add(step.id);
      const deletedAt = new Date().toISOString();
      for (const key of ids) b.update(this.rows.get(key)!, { deletedAt });
      return { ids: Array.from(ids), deletedAt };
    });
  }
  undo(change: { ids: string[]; deletedAt: string }) {
    return this.run((b) => {
      for (const id of change.ids) {
        const row = this.rows.get(id);
        if (row?.deletedAt === change.deletedAt) b.update(row, { deletedAt: null });
      }
    });
  }
  importGroups(groups: ImportGroup[], destination = tasksId) {
    return this.run((b) => {
      this.find(destination, "list");
      return importSchema.parse(groups).map((group) => {
        const listId = group.name ? b.list(group.name) : destination;
        for (const { title, steps, ...fields } of group.tasks) {
          const task = b.task(listId, title, fields);
          for (const step of steps) b.step(task, step.title, step.isCompleted);
        }
        return listId;
      });
    });
  }
}
