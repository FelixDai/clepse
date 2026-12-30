import type { List as MarkdownList } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTaskListItemFromMarkdown } from "mdast-util-gfm-task-list-item";
import { toString } from "mdast-util-to-string";
import { gfmTaskListItem } from "micromark-extension-gfm-task-list-item";
import { importSchema, type ImportGroup, type Step, type Task } from "@clepse/domain";

export const markdownLimit = 1024 * 1024;

export function parseMarkdown(source: string) {
  if (new TextEncoder().encode(source).length > markdownLimit) throw Error("tooLarge");
  const root = fromMarkdown(source.replace(/^\uFEFF/, ""), {
    extensions: [gfmTaskListItem()],
    mdastExtensions: [gfmTaskListItemFromMarkdown()],
  });
  const groups: ImportGroup[] = [];
  let group: ImportGroup = { name: null, tasks: [] };
  let skipped = 0;
  type Draft = ImportGroup["tasks"][number];
  function read(list: MarkdownList, parent?: Draft) {
    for (const item of list.children) {
      const first = item.children[0];
      let task = parent;
      if (first?.type === "paragraph" && typeof item.checked === "boolean") {
        const [title, ...lines] = toString(first).trim().split(/\r?\n/);
        if (!title?.trim()) {
          skipped++;
          continue;
        }
        const entry = { title: title.trim(), isCompleted: item.checked };
        if (parent) {
          parent.steps.push(entry);
          skipped += lines.length;
        } else {
          task = { ...entry, steps: [], dueDate: null, importance: 0 };
          for (const line of lines) {
            const meta = /^(?:(?:Due|截止)[:：]\s*(\d{4}-\d{2}-\d{2}))?(?:\s*·?\s*(⭐))?$/u.exec(line.trim());
            if (!meta) {
              skipped++;
              continue;
            }
            if (meta[1]) task.dueDate = meta[1];
            if (meta[2]) task.importance = 1;
          }
          if (!group.tasks.length) groups.push(group);
          group.tasks.push(task);
        }
      } else skipped++;
      for (const child of item.children) {
        if (child.type === "list") read(child, task);
        else if (child !== first) skipped++;
      }
    }
  }
  for (const node of root.children) {
    if (node.type === "heading") group = { name: toString(node).trim() || null, tasks: [] };
    else if (node.type === "list") read(node);
    else skipped++;
  }
  if (!groups.length) throw Error("noTasks");
  return { groups: importSchema.parse(groups), skipped };
}

function plain(text: string) {
  return text.replace(/[\r\n]+/g, " ").replace(/([\\`*_{}[\]()<>#+.!|~&-])/g, "\\$1");
}

export function toMarkdown(lists: { id: string; name: string }[], tasks: Task[], steps: Step[]) {
  const lines: string[] = [];
  const byList = new Map<string, Task[]>();
  const byTask = new Map<string, Step[]>();
  for (const task of tasks) {
    if (!byList.has(task.listId)) byList.set(task.listId, []);
    byList.get(task.listId)!.push(task);
  }
  for (const step of steps) {
    if (!byTask.has(step.taskId)) byTask.set(step.taskId, []);
    byTask.get(step.taskId)!.push(step);
  }
  const item = (row: Step | Task) => `- [${row.isCompleted ? "x" : " "}] ${plain(row.title)}`;
  for (const list of lists) {
    lines.push(`# ${plain(list.name)}`, "");
    for (const task of byList.get(list.id) ?? []) {
      lines.push(item(task));
      const meta = [task.dueDate && `Due: ${task.dueDate}`, task.importance && "⭐"].filter(Boolean);
      if (meta.length) lines.push(`  ${meta.join(" · ")}`);
      for (const step of byTask.get(task.id) ?? []) lines.push(`  ${item(step)}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
