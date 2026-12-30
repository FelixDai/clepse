import { test, expect } from "vitest";
import { parseMarkdown, toMarkdown } from "./index";
import type { Task, Step } from "@clepse/domain";

test("GFM lists, Chinese dates, multiple headings, and code blocks", () => {
  const { groups, skipped } = parseMarkdown(
    [
      "\uFEFF* [ ] Inbox",
      "## Work",
      "- [x] **Report**",
      "  截止：2026-11-20 · ⭐",
      "  - [X] Submit",
      "```md",
      "- [ ] ignored",
      "```",
      "# Work",
      "1. [ ] Review",
    ].join("\r\n"),
  );
  expect(groups.map((g) => g.name)).toEqual([null, "Work", "Work"]);
  expect(groups[1].tasks[0]).toEqual({
    title: "Report",
    dueDate: "2026-11-20",
    importance: 1,
    isCompleted: true,
    steps: [{ title: "Submit", isCompleted: true }],
  });
  expect(skipped).toBe(1);
});

test("rejects empty, oversized and invalid files", () => {
  expect(() => parseMarkdown("# Shopping\n- Bread")).toThrow("noTasks");
  expect(() => parseMarkdown("a".repeat(1024 * 1024 + 1))).toThrow("tooLarge");
  expect(() => parseMarkdown("- [ ] Due\n  Due: 2026-02-31")).toThrow();
});

test("escaped text, stars, due dates and steps survive Markdown export", () => {
  const task = {
    id: "t",
    listId: "l",
    title: "[a](b) & *milk* <tag>",
    importance: 1,
    dueDate: "2026-12-01",
    isCompleted: true,
    notes: "secret",
  } as Task;
  const step = { taskId: "t", title: "Check!", isCompleted: false } as Step;
  const md = toMarkdown([{ id: "l", name: "A #1" }], [task], [step]);
  expect(md).not.toContain("secret");
  const group = parseMarkdown(md).groups[0];
  expect(group.name).toBe("A #1");
  expect(group.tasks[0]).toEqual({
    title: task.title,
    importance: 1,
    dueDate: task.dueDate,
    isCompleted: true,
    steps: [{ title: step.title, isCompleted: false }],
  });
});
