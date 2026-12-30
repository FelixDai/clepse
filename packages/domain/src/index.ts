import { generateKeyBetween } from "fractional-indexing";
import { v7 } from "uuid";
import { z } from "zod";

export const newId = v7;
export const tasksId = "00000000-0000-7000-8000-000000000001";
export const nextKey = (last: string | null) => generateKeyBetween(last, null);

export type Clock = { wallMs: number; counter: number };
export function tick(last: Clock, now: number): Clock {
  if (now > last.wallMs) return { wallMs: now, counter: 0 };
  if (last.counter >= 9999) return { wallMs: last.wallMs + 1, counter: 0 };
  return { wallMs: last.wallMs, counter: last.counter + 1 };
}
export function serializeClock(clock: Clock, device: string) {
  return `${String(clock.wallMs).padStart(13, "0")}-${String(clock.counter).padStart(4, "0")}-${device}`;
}

export const titleSchema = z.string().trim().min(1).max(500);
const stepSchema = z.object({
  title: titleSchema,
  isCompleted: z.boolean(),
});
export const importSchema = z
  .array(
    z.object({
      name: titleSchema.nullable(),
      tasks: z
        .array(
          stepSchema.extend({
            steps: z.array(stepSchema),
            importance: z.union([z.literal(0), z.literal(1)]),
            dueDate: z.iso.date().nullable(),
          }),
        )
        .min(1),
    }),
  )
  .min(1);
export type ImportGroup = z.infer<typeof importSchema>[number];
export const taskPatch = z
  .strictObject({
    title: titleSchema,
    notes: z.string().max(50000),
    importance: z.union([z.literal(0), z.literal(1)]),
    dueDate: z.iso.date().nullable(),
    myDayDate: z.iso.date().nullable(),
    listId: z.uuid(),
    isCompleted: z.boolean(),
  })
  .partial();
export type TaskPatch = z.infer<typeof taskPatch>;

interface Entity {
  id: string;
  rev: number;
  sortKey: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  fieldClocks: Record<string, string>;
}
export interface List extends Entity {
  type: "list";
  kind: "tasks" | "user";
  name: string;
}
export interface Task extends Entity, Required<TaskPatch> {
  type: "task";
  completedAt: string | null;
}
export interface Step extends Entity {
  type: "checklistItem";
  title: string;
  taskId: string;
  isCompleted: boolean;
}
export type Row = List | Task | Step;
export interface Mutation {
  opId: string;
  entityType: Row["type"];
  entityId: string;
  op: "upsert" | "delete";
  baseRev: number;
  fields: Record<string, unknown>;
  fieldClocks: Record<string, string>;
}

export type Change = { row: Row; mutation: Mutation };
export type InitialData = { deviceId: string; clock: Clock; rows: Row[] };
export interface Storage {
  load(): Promise<InitialData>;
  commit(changes: Change[], clock: Clock): Promise<void>;
}
