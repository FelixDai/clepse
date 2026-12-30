import type { Change, Clock, InitialData, Storage } from "@clepse/domain";

export type Request = { type: "load" } | { type: "commit"; changes: Change[]; clock: Clock };

export function browserStorage(): Storage {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  let broken = false;
  worker.onerror = () => {
    broken = true;
  };
  function call<T>(request: Request): Promise<T> {
    if (broken) return Promise.reject(Error("storage"));
    return new Promise((resolve, reject) => {
      const { port1, port2 } = new MessageChannel();
      function fail() {
        port1.close();
        reject(Error("storage"));
      }
      worker.addEventListener("error", fail, { once: true });
      port1.onmessage = ({ data }) => {
        worker.removeEventListener("error", fail);
        port1.close();
        if (data.error) reject(Error(data.error));
        else resolve(data.result);
      };
      worker.postMessage(request, [port2]);
    });
  }
  return {
    load: () => call<InitialData>({ type: "load" }),
    commit: (changes, clock) => call<void>({ type: "commit", changes, clock }),
  };
}
