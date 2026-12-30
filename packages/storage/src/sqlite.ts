import { newId, type Change, type Clock, type InitialData, type Row } from "@clepse/domain";

// Only these two operations differ between the WASM and native test drivers.
export interface Sql {
  exec(sql: string, values?: string[]): void;
  column(sql: string): unknown[];
}

const tables = { list: "lists", task: "tasks", checklistItem: "checklist_items" };

function transaction(db: Sql, body: () => void) {
  db.exec("BEGIN IMMEDIATE");
  try {
    body();
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function load(db: Sql): InitialData {
  const version = Number(db.column("PRAGMA user_version")[0]);
  if (version > 1) throw Error("newer");
  if (version === 0)
    transaction(db, () => {
      for (const table of Object.values(tables)) {
        db.exec(`CREATE TABLE ${table} (id TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)))`);
      }
      db.exec("CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      db.exec(`CREATE TABLE outbox (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT, op_id TEXT UNIQUE NOT NULL, mutation TEXT NOT NULL
    )`);
      db.exec("INSERT INTO metadata VALUES ('device', ?), ('clock', ?)", [
        newId(),
        JSON.stringify({ wallMs: 0, counter: 0 }),
      ]);
      db.exec("PRAGMA user_version=1");
    });
  return {
    deviceId: String(db.column("SELECT value FROM metadata WHERE key='device'")[0]),
    clock: JSON.parse(String(db.column("SELECT value FROM metadata WHERE key='clock'")[0])),
    rows: Object.values(tables).flatMap((table) =>
      db.column(`SELECT body FROM ${table}`).map((json) => JSON.parse(String(json)) as Row),
    ),
  };
}

export function commit(db: Sql, changes: Change[], clock: Clock) {
  transaction(db, () => {
    for (const { row, mutation } of changes) {
      db.exec(
        `INSERT INTO ${tables[row.type]} (id, body) VALUES (?, ?)
        ON CONFLICT(id) DO UPDATE SET body=excluded.body`,
        [row.id, JSON.stringify(row)],
      );
      db.exec("INSERT INTO outbox (op_id,mutation) VALUES (?, ?)", [mutation.opId, JSON.stringify(mutation)]);
    }
    db.exec("UPDATE metadata SET value=? WHERE key='clock'", [JSON.stringify(clock)]);
  });
}
