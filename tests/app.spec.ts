import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "Add a task" })).toBeVisible();
});

test("local tasks persist, support offline edits, completion and undo", async ({ page, context }) => {
  const requests: string[] = [];
  context.on("request", (request) => requests.push(request.url()));
  await context.setOffline(true);
  const input = page.getByRole("textbox", { name: "Add a task" });
  await input.fill("Buy milk");
  await input.press("Enter");
  await page.getByText("Buy milk").click();
  await page.getByLabel("Notes").fill("Dairy");
  await page.getByLabel("Notes").blur();
  await page.getByLabel("Add a step").fill("Shop");
  await page.getByLabel("Add a step").press("Enter");
  await expect(page.getByText("Shop")).toBeVisible();
  await page.getByRole("complementary", { name: "Task details" }).getByTitle("Mark important").click();
  await page.getByRole("checkbox", { name: "Complete: Buy milk" }).click();
  await expect(page.getByRole("checkbox", { name: "Reopen: Buy milk" })).toBeChecked();
  expect(requests).toEqual([]);
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: /Important 0/ }).click();
  await page.getByText("Buy milk").click();
  await expect(page.getByLabel("Notes")).toHaveValue("Dairy");
  await page.getByRole("button", { name: "Delete", exact: true }).last().click();
  await expect(page.getByText("Buy milk")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Buy milk")).toBeVisible();
});

test("Markdown preview is cancellable, file import creates new items and export preserves checkboxes", async ({
  page,
}) => {
  const files = page.getByRole("button", { name: "Import & export" });
  await files.click();
  const md = "# Work\n- [ ] New\n  - [x] Step A\n- [x] Finished";
  await page.getByLabel("Paste a Markdown checklist").fill(md);
  await page.getByRole("button", { name: "Preview" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Work", { exact: true })).toHaveCount(0);
  await files.click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "tasks.md", mimeType: "text/markdown", buffer: Buffer.from(md) });
  await page.getByRole("button", { name: "Import tasks" }).click();
  await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Reopen: Finished" })).toBeChecked();
  await page.reload();
  await page.getByRole("button", { name: /Work 1/ }).click();
  await page.getByText("New", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Step A" })).toBeChecked();
  await files.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Markdown" }).click();
  expect(await readFile(await (await download).path(), "utf8")).toContain("- [x] Step A");
});

test("mobile drawer, custom lists, language and theme", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.getByTitle("Menu").click();
  await page.getByText("New list").click();
  await page.getByLabel("List name").fill("Home");
  await page.getByText("Create").click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await page.getByTitle("Menu").click();
  await page.getByText("Settings").click();
  await page.getByRole("dialog").getByRole("combobox").selectOption("zh-CN");
  await page.getByLabel("深色模式").check();
  await page.reload();
  await expect(page.getByRole("heading", { name: "守拙" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("a second tab cannot acquire the database while a writer is active", async ({ context, page }) => {
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.getByRole("alert")).toContainText("already open");
  await page.close();
  await second.getByRole("button", { name: "Retry" }).click();
  await expect(second.getByRole("textbox", { name: "Add a task" })).toBeVisible();
});
