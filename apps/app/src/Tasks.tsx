import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ListChecks,
  Plus,
  Star,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Core } from "@clepse/core";
import type { Task, TaskPatch } from "@clepse/domain";
import type { Text } from "./i18n";

export type Editor = (patch: TaskPatch) => void;

// Avoid a permanent outbox entry per keystroke. Commit edits when typing
// pauses, or immediately when focus leaves the field.
function useDraft(initial: string, save: (value: string) => void) {
  const [value, setValue] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function flush(next: string) {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (next !== initial) save(next);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    value,
    change(next: string) {
      setValue(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flush(next), 450);
    },
    blur() {
      if (timer.current !== undefined) flush(value);
    },
    reset(next: string) {
      setValue(next);
    },
  };
}
export function Toggle({ checked, label, click }: { checked: boolean; label: string; click: () => void }) {
  return (
    <button className="toggle" role="checkbox" aria-label={label} aria-checked={checked} onClick={click}>
      <span>{checked && <Check />}</span>
    </button>
  );
}
export function Favorite({ value, click, t }: { value: number; click: () => void; t: Text }) {
  return (
    <button type="button" className="icon favorite" aria-pressed={!!value} title={t.star} onClick={click}>
      <Star fill={value ? "currentColor" : "none"} />
    </button>
  );
}
function DatePicker({ t, date, change }: { t: Text; date: string; change: (value: string) => void }) {
  return (
    <label className={`date-picker ${date ? "hasDate" : ""}`} title={t.due}>
      <CalendarDays />
      {date}
      <input
        type="date"
        aria-label={t.due}
        value={date}
        onChange={(e) => change(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
      />
    </label>
  );
}
export function Composer({
  t,
  today,
  view,
  submit,
}: {
  t: Text;
  today: string;
  view: string;
  submit: (title: string, patch: TaskPatch) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(view === "planned" ? today : "");
  const [star, setStar] = useState(view === "important");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="composer"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || busy) return;
        setBusy(true);
        try {
          await submit(title, {
            dueDate: date || null,
            importance: star ? 1 : 0,
            myDayDate: view === "day" ? today : null,
          });
          setTitle("");
          setStar(view === "important");
          setDate(view === "planned" ? today : "");
        } catch {
          /* The app displays the write error. */
        } finally {
          setBusy(false);
        }
      }}
    >
      <Plus className="plus" />
      <input
        aria-label={t.add}
        placeholder={t.add}
        maxLength={500}
        value={title}
        readOnly={busy}
        onChange={(e) => setTitle(e.target.value)}
      />
      <DatePicker t={t} date={date} change={setDate} />
      <Favorite t={t} value={Number(star)} click={() => setStar(!star)} />
      <button type="submit" title={t.add} className="primary icon" disabled={busy || !title.trim()}>
        <ArrowUp />
      </button>
    </form>
  );
}

export function Details({
  task,
  core,
  t,
  today,
  close,
  edit,
  remove,
  fail,
}: {
  task: Task;
  core: Core;
  t: Text;
  today: string;
  close: () => void;
  edit: Editor;
  remove: (id: string) => void;
  fail: () => void;
}) {
  const [step, setStep] = useState("");
  const title = useDraft(task.title, (value) => {
    if (value.trim()) edit({ title: value.trim() });
  });
  const notes = useDraft(task.notes, (value) => edit({ notes: value }));
  const { lists, steps } = core.snapshot();
  return (
    <aside className="details" aria-label={t.details}>
      <div className="bar">
        <strong>{t.details}</strong>
        <button className="icon" title={t.close} onClick={close}>
          <X />
        </button>
      </div>
      <div className="detail-title">
        <Toggle
          checked={task.isCompleted}
          label={task.isCompleted ? t.reopen : t.complete}
          click={() => edit({ isCompleted: !task.isCompleted })}
        />
        <input
          aria-label={t.title}
          maxLength={500}
          value={title.value}
          onChange={(e) => title.change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
          }}
          onBlur={() => {
            title.blur();
            title.reset(title.value.trim() || task.title);
          }}
        />
        <Favorite t={t} value={task.importance} click={() => edit({ importance: task.importance ? 0 : 1 })} />
      </div>
      <div className="steps">
        {steps
          .filter((s) => s.taskId === task.id)
          .map((s) => (
            <div className="step" key={s.id}>
              <Toggle
                label={s.title}
                checked={s.isCompleted}
                click={() => core.checkStep(s.id, !s.isCompleted).catch(fail)}
              />
              <span className={s.isCompleted ? "strike" : ""}>{s.title}</span>
              <button className="icon" title={t.delete} onClick={() => remove(s.id)}>
                <X />
              </button>
            </div>
          ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step.trim())
              core
                .addStep(task.id, step)
                .then(() => setStep(""))
                .catch(fail);
          }}
        >
          <button className="icon" title={t.step}>
            <Plus />
          </button>
          <input
            aria-label={t.step}
            maxLength={500}
            placeholder={t.step}
            value={step}
            onChange={(e) => setStep(e.target.value)}
          />
        </form>
      </div>
      <button
        className="option"
        aria-pressed={task.myDayDate === today}
        onClick={() => edit({ myDayDate: task.myDayDate === today ? null : today })}
      >
        <Sun />
        {t.day}
        {task.myDayDate === today && <Check />}
      </button>
      <label className="option">
        <CalendarDays />
        {t.due}
        <input
          aria-label={t.due}
          type="date"
          value={task.dueDate ?? ""}
          onChange={(e) => edit({ dueDate: e.target.value || null })}
        />
      </label>
      <label className="option">
        <ListChecks />
        {t.move}
        <select aria-label={t.move} value={task.listId} onChange={(e) => edit({ listId: e.target.value })}>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.kind === "tasks" ? t.tasks : l.name}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <textarea
        aria-label={t.notes}
        placeholder={t.notes}
        rows={7}
        maxLength={50000}
        value={notes.value}
        onChange={(e) => notes.change(e.target.value)}
        onBlur={notes.blur}
      />
      <button className="danger" onClick={() => remove(task.id)}>
        <Trash2 />
        {t.delete}
      </button>
    </aside>
  );
}
