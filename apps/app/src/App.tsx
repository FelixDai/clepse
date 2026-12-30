import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowDownUp,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheckBig,
  HardDrive,
  Languages,
  List,
  Menu,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Core } from "@clepse/core";
import { tasksId, type Task, type TaskPatch } from "@clepse/domain";
import { Files } from "./Files";
import { Composer, Details, Favorite, Toggle } from "./Tasks";
import { initialLanguage, messages, type Language } from "./i18n";

type Modal = "newList" | "rename" | "removeList" | "files" | "settings";
type Notice = { text: string; undo?: Awaited<ReturnType<Core["remove"]>> };
const filters = ["all", "active", "completed"] as const;
const sorts = ["added", "dueSort", "priority", "alphabetical"] as const;
function dateKey(now: Date) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function App({ core }: { core: Core }) {
  const { tasks, lists, steps } = useSyncExternalStore(core.subscribe, core.snapshot);
  const [lang, setLang] = useState(initialLanguage);
  const t = messages[lang];
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const [view, setView] = useState<string>(tasksId);
  const [selected, select] = useState<string>();
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [sort, setSort] = useState<(typeof sorts)[number]>("added");
  const [drawer, setDrawer] = useState(false);
  const [query, search] = useState("");
  const [modal, setModal] = useState<Modal>();
  const [notice, notify] = useState<Notice>();
  const [now, setNow] = useState(() => new Date());
  const dialog = useRef<HTMLDialogElement>(null);
  const today = dateKey(now);
  const active = tasks.find((task) => task.id === selected);
  const currentList = lists.find((l) => l.id === view);
  const custom = currentList?.kind === "user";
  const searchText = query.trim().toLocaleLowerCase();
  const nav = [
    { id: tasksId, label: t.tasks, Icon: CircleCheckBig },
    { id: "day", label: t.day, Icon: Sun },
    { id: "important", label: t.important, Icon: Star },
    { id: "planned", label: t.planned, Icon: CalendarDays },
  ];
  const heading = searchText ? t.results : (nav.find((n) => n.id === view)?.label ?? currentList?.name);
  const matches = (task: Task, id: string) =>
    id === "day"
      ? task.myDayDate === today
      : id === "planned"
        ? !!task.dueDate
        : id === "important"
          ? !!task.importance
          : task.listId === id;
  const items = tasks.filter((task) =>
    searchText ? `${task.title} ${task.notes}`.toLocaleLowerCase().includes(searchText) : matches(task, view),
  );
  const completed = items.filter((x) => x.isCompleted).length;
  const counts = { all: items.length, active: items.length - completed, completed };
  const stepStats = new Map<string, { total: number; done: number }>();
  for (const step of steps) {
    const stats = stepStats.get(step.taskId) ?? { total: 0, done: 0 };
    stats.total++;
    if (step.isCompleted) stats.done++;
    stepStats.set(step.taskId, stats);
  }
  const listCounts = new Map<string, number>();
  for (const task of tasks) {
    if (!task.isCompleted) listCounts.set(task.listId, (listCounts.get(task.listId) ?? 0) + 1);
  }
  const shown = items.filter((task) => filter === "all" || task.isCompleted === (filter === "completed"));
  shown.sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    if (sort === "priority") return b.importance - a.importance;
    if (sort === "dueSort") return (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z");
    if (sort === "alphabetical") return a.title.localeCompare(b.title, lang);
    return 0;
  });
  const empty = searchText
    ? [t.noResults, t.noResultsHint]
    : filter === "completed"
      ? [t.noDone]
      : completed
        ? [t.done, t.doneHint]
        : view === "day"
          ? [t.noDay, t.dayHint]
          : view === "important"
            ? [t.noStar, t.starHint]
            : view === "planned"
              ? [t.noPlan, t.planHint]
              : [t.empty, t.hint];

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    const timer = setTimeout(() => notify(undefined), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !modal) {
        if (drawer) setDrawer(false);
        else if (selected) {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          select(undefined);
        } else search("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, drawer, selected]);

  function navigate(id: string) {
    setView(id);
    search("");
    select(undefined);
    setFilter("all");
    setDrawer(false);
    setModal(undefined);
  }
  function fail() {
    notify({ text: t.error });
  }
  function remove(id: string) {
    core
      .remove(id)
      .then((undo) => {
        if (id === view) navigate(tasksId);
        if (undo.ids.includes(selected ?? "")) select(undefined);
        notify({ text: t.deleted, undo });
      })
      .catch(fail);
  }
  function edit(id: string, patch: TaskPatch) {
    core.editTask(id, patch).catch(fail);
  }
  function navButton({ id, label, Icon }: (typeof nav)[number]) {
    const count =
      Icon === List
        ? (listCounts.get(id) ?? 0)
        : tasks.filter((task) => !task.isCompleted && matches(task, id)).length;
    return (
      <button
        key={id}
        className={`nav-item ${id}`}
        aria-current={!searchText && view === id ? "page" : undefined}
        onClick={() => navigate(id)}
      >
        <Icon />
        <span>{label}</span>
        <small>{count}</small>
      </button>
    );
  }

  return (
    <div className={`app ${active ? "with-details" : ""}`}>
      {drawer && <button aria-label={t.close} className="backdrop" onClick={() => setDrawer(false)} />}
      <aside className={`sidebar ${drawer ? "open" : ""}`}>
        <div className="brand">
          <img src="/clepse.svg" alt="" />
          Clepse
          <button className="icon mobile" title={t.close} onClick={() => setDrawer(false)}>
            <X />
          </button>
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            setDrawer(false);
          }}
        >
          <Search />
          <input
            placeholder={t.search}
            aria-label={t.search}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setFilter("all");
              select(undefined);
            }}
          />
          {query && (
            <button className="icon" title={t.close} onClick={() => search("")}>
              <X />
            </button>
          )}
        </form>
        <nav>{nav.map(navButton)}</nav>
        <hr />
        <div className="list-label">{t.lists}</div>
        <div className="lists">
          {lists
            .filter((l) => l.kind === "user")
            .map((l) => navButton({ id: l.id, label: l.name, Icon: List }))}
          <button className="nav-item new" onClick={() => setModal("newList")}>
            <Plus />
            {t.newList}
          </button>
        </div>
        <footer>
          <button className="nav-item" onClick={() => setModal("files")}>
            <ArrowDownUp />
            {t.files}
          </button>
          <button className="nav-item" onClick={() => setModal("settings")}>
            <Settings />
            {t.settings}
          </button>
          <hr />
          <div className="local" title={t.privacy}>
            <HardDrive />
            {t.local}
            <span />
          </div>
        </footer>
      </aside>
      <main>
        <div className="mobile top">
          <button className="icon" title={t.menu} onClick={() => setDrawer(true)}>
            <Menu />
          </button>
          <img src="/clepse.svg" alt="" />
          Clepse
        </div>
        <div className="content">
          <header>
            <h1 title={heading}>{heading}</h1>
            <div>{now.toLocaleDateString(lang, { weekday: "long", month: "long", day: "numeric" })}</div>
            {custom && !searchText && (
              <div className="list-actions">
                <button className="icon" title={t.rename} onClick={() => setModal("rename")}>
                  <Pencil />
                </button>
                <button className="icon" title={t.removeList} onClick={() => setModal("removeList")}>
                  <Trash2 />
                </button>
              </div>
            )}
            {searchText && (
              <button className="icon list-actions" title={t.close} onClick={() => search("")}>
                <X />
              </button>
            )}
          </header>
          {!searchText && (
            <Composer
              key={view}
              view={view}
              t={t}
              today={today}
              submit={async (title, patch) => {
                try {
                  await core.createTask(currentList?.id ?? tasksId, title, patch);
                  if (filter === "completed") setFilter("all");
                  if ((view === "important" && !patch.importance) || (view === "planned" && !patch.dueDate))
                    navigate(tasksId);
                } catch (e) {
                  fail();
                  throw e;
                }
              }}
            />
          )}
          <div className="toolbar">
            {filters.map((f) => (
              <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {t[f]}
                <small>{counts[f]}</small>
              </button>
            ))}
            <label className="sort" title={t.sort}>
              <ArrowUpDown />
              <span>{sort === "added" ? t.sort : t[sort]}</span>
              <ChevronDown />
              <select
                aria-label={t.sort}
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
              >
                {sorts.map((s) => (
                  <option value={s} key={s}>
                    {t[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!shown.length && (
            <div className="empty">
              <img src="/notepad.svg" alt="" />
              <h2>{empty[0]}</h2>
              <p>{empty[1]}</p>
            </div>
          )}
          {shown.map((task) => {
            const sub = stepStats.get(task.id);
            return (
              <div className={`row ${selected === task.id ? "selected" : ""}`} key={task.id}>
                <Toggle
                  label={`${task.isCompleted ? t.reopen : t.complete}: ${task.title}`}
                  checked={task.isCompleted}
                  click={() => edit(task.id, { isCompleted: !task.isCompleted })}
                />
                <button
                  className="task-name"
                  onClick={() => select(task.id === selected ? undefined : task.id)}
                >
                  <span className={task.isCompleted ? "strike" : ""}>{task.title}</span>
                  <span className="meta">
                    {task.myDayDate === today && (
                      <span>
                        <Sun />
                        {t.day}
                      </span>
                    )}
                    {task.dueDate && (
                      <span className={task.dueDate < today && !task.isCompleted ? "late" : ""}>
                        <CalendarDays />
                        {task.dueDate === today ? t.today : task.dueDate}
                      </span>
                    )}
                    {sub && (
                      <span>
                        <Check />
                        {sub.done}/{sub.total}
                      </span>
                    )}
                    {task.notes && <span>{task.notes}</span>}
                  </span>
                </button>
                <Favorite
                  t={t}
                  value={task.importance}
                  click={() => edit(task.id, { importance: task.importance ? 0 : 1 })}
                />
              </div>
            );
          })}
        </div>
      </main>
      {active && (
        <>
          <button aria-label={t.close} className="backdrop detail-back" onClick={() => select(undefined)} />
          <Details
            key={active.id}
            task={active}
            core={core}
            today={today}
            t={t}
            close={() => select(undefined)}
            remove={remove}
            fail={fail}
            edit={(patch) => edit(active.id, patch)}
          />
        </>
      )}
      <dialog ref={dialog} aria-label={modal && t[modal]} onCancel={() => setModal(undefined)}>
        {modal && (
          <div key={modal}>
            <div className="bar">
              <h2>{t[modal]}</h2>
              <button className="icon" title={t.close} onClick={() => setModal(undefined)}>
                <X />
              </button>
            </div>
            {modal === "files" && (
              <Files
                core={core}
                t={t}
                finish={(id) => {
                  navigate(id);
                  notify({ text: t.imported });
                }}
              />
            )}
            {modal === "settings" && (
              <>
                <label className="option">
                  <Languages />
                  {t.language}
                  <select
                    value={lang}
                    onChange={(e) => {
                      const value = e.target.value as Language;
                      localStorage.setItem("language", value);
                      document.documentElement.lang = value;
                      setLang(value);
                    }}
                  >
                    <option value="en">English</option>
                    <option value="zh-CN">简体中文</option>
                  </select>
                  <ChevronDown />
                </label>
                <label className="option">
                  <Moon />
                  {t.dark}
                  <input
                    type="checkbox"
                    checked={dark}
                    onChange={() => {
                      const value = dark ? "light" : "dark";
                      localStorage.setItem("theme", value);
                      document.documentElement.dataset.theme = value;
                      setDark(!dark);
                    }}
                  />
                </label>
                <p>{t.privacy}</p>
              </>
            )}
            {modal === "removeList" && (
              <>
                <p>{t.confirm}</p>
                <div className="actions">
                  <button onClick={() => setModal(undefined)}>{t.cancel}</button>
                  <button
                    className="danger"
                    onClick={() => {
                      setModal(undefined);
                      remove(view);
                    }}
                  >
                    {t.delete}
                  </button>
                </div>
              </>
            )}
            {(modal === "newList" || modal === "rename") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = String(new FormData(e.currentTarget).get("name")).trim();
                  if (!name) return;
                  if (modal === "newList") core.createList(name).then(navigate).catch(fail);
                  else
                    core
                      .renameList(view, name)
                      .then(() => setModal(undefined))
                      .catch(fail);
                }}
              >
                <input
                  name="name"
                  className="name"
                  required
                  maxLength={500}
                  aria-label={t.name}
                  placeholder={t.name}
                  defaultValue={modal === "rename" ? currentList?.name : ""}
                />
                <div className="actions">
                  <button type="button" onClick={() => setModal(undefined)}>
                    {t.cancel}
                  </button>
                  <button className="primary">{modal === "newList" ? t.create : t.save}</button>
                </div>
              </form>
            )}
          </div>
        )}
      </dialog>
      {notice && (
        <div className="toast" role="status">
          {notice.text}
          {notice.undo && (
            <button
              onClick={() => {
                if (notice.undo) core.undo(notice.undo).catch(fail);
                notify(undefined);
              }}
            >
              {t.undo}
            </button>
          )}
          <button className="icon" title={t.close} onClick={() => notify(undefined)}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
