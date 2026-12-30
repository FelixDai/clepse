import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { load, commit, type Sql } from "./sqlite";
import type { Request } from "./index";

let database: Sql;

async function open() {
  const sqlite = await sqlite3InitModule();
  // SAH pool uses synchronous OPFS handles inside this worker. It doesn't
  // need SharedArrayBuffer or cross-origin isolation headers.
  const pool = await sqlite.installOpfsSAHPoolVfs({ name: "clepse" });
  const db = new pool.OpfsSAHPoolDb("/clepse.sqlite3");
  database = {
    exec: (sql, values) => {
      db.exec({ sql, bind: values ?? [] });
    },
    column: (sql) => db.selectValues(sql),
  };
  return load(database);
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const port = event.ports[0];
  try {
    const request = event.data;
    if (request.type === "load") {
      // Keep one writer until the tab closes. Multi-tab forwarding comes later.
      await navigator.locks.request("clepse-db", { ifAvailable: true }, async (lock) => {
        if (!lock) throw Error("busy");
        port.postMessage({ result: await open() });
        return new Promise<void>(() => {});
      });
    } else {
      commit(database, request.changes, request.clock);
      port.postMessage({ result: null });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    port.postMessage({ error: ["busy", "newer"].includes(message) ? message : "storage" });
  }
};
