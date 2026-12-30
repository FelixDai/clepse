import { useState } from "react";
import { Download, FileUp, ArrowRight } from "lucide-react";
import { markdownLimit, parseMarkdown, toMarkdown } from "@clepse/export";
import type { Core } from "@clepse/core";
import type { Text } from "./i18n";

export function Files({ t, core, finish }: { t: Text; core: Core; finish: (id: string) => void }) {
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof parseMarkdown>>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  function parse(text: string) {
    try {
      setPreview(parseMarkdown(text));
      setError("");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code === "tooLarge" || code === "noTasks" ? t[code] : t.invalid);
    }
  }
  function download() {
    const { lists, tasks, steps } = core.snapshot();
    const markdown = toMarkdown(
      lists.map((list) => ({ ...list, name: list.kind === "tasks" ? t.tasks : list.name })),
      tasks,
      steps,
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    link.download = "clepse.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function submit() {
    if (!preview || saving) return;
    setSaving(true);
    try {
      const ids = await core.importGroups(preview.groups);
      finish(ids[0]);
    } catch {
      setError(t.error);
      setSaving(false);
    }
  }
  return (
    <>
      {preview ? (
        <>
          <h3>
            {t.preview} · {preview.groups.reduce((n, group) => n + group.tasks.length, 0)}
          </h3>
          <div className="preview">
            {preview.groups.map((group, index) => (
              <section key={index}>
                <strong>{group.name || t.tasks}</strong>
                {group.tasks.map((task, i) => (
                  <div key={i}>
                    {task.isCompleted ? "☑" : "☐"} {task.title} {task.dueDate} {task.importance ? "★" : ""}
                    {task.steps.map((step, j) => (
                      <div className="indent" key={j}>
                        {step.isCompleted ? "☑" : "☐"} {step.title}
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            ))}
          </div>
          <p>
            {t.new} {preview.skipped > 0 && `${t.skipped}: ${preview.skipped}`}
          </p>
          <div className="actions">
            <button
              disabled={saving}
              onClick={() => {
                setPreview(undefined);
                setError("");
              }}
            >
              {t.back}
            </button>
            <button disabled={saving} className="primary" onClick={submit}>
              {t.confirmImport}
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>{t.import}</h3>
          <p>{t.importHint}</p>
          <textarea
            aria-label={t.paste}
            placeholder={`${t.paste}\n\n# ${t.lists}\n- [ ] …`}
            rows={6}
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setError("");
            }}
          />
          <div className="actions">
            <label className="choose">
              <FileUp />
              {t.choose}
              <input
                type="file"
                accept=".md,.markdown,.txt,text/markdown"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > markdownLimit) return setError(t.tooLarge);
                  try {
                    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
                    setSource(text);
                    parse(text);
                  } catch {
                    setError(t.invalid);
                  }
                }}
              />
            </label>
            <button disabled={!source.trim()} className="primary" onClick={() => parse(source)}>
              {t.preview}
              <ArrowRight />
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {!preview && (
        <>
          <hr />
          <button className="secondary" onClick={download}>
            <Download />
            {t.export}
          </button>
          <p>
            {t.exportHint} {t.lossy}
          </p>
        </>
      )}
    </>
  );
}
