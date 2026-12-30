"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  MoreHorizontal,
  Check,
  Menu,
  X,
  LogOut,
  Sun,
  SlidersHorizontal,
  ArrowRight,
  Download,
  LayoutGrid,
  List,
  Copy,
  Star,
  LockKeyhole,
  Users,
  Clock,
  GripVertical,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Icon from "./icon";
import Editor, { type Draft } from "./editor";
import Profile from "./profile";
import CategoryManager from "./categories";
import { isCategoryRelated } from "@/lib/category-modules";
import DashboardOverview, { MiniCalendar } from "./dashboard-overview";
import { modules } from "@/lib/modules";
import { Bootstrap, Item, defaultPreferences } from "@/lib/types";
import { dateKey, formatDate, isDone } from "@/lib/dates";
import { moneyByCurrency } from "@/lib/policy";

async function api(path: string, body?: unknown) {
  const r = await fetch(
    `/api/${path}`,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "No se pudo guardar");
  return j;
}
const titles: Record<string, string> = {
  home: "Mi base",
  today: "Mi día",
  calendar: "Calendario",
  stats: "Estadísticas",
  notifications: "Notificaciones",
  profile: "Mi perfil",
  settings: "Configuración",
  trash: "Papelera",
};
const defaults = ["tasks", "agenda", "habits", "projects", "rewards", "notes"];
export default function Workspace({ view }: { view: string }) {
  const router = useRouter();
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mobile, setMobile] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [command, setCommand] = useState(false);
  const [custom, setCustom] = useState(false);
  const [trash, setTrash] = useState<Item[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const reload = useCallback(async () => {
    try {
      setBoot(await api("bootstrap"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    queueMicrotask(() => void reload());
  }, [reload]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setCommand((v) => !v);
      }
      if (e.key === "Escape") setCommand(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (command) searchRef.current?.focus();
  }, [command]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (view === "trash")
      api("records?trash=1")
        .then(setTrash)
        .catch((e) => setError(e.message));
  }, [view]);
  useEffect(() => {
    if (!boot) return;
    const theme = boot.user.settings.theme || "light";
    localStorage.setItem("myu-theme", theme);
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    document.documentElement.style.setProperty(
      "--accent",
      boot.user.settings.accent || "#62B99A",
    );
    return () => media.removeEventListener("change", apply);
  }, [boot]);
  async function run(work: () => Promise<unknown>, message = "Guardado ♡") {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      await reload();
      setToast(message);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function action(item: Item, name: string) {
    if (
      name === "trash" &&
      !confirm(
        `¿Mover «${item.title}» a la papelera? Puedes restaurarlo después.`,
      )
    )
      return;
    await run(() => api(`records/${item.id}/${name}`, {}));
    if (view === "trash") setTrash(await api("records?trash=1"));
  }
  async function save(body: unknown) {
    const row = await api("records", body);
    setDraft(row);
    await reload();
    setToast("Tu cambio está guardado ♡");
  }
  async function update(item: Item, changes: Partial<Item>) {
    await run(() => api("records", { ...item, ...changes }));
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setToast("Copiado al portapapeles");
    } catch {
      setToast(
        "Tu navegador no permite copiar. Selecciona el texto del registro.",
      );
    }
  }
  function newItem(module = "tasks") {
    setDraft({ module });
    setCommand(false);
  }
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const pref = { ...defaultPreferences, ...boot?.user.settings };
  const widgets = pref.widgets || defaults;
  async function setWidgets(next: string[]) {
    await run(() => api("preferences", { widgets: next }));
  }
  const items = boot?.records || [];
  const zone = boot?.user.timezone || "America/Santiago";
  const today = dateKey(new Date(), zone);
  const due = (r: Item) => r.date && dateKey(r.date, zone) === today;
  const tasks = items.filter((r) => r.module === "tasks");
  const pending = items.filter((r) => !isDone(r.status));
  const todayTasks = tasks.filter(due);
  const schedule = items
    .filter((r) => modules[r.module]?.calendar && due(r) && !isDone(r.status))
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const reminders = pending
    .filter(
      (r) =>
        (r.date &&
          new Date(r.date).getTime() - now <=
            Math.max(Number(r.data.reminder || 1440), 0) * 60000) ||
        ["thanks", "rewards", "deliveries"].includes(r.module),
    )
    .map((r) => ({ ...r, notificationId: `${r.id}:${r.date || r.updatedAt}` }));
  const localTime = formatDate(new Date(now), zone, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const quiet =
    pref.quietStart === pref.quietEnd
      ? false
      : pref.quietStart < pref.quietEnd
        ? localTime >= pref.quietStart && localTime < pref.quietEnd
        : localTime >= pref.quietStart || localTime < pref.quietEnd;
  const unread =
    pref.notifications && !quiet
      ? reminders.filter(
          (r) => !pref.readNotifications?.includes(r.notificationId),
        )
      : [];
  const results = search.trim()
    ? items
        .filter((r) =>
          `${r.title} ${r.description}`
            .toLowerCase()
            .includes(search.toLowerCase()),
        )
        .slice(0, 30)
    : [];
  const nav = (path: string, label: string, icon: string) => (
    <Link
      key={path}
      className={`nav-item ${view === path ? "active" : ""}`}
      href={path === "home" ? "/" : `/${path}`}
      onClick={() => setMobile(false)}
    >
      <Icon name={icon} />
      <span>{label}</span>
      {path === "notifications" && unread.length > 0 && (
        <b className="nav-count">{unread.length}</b>
      )}
      {path === "home" && <span className="nav-dot" />}
    </Link>
  );
  const tile = (r: Item) => (
    <RecordCard
      key={r.id}
      item={r}
      zone={zone}
      onEdit={() => setDraft(r)}
      onAction={(a) => void action(r, a)}
      onUpdate={(c) => void update(r, c)}
      onCopy={copy}
    />
  );
  const widgetLabels: Record<string, string> = {
    tasks: "Tareas de hoy",
    agenda: "Agenda del día",
    habits: "Mis hábitos",
    projects: "Cosplays en proceso",
    rewards: "Recompensas pendientes",
    notes: "Notas al vuelo",
  };
  function widget(key: string) {
    const rows =
      key === "tasks"
        ? todayTasks
        : key === "agenda"
          ? schedule
          : key === "habits"
            ? items.filter(
                (r) => r.module === "habits" && r.status === "Activo",
              )
            : key === "projects"
              ? pending.filter((r) => r.module === "projects")
              : key === "rewards"
                ? pending.filter((r) =>
                    ["rewards", "deliveries", "thanks"].includes(r.module),
                  )
                : items.filter((r) => r.module === "notes");
    const href =
      key === "agenda"
        ? "calendar"
        : key === "projects"
          ? "projects"
          : key === "rewards"
            ? "rewards"
            : key === "notes"
              ? "notes"
              : key;
    return (
      <section
        key={key}
        className={`panel widget widget-${key}`}
        draggable={custom}
        onDragStart={(e) => e.dataTransfer.setData("widget", key)}
        onDragOver={(e) => custom && e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const from = e.dataTransfer.getData("widget");
          if (from && from !== key) {
            const next = [...widgets];
            next.splice(next.indexOf(from), 1);
            next.splice(next.indexOf(key), 0, from);
            void setWidgets(next);
          }
        }}
      >
        <div className="section-title">
          <h2>
            {custom && <GripVertical size={16} />}
            <span className={`mini-icon ${key}`}>
              <Icon
                name={
                  key === "agenda"
                    ? "calendar"
                    : key === "habits"
                      ? "leaf"
                      : key === "projects"
                        ? "scissors"
                        : key === "rewards"
                          ? "gift"
                          : key === "notes"
                            ? "book"
                            : "check"
                }
                size={17}
              />
            </span>
            {widgetLabels[key]}
          </h2>
          {custom ? (
            <div className="inline-actions">
              <button
                className="icon-btn"
                aria-label="Subir widget"
                onClick={() => {
                  const next = [...widgets],
                    i = next.indexOf(key);
                  if (i > 0) {
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    void setWidgets(next);
                  }
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="icon-btn"
                aria-label="Ocultar widget"
                onClick={() =>
                  void setWidgets(widgets.filter((w) => w !== key))
                }
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <Link href={`/${href}`} className="subtle-link">
              Ver todo <ArrowUpRight size={14} />
            </Link>
          )}
        </div>
        {rows.length === 0 ? (
          <Empty
            text={
              key === "tasks"
                ? "Sin quests pendientes para hoy."
                : key === "agenda"
                  ? "La agenda está libre."
                  : "Todavía no hay registros."
            }
            action={() => newItem(key === "agenda" ? "events" : href)}
            label="Agregar"
          />
        ) : (
          <div className={key === "agenda" ? "timeline" : "widget-list"}>
            {rows.slice(0, key === "tasks" ? 5 : 3).map((r) =>
              key === "agenda" ? (
                <button
                  key={r.id}
                  className="timeline-entry"
                  onClick={() => setDraft(r)}
                >
                  <time>
                    {formatDate(r.date!, zone, {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </time>
                  <span
                    className="timeline-dot"
                    style={{ background: r.category?.color || "var(--mint)" }}
                  />
                  <span>
                    <strong>{r.title}</strong>
                    <small>
                      {r.category?.name || modules[r.module].label} ·{" "}
                      {r.shared ? "Compartido" : "Solo tú"}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ) : key === "habits" ? (
                <div className="habit-row" key={r.id}>
                  <span className="habit-symbol">
                    <Icon name="leaf" />
                  </span>
                  <button className="habit-name" onClick={() => setDraft(r)}>
                    <strong>{r.title}</strong>
                    <small>
                      {r.data.frequency || "Sin frecuencia definida"}
                    </small>
                  </button>
                  <button
                    className={`habit-check ${((r.data.completedDates as string[]) || []).includes(today) ? "done" : ""}`}
                    aria-label={`Registrar ${r.title} hoy`}
                    onClick={() => void action(r, "habit")}
                  >
                    {((r.data.completedDates as string[]) || []).includes(
                      today,
                    ) ? (
                      <Check size={17} />
                    ) : (
                      <Plus size={17} />
                    )}
                  </button>
                </div>
              ) : key === "projects" ? (
                <button
                  key={r.id}
                  className="project-mini"
                  onClick={() => setDraft(r)}
                >
                  <span className="project-art">✧</span>
                  <span>
                    <strong>{r.title}</strong>
                    <small>{r.data.character || r.status}</small>
                    <span className="progress">
                      <span style={{ width: `${progress(r)}%` }} />
                    </span>
                  </span>
                  <b>{progress(r)}%</b>
                </button>
              ) : key === "notes" ? (
                <button
                  key={r.id}
                  className="note-mini"
                  onClick={() => setDraft(r)}
                >
                  <strong>{r.title}</strong>
                  <span>
                    {r.description.slice(0, 130) ||
                      "Una idea esperando crecer…"}
                  </span>
                </button>
              ) : (
                <div className="task-row" key={r.id}>
                  {key === "tasks" ? (
                    <button
                      className={`task-check ${isDone(r.status) ? "done" : ""}`}
                      aria-label={`Completar ${r.title}`}
                      onClick={() =>
                        void update(r, {
                          status: isDone(r.status) ? "Pendiente" : "Completado",
                        })
                      }
                    >
                      {isDone(r.status) && <Check size={14} />}
                    </button>
                  ) : (
                    <span className="reward-mini">
                      <Icon name="gift" size={17} />
                    </span>
                  )}
                  <button
                    className={`task-title ${isDone(r.status) ? "completed" : ""}`}
                    onClick={() => setDraft(r)}
                  >
                    <strong>{r.title}</strong>
                    <small>{r.category?.name || modules[r.module].label}</small>
                  </button>
                  <span
                    className={`priority ${r.priority === "Urgente" || r.priority === "Alta" ? "high" : ""}`}
                  >
                    {r.priority}
                  </span>
                </div>
              ),
            )}
          </div>
        )}
        {key === "tasks" && (
          <button className="add-inline" onClick={() => newItem("tasks")}>
            <Plus size={16} />
            Agregar una tarea
          </button>
        )}
      </section>
    );
  }
  const totals = moneyByCurrency(boot?.transactions || []);
  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link className="brand" href="/">
          <span className="brand-mark">
            <Icon name="logo" size={25} />
          </span>
          <span>
            Myu’s Diary<small>MI ESPACIO CREATIVO</small>
          </span>
          <i>✧</i>
        </Link>
        <button
          className="sidebar-close icon-btn"
          onClick={() => setMobile(false)}
          aria-label="Cerrar navegación"
        >
          <X />
        </button>
        <div className="workspace-label">
          <span className="workspace-flower">✿</span>
          <span>
            Mi espacio personal<small>Base de operaciones</small>
          </span>
          <ChevronDown size={14} />
        </div>
        <nav aria-label="Navegación principal">
          <div className="nav-group">
            <p>GENERAL</p>
            {nav("home", "Inicio", "home")}
            {nav("today", "Mi día", "today")}
            {nav("calendar", "Calendario", "calendar")}
            {Object.entries(modules)
              .filter(([, m]) => m.group === "General")
              .map(([k, m]) => nav(k, m.label, m.icon))}
          </div>
          {[
            "Creación de contenido",
            "Cosplay",
            "Comunidad",
            "Administración",
          ].map((group) => (
            <div className="nav-group" key={group}>
              <p>{group.toUpperCase()}</p>
              {Object.entries(modules)
                .filter(([, m]) => m.group === group)
                .map(([k, m]) => nav(k, m.label, m.icon))}
              {group === "Administración" &&
                nav("stats", "Estadísticas", "stats")}
            </div>
          ))}
          <div className="nav-group">
            <p>MI CUENTA</p>
            {nav("notifications", "Notificaciones", "notifications")}
            {nav("profile", "Mi perfil", "profile")}
            {nav("settings", "Configuración", "settings")}
            {nav("trash", "Papelera", "trash")}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-quote">
            Cosplay, streams
            <br />y alguna side quest. <span>❀</span>
          </div>
          <button className="account" onClick={() => router.push("/profile")}>
            <Avatar name={boot?.user.name || "M"} url={boot?.user.avatar} />
            <span>
              <strong>{boot?.user.name || "Mi espacio"}</strong>
              <small>Punto de guardado</small>
            </span>
            <MoreHorizontal size={18} />
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-overlay"
          aria-label="Cerrar menú"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-btn desktop-toggle"
            aria-label="Colapsar navegación"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={20} />
          </button>
          <button
            className="icon-btn mobile-toggle"
            aria-label="Abrir navegación"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Mi espacio <ChevronRight size={13} />
            <strong>{modules[view]?.label || titles[view]}</strong>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger" onClick={() => setCommand(true)}>
              <Search size={16} />
              <span>Buscar en mi diario…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon-btn"
              aria-label="Cambiar tema"
              onClick={() => {
                const theme =
                  document.documentElement.dataset.theme === "dark"
                    ? "light"
                    : "dark";
                document.documentElement.dataset.theme = theme;
                localStorage.setItem("myu-theme", theme);
                void run(
                  () => api("preferences", { theme }),
                  "Tema guardado para tu cuenta",
                );
              }}
            >
              <Sun size={19} />
            </button>
            <Link
              className="icon-btn notification-bell"
              aria-label={`${unread.length} notificaciones sin leer`}
              href="/notifications"
            >
              <Icon name="notifications" />
              {unread.length > 0 && <span />}
            </Link>
            <Avatar
              name={boot?.user.name || "M"}
              url={boot?.user.avatar}
              small
            />
          </div>
        </header>
        <main className="content" id="main-content">
          {error ? (
            <div role="alert" className="panel">
              <h2>No pudimos cargar tu espacio</h2>
              <p>{error}</p>
              <button onClick={() => void reload()}>Reintentar</button>
            </div>
          ) : !boot ? (
            <div className="skeleton-grid" aria-label="Cargando tu diario">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="skeleton" />
              ))}
            </div>
          ) : (
            <>
              {(view === "home" || view === "today") && (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="eyebrow">
                        {formatDate(new Date(), zone, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <h1>
                        {view === "home" ? "Mi base" : "Mi día"}{" "}
                        <span className="heading-flower">✿</span>
                      </h1>
                      <p>Tu agenda, tus proyectos y las side quests de hoy.</p>
                    </div>
                    <div className="heading-actions">
                      <button
                        className="secondary"
                        onClick={() => setCustom(!custom)}
                      >
                        <SlidersHorizontal size={16} />
                        {custom ? "Listo" : "Personalizar"}
                      </button>
                      <button className="primary" onClick={() => newItem()}>
                        <Plus size={17} />
                        Nueva tarea
                      </button>
                    </div>
                  </div>
                  <DashboardOverview
                    name={boot.user.name}
                    greeting={greeting(zone)}
                    records={items.filter((r) => modules[r.module]?.calendar)}
                    tasks={tasks}
                    zone={zone}
                    onEdit={setDraft}
                    onQuickAdd={async (title) => {
                      await api("records", {
                        module: "tasks",
                        title,
                        status: "Pendiente",
                        priority: "Normal",
                        shared: false,
                        date: new Date().toISOString(),
                        data: {},
                        checklist: [],
                      });
                      await reload();
                      setToast("Una nueva tarea para hoy");
                    }}
                  />
                  <div className="summary-grid">
                    <Summary
                      icon="check"
                      label="Tareas para hoy"
                      value={String(
                        todayTasks.filter((r) => !isDone(r.status)).length,
                      )}
                      note={`${todayTasks.filter((r) => isDone(r.status)).length} completadas`}
                      color="mint"
                    />
                    <Summary
                      icon="calendar"
                      label="En tu agenda"
                      value={String(schedule.length)}
                      note="Momentos para organizar tu día"
                      color="lavender"
                    />
                    <Summary
                      icon="gift"
                      label="Recompensas pendientes"
                      value={String(
                        pending.filter((r) => r.module === "rewards").length,
                      )}
                      note="Cada promesa tiene su espacio"
                      color="pink"
                    />
                    <Summary
                      icon="scissors"
                      label="Cosplays en proceso"
                      value={String(
                        pending.filter((r) => r.module === "projects").length,
                      )}
                      note="Tus personajes van tomando vida"
                      color="peach"
                    />
                  </div>
                  {custom && (
                    <div className="panel customize">
                      <p>
                        Arrastra las tarjetas o usa las flechas para ordenarlas.
                      </p>
                      {defaults
                        .filter((w) => !widgets.includes(w))
                        .map((w) => (
                          <button
                            key={w}
                            className="secondary"
                            onClick={() => void setWidgets([...widgets, w])}
                          >
                            <Plus size={14} />
                            {widgetLabels[w]}
                          </button>
                        ))}
                    </div>
                  )}
                  <div className="dashboard-grid">
                    {widgets.filter((w) => widgetLabels[w]).map(widget)}
                  </div>
                  <div className="daily-footer">
                    <Icon name="leaf" size={16} />
                    Cosplay, streams y side quests.
                  </div>
                </>
              )}
              {modules[view] && (
                <>
                  <PageHeading
                    title={modules[view].label}
                    description={modules[view].description}
                    action={() => newItem(view)}
                    actionLabel={`Nueva ${modules[view].singular}`}
                  />
                  {view === "finances" && (
                    <>
                      <Balances totals={totals} />
                      <p className="info-note">
                        Los aportes y ventas confirmados se incluyen
                        automáticamente. Los registros manuales se crean aquí.
                      </p>
                      <a
                        className="secondary export-link"
                        download
                        href="/api/export-finances"
                      >
                        <Download size={15} />
                        Exportar movimientos CSV
                      </a>
                    </>
                  )}
                  {view === "goals" && (
                    <div className="goal-grid">
                      {items
                        .filter((r) => r.module === "goals")
                        .map((r) => {
                          const donations = items
                            .filter(
                              (d) =>
                                d.module === "donations" &&
                                d.status === "Confirmada" &&
                                d.data.goalId === r.id &&
                                d.data.currency === r.data.currency,
                            )
                            .reduce(
                              (s, d) => s + Number(d.data.amount || 0),
                              0,
                            );
                          const current =
                            Number(r.data.current || 0) + donations;
                          return (
                            <button
                              key={r.id}
                              className="panel goal-card"
                              onClick={() => setDraft(r)}
                            >
                              <Icon name="target" />
                              <h3>{r.title}</h3>
                              <div className="progress">
                                <span
                                  style={{
                                    width: `${Math.min(100, (current / Number(r.data.target || 1)) * 100)}%`,
                                  }}
                                />
                              </div>
                              <p>
                                {current.toLocaleString("es-CL")} /{" "}
                                {Number(r.data.target || 0).toLocaleString(
                                  "es-CL",
                                )}{" "}
                                {r.data.goalType === "Personal"
                                  ? ""
                                  : r.data.currency || "CLP"}
                              </p>
                            </button>
                          );
                        })}
                    </div>
                  )}
                  {(items.some((r) => r.module === view) ||
                    !items.some((r) => isCategoryRelated(r, view))) && (
                    <ModuleView
                      view={view}
                      items={items.filter((r) => r.module === view)}
                      boot={boot}
                      onNew={() => newItem(view)}
                      render={tile}
                      onUpdate={update}
                      onEdit={setDraft}
                    />
                  )}
                  {items.some((r) => isCategoryRelated(r, view)) && (
                    <section className="category-related-section">
                      <div className="section-title">
                        <div>
                          <h2>Tareas y actividades relacionadas</h2>
                          <p className="muted">
                            Asociadas por categoría. Se editan en su registro
                            original.
                          </p>
                        </div>
                        <a
                          className="secondary"
                          download
                          href={`/api/export?module=${view}`}
                        >
                          <Download size={14} />
                          CSV
                        </a>
                        <span className="tag">
                          {
                            items.filter((r) => isCategoryRelated(r, view))
                              .length
                          }
                        </span>
                      </div>
                      <div className="record-grid">
                        {items
                          .filter((r) => isCategoryRelated(r, view))
                          .map(tile)}
                      </div>
                    </section>
                  )}
                </>
              )}
              {view === "calendar" && (
                <>
                  <PageHeading
                    title="Tu calendario"
                    description="La vida cotidiana y tu mundo creativo, en un mismo lugar."
                    action={() =>
                      setDraft({ module: "events", chooseModule: true })
                    }
                    actionLabel="Nueva actividad"
                  />
                  <Calendar
                    items={items.filter(
                      (r) => modules[r.module]?.calendar && r.date,
                    )}
                    boot={boot}
                    onEdit={setDraft}
                    onNew={(date) =>
                      setDraft({ module: "events", date, chooseModule: true })
                    }
                    onUpdate={update}
                  />
                </>
              )}
              {view === "stats" && <Stats boot={boot} />}
              {view === "notifications" && (
                <>
                  <PageHeading
                    title="Tus recordatorios"
                    description="Pendientes internos, sin push ni envíos por correo."
                  />
                  <button
                    className="secondary"
                    onClick={() =>
                      void run(
                        () =>
                          api("notifications", {
                            readIds: reminders.map((r) => r.notificationId),
                          }),
                        "Recordatorios marcados como leídos",
                      )
                    }
                  >
                    Marcar todos como leídos
                  </button>
                  {!pref.notifications ? (
                    <p className="panel">
                      Las notificaciones están silenciadas en tu configuración.
                    </p>
                  ) : reminders.length ? (
                    <div className="notification-list">
                      {reminders.map((r) => (
                        <div
                          className={`panel notification ${pref.readNotifications?.includes(r.notificationId) ? "read" : ""}`}
                          key={r.notificationId}
                        >
                          <Icon name={modules[r.module].icon} />
                          <button onClick={() => setDraft(r)}>
                            <strong>{r.title}</strong>
                            <small>
                              {modules[r.module].label} ·{" "}
                              {r.date ? formatDate(r.date, zone) : "Pendiente"}
                            </small>
                          </button>
                          <button
                            className="text-btn"
                            onClick={() =>
                              void run(
                                () =>
                                  api("notifications", {
                                    readIds: [r.notificationId],
                                  }),
                                "Marcada como leída",
                              )
                            }
                          >
                            Leída <Check size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty text="Todo tranquilo por aquí. No hay recordatorios pendientes." />
                  )}
                </>
              )}
              {(view === "profile" || view === "settings") && (
                <>
                  <PageHeading
                    title={titles[view]}
                    description="Haz de este espacio un lugar un poquito más tuyo."
                  />
                  <Profile
                    boot={boot}
                    onRefresh={reload}
                    notify={setToast}
                    settingsOnly={view === "settings"}
                  />
                  {view === "settings" && (
                    <CategoryManager
                      boot={boot}
                      onRefresh={reload}
                      notify={setToast}
                    />
                  )}
                </>
              )}
              {view === "trash" && (
                <>
                  <PageHeading
                    title="Papelera"
                    description="Solo el propietario puede restaurar sus registros. Los datos financieros se excluyen mientras están aquí."
                  />
                  {trash.length ? (
                    <div className="record-grid">{trash.map(tile)}</div>
                  ) : (
                    <Empty text="La papelera está vacía." />
                  )}
                </>
              )}
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>
            Myu’s Diary <i>♡</i> Entre episodios.
          </span>
          <button
            className="text-btn"
            onClick={() =>
              void run(async () => {
                await api("logout", {});
                router.push("/login");
              }, "Sesión cerrada")
            }
          >
            <LogOut size={14} />
            Cerrar sesión
          </button>
        </footer>
      </div>
      {draft && boot && (
        <Editor
          key={draft.id || `new-${draft.module}`}
          draft={draft}
          boot={boot}
          onClose={() => setDraft(null)}
          onSave={save}
          onNavigate={setDraft}
        />
      )}
      {command && (
        <div className="command-overlay" onClick={() => setCommand(false)}>
          <section
            className="command panel"
            role="dialog"
            aria-modal="true"
            aria-label="Buscar y crear"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="command-search">
              <Search />
              <input
                ref={searchRef}
                placeholder="Busca una tarea, una idea, un momento…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button
                className="icon-btn"
                onClick={() => setCommand(false)}
                aria-label="Cerrar búsqueda"
              >
                <X />
              </button>
            </div>
            <div className="command-body">
              {search ? (
                <>
                  {results.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setDraft(r);
                        setCommand(false);
                      }}
                    >
                      <Icon name={modules[r.module].icon} />
                      <span>
                        {r.title}
                        <small>
                          {modules[r.module].label} ·{" "}
                          {r.shared ? "Compartido" : "Privado"}
                        </small>
                      </span>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                  {!results.length && (
                    <p className="muted">
                      No encontramos coincidencias en tus registros accesibles.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <span className="eyebrow">CREAR ALGO NUEVO</span>
                  {[
                    "tasks",
                    "events",
                    "notes",
                    "ideas",
                    "rewards",
                    "streams",
                  ].map((k) => (
                    <button key={k} onClick={() => newItem(k)}>
                      <Icon name={modules[k].icon} />
                      Nueva {modules[k].singular}
                      <Plus size={16} />
                    </button>
                  ))}
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          <Icon name="leaf" size={17} />
          {toast}
          <button
            className="icon-btn"
            aria-label="Cerrar aviso"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function greeting(zone: string) {
  const h = Number(
    new Intl.DateTimeFormat("es", {
      timeZone: zone,
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
}
function progress(r: Item) {
  return r.checklist.length
    ? Math.round(
        (r.checklist.filter((c) => c.done).length / r.checklist.length) * 100,
      )
    : 0;
}
function Avatar({
  name,
  small = false,
  url,
}: {
  name: string;
  small?: boolean;
  url?: string | null;
}) {
  return (
    <span className={`avatar ${small ? "small" : ""}`} aria-label={name}>
      {url ? (
        <Image
          src={url}
          alt={name}
          width={small ? 24 : 31}
          height={small ? 24 : 31}
          unoptimized
          style={{ borderRadius: "50%", objectFit: "cover" }}
        />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
      <span>✿</span>
    </span>
  );
}
function Summary({
  icon,
  label,
  value,
  note,
  color,
}: {
  icon: string;
  label: string;
  value: string;
  note: string;
  color: string;
}) {
  return (
    <section className="summary-card">
      <span className={`summary-icon ${color}`}>
        <Icon name={icon} size={21} />
      </span>
      <span className="summary-label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </section>
  );
}
function PageHeading({
  title,
  description,
  action,
  actionLabel,
}: {
  title: string;
  description: string;
  action?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">MI ESPACIO · MYU’S DIARY</span>
        <h1>
          {title}
          <span className="title-star"> ✧</span>
        </h1>
        <p>{description}</p>
      </div>
      {action && (
        <button className="primary" onClick={action}>
          <Plus size={17} />
          {actionLabel}
        </button>
      )}
    </div>
  );
}
function Empty({
  text,
  action,
  label = "Crear el primero",
}: {
  text: string;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="empty">
      <span>❀</span>
      <p>{text}</p>
      {action && (
        <button className="text-btn" onClick={action}>
          <Plus size={15} />
          {label}
        </button>
      )}
    </div>
  );
}
function Balances({ totals }: { totals: ReturnType<typeof moneyByCurrency> }) {
  return (
    <div className="balance-grid">
      {Object.entries(totals).length ? (
        Object.entries(totals).map(([currency, s]) => (
          <section className="panel balance" key={currency}>
            <span className="eyebrow">BALANCE · {currency}</span>
            <h2>
              {s.balance.toLocaleString("es-CL", {
                style: "currency",
                currency,
              })}
            </h2>
            <div>
              <span>
                Ingresos <b>{s.income.toLocaleString("es-CL")}</b>
              </span>
              <span>
                Gastos <b>{s.expense.toLocaleString("es-CL")}</b>
              </span>
            </div>
          </section>
        ))
      ) : (
        <div className="panel muted">
          Todavía no hay movimientos confirmados.
        </div>
      )}
    </div>
  );
}

function RecordCard({
  item: r,
  zone,
  onEdit,
  onAction,
  onUpdate,
  onCopy,
}: {
  item: Item;
  zone: string;
  onEdit: () => void;
  onAction: (a: string) => void;
  onUpdate: (c: Partial<Item>) => void;
  onCopy: (v: string) => void;
}) {
  const [menu, setMenu] = useState(false);
  const overdue = r.date && new Date(r.date) < new Date() && !isDone(r.status);
  return (
    <article
      className={`record-card panel ${isDone(r.status) ? "is-complete" : ""}`}
      style={{ borderTopColor: r.category?.color || "var(--mint)" }}
      draggable={!r.deletedAt}
      onDragStart={(e) => e.dataTransfer.setData("record", r.id)}
    >
      <div className="record-top">
        <span
          className="tag"
          style={{
            background: r.category?.color ? `${r.category.color}30` : undefined,
          }}
        >
          {r.category?.name || modules[r.module].label}
        </span>
        <div className="inline-actions">
          {r.favorite && <Star size={14} fill="currentColor" />}
          {r.shared ? <Users size={14} /> : <LockKeyhole size={13} />}
          <div className="record-menu-wrap">
            <button
              className="icon-btn"
              aria-label={`Acciones de ${r.title}`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <MoreHorizontal size={18} />
            </button>
            {menu && (
              <div className="record-menu">
                {r.deletedAt ? (
                  <button
                    onClick={() => {
                      onAction("restore");
                      setMenu(false);
                    }}
                  >
                    <RotateCcw size={14} />
                    Restaurar
                  </button>
                ) : (
                  <>
                    {r.module === "ideas" &&
                      ["tasks", "posts", "streams", "projects"].map(
                        (module) => (
                          <button
                            key={module}
                            onClick={() => {
                              onAction(`convert-${module}`);
                              setMenu(false);
                            }}
                          >
                            <ArrowRight size={14} />
                            Crear {modules[module].singular}
                          </button>
                        ),
                      )}
                    <button
                      onClick={() => {
                        onAction("duplicate");
                        setMenu(false);
                      }}
                    >
                      <Copy size={14} />
                      Duplicar
                    </button>
                    <button
                      onClick={() => {
                        onAction("tomorrow");
                        setMenu(false);
                      }}
                    >
                      <Clock size={14} />
                      Mover un día
                    </button>
                    <button
                      onClick={() => {
                        onAction("trash");
                        setMenu(false);
                      }}
                    >
                      <Trash2 size={14} />
                      Papelera
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <button className="record-main" onClick={onEdit}>
        <h3>{r.title}</h3>
        {r.description && <p>{r.description.slice(0, 160)}</p>}
      </button>
      {r.module === "habits" && !r.deletedAt && (
        <div className="habit-card-tracker">
          <div className="habit-history" aria-label="Últimos 14 días">
            {Array.from({ length: 14 }, (_, i) => {
              const d = new Date();
              d.setDate(d.getDate() - 13 + i);
              const key = dateKey(d, zone);
              const done = ((r.data.completedDates as string[]) || []).includes(
                key,
              );
              return (
                <span
                  key={key}
                  title={`${key}: ${done ? "Realizado" : "Sin registro"}`}
                  className={done ? "done" : ""}
                />
              );
            })}
          </div>
          <button className="secondary" onClick={() => onAction("habit")}>
            <Check size={15} />
            {((r.data.completedDates as string[]) || []).includes(
              dateKey(new Date(), zone),
            )
              ? "Desmarcar hoy"
              : "Registrar hoy"}
          </button>
        </div>
      )}
      {r.checklist.length > 0 && (
        <div className="record-checks">
          {r.checklist.slice(0, 3).map((c, i) => (
            <label key={i} className="check-label">
              <input
                type="checkbox"
                checked={c.done}
                disabled={!!r.deletedAt}
                onChange={(e) =>
                  onUpdate({
                    checklist: r.checklist.map((x, n) =>
                      n === i ? { ...x, done: e.target.checked } : x,
                    ),
                  })
                }
              />
              {c.title}
            </label>
          ))}
          <div className="progress">
            <span style={{ width: `${progress(r)}%` }} />
          </div>
          <small>
            {progress(r)}% · {r.checklist.filter((c) => c.done).length} de{" "}
            {r.checklist.length} pasos
          </small>
        </div>
      )}
      {r.data.amount && (
        <strong className="record-amount">
          {Number(r.data.amount).toLocaleString("es-CL")}{" "}
          {r.data.currency || "CLP"}
        </strong>
      )}
      {["deliveries", "sets", "rewards"].includes(r.module) && r.data.url && (
        <button className="text-btn" onClick={() => onCopy(String(r.data.url))}>
          <Copy size={14} />
          Copiar enlace privado
        </button>
      )}
      {r.module === "thanks" && r.data.message && (
        <button
          className="text-btn"
          onClick={() => onCopy(String(r.data.message))}
        >
          <Copy size={14} />
          Copiar mensaje
        </button>
      )}
      <div className="record-footer">
        <span className={`status-pill ${isDone(r.status) ? "complete" : ""}`}>
          {r.status}
        </span>
        {r.date && (
          <time className={overdue ? "overdue" : ""}>
            {formatDate(r.date, zone)}
            {overdue ? " · pendiente" : ""}
          </time>
        )}
      </div>
      <small className="record-owner">
        {r.owner.name} · {r.priority}
      </small>
    </article>
  );
}

function ModuleView({
  view,
  items,
  boot,
  onNew,
  render,
  onUpdate,
  onEdit,
}: {
  view: string;
  items: Item[];
  boot: Bootstrap;
  onNew: () => void;
  render: (r: Item) => React.ReactNode;
  onUpdate: (r: Item, c: Partial<Item>) => Promise<void>;
  onEdit: (r: Item) => void;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [layout, setLayout] = useState("grid");
  const [sort, setSort] = useState("date");
  const [page, setPage] = useState(1);
  const [owner, setOwner] = useState("");
  const [platform, setPlatform] = useState("");
  const [period, setPeriod] = useState("");
  const [favorite, setFavorite] = useState(false);
  const today = dateKey(new Date(), boot.user.timezone);
  const filtered = items
    .filter(
      (r) =>
        `${r.title} ${r.description} ${r.data.tags || ""}`
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (!status || r.status === status) &&
        (!category || r.categoryId === category) &&
        (!owner || r.ownerId === owner) &&
        (!platform || r.data.platform === platform) &&
        (!favorite || r.favorite) &&
        (!period ||
          (period === "today" &&
            r.date &&
            dateKey(r.date, boot.user.timezone) === today) ||
          (period === "late" &&
            r.date &&
            new Date(r.date) < new Date() &&
            !isDone(r.status)) ||
          (period === "undated" && !r.date) ||
          (period === "upcoming" &&
            r.date &&
            dateKey(r.date, boot.user.timezone) > today)),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "priority"
          ? ["Urgente", "Alta", "Normal", "Baja"].indexOf(a.priority) -
            ["Urgente", "Alta", "Normal", "Baja"].indexOf(b.priority)
          : (a.date || "9999").localeCompare(b.date || "9999"),
    );
  const platforms = Array.from(
    new Set(items.map((r) => String(r.data.platform || "")).filter(Boolean)),
  );
  const perPage = 24;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, pages);
  return (
    <>
      <div className="filterbar panel">
        <div className="filter-search">
          <Search size={17} />
          <input
            aria-label="Buscar registros"
            placeholder="Buscar en este espacio…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          aria-label="Filtrar estado"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos los estados</option>
          {modules[view].states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar categoría"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Categorías</option>
          {boot.categories.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar usuario"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
        >
          <option value="">Ambos usuarios</option>
          {boot.users.map((u) => (
            <option value={u.id} key={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        {platforms.length > 0 && (
          <select
            aria-label="Filtrar plataforma"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            <option value="">Plataformas</option>
            {platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
        <select
          aria-label="Filtrar fecha"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="">Todas las fechas</option>
          <option value="today">Hoy</option>
          <option value="upcoming">Próximas</option>
          <option value="late">Atrasadas</option>
          <option value="undated">Sin fecha</option>
        </select>
        <select
          aria-label="Ordenar"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="date">Por fecha</option>
          <option value="title">Por título</option>
          <option value="priority">Por prioridad</option>
        </select>
        <button
          className={`icon-btn ${favorite ? "selected" : ""}`}
          aria-label="Solo favoritos"
          onClick={() => setFavorite(!favorite)}
        >
          <Star size={17} />
        </button>
        <div className="view-switch">
          {[
            ["grid", "Tarjetas"],
            ["list", "Lista"],
            ["kanban", "Kanban"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={layout === key ? "selected" : ""}
              aria-label={label}
              onClick={() => setLayout(key)}
            >
              {key === "list" ? (
                <List size={17} />
              ) : key === "grid" ? (
                <LayoutGrid size={17} />
              ) : (
                <Icon name="box" size={17} />
              )}
            </button>
          ))}
        </div>
        <a
          className="icon-btn"
          aria-label="Exportar CSV"
          href={`/api/export?module=${view}`}
        >
          <Download size={17} />
        </a>
      </div>
      <div className="results-label">
        <span>
          {filtered.length} {filtered.length === 1 ? "registro" : "registros"} ·{" "}
          {modules[view].label}
        </span>
        <button className="text-btn" onClick={onNew}>
          <Plus size={15} />
          Agregar
        </button>
      </div>
      {!filtered.length ? (
        <div className="panel">
          <Empty
            text={
              q || status
                ? "No hay registros con estos filtros."
                : "Este espacio todavía no tiene registros."
            }
            action={onNew}
          />
        </div>
      ) : layout === "kanban" ? (
        <div className="kanban">
          {modules[view].states.map((s) => (
            <section
              className="kanban-column"
              key={s}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const r = items.find(
                  (r) => r.id === e.dataTransfer.getData("record"),
                );
                if (r) void onUpdate(r, { status: s });
              }}
            >
              <h3>
                {s}
                <span>{filtered.filter((r) => r.status === s).length}</span>
              </h3>
              {filtered
                .filter((r) => r.status === s)
                .map((r) => (
                  <div key={r.id}>
                    {render(r)}
                    <label className="sr-only">
                      Mover {r.title}
                      <select
                        value={r.status}
                        onChange={(e) =>
                          void onUpdate(r, { status: e.target.value })
                        }
                      >
                        {modules[view].states.map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
            </section>
          ))}
        </div>
      ) : layout === "list" ? (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Título</th>
                <th>Estado</th>
                <th>Categoría</th>
                <th>Prioridad</th>
                <th>Fecha</th>
                <th>Visibilidad</th>
              </tr>
            </thead>
            <tbody>
              {filtered
                .slice((currentPage - 1) * perPage, currentPage * perPage)
                .map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button className="text-btn" onClick={() => onEdit(r)}>
                        {r.title}
                      </button>
                    </td>
                    <td>
                      <select
                        aria-label={`Estado de ${r.title}`}
                        value={r.status}
                        onChange={(e) =>
                          void onUpdate(r, { status: e.target.value })
                        }
                      >
                        {modules[view].states.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td>{r.category?.name || "—"}</td>
                    <td>{r.priority}</td>
                    <td>
                      {r.date
                        ? formatDate(r.date, boot.user.timezone)
                        : "Sin fecha"}
                    </td>
                    <td>{r.shared ? "Compartido" : "Privado"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="record-grid">
          {filtered
            .slice((currentPage - 1) * perPage, currentPage * perPage)
            .map(render)}
        </div>
      )}
      {layout !== "kanban" && pages > 1 && (
        <div className="pagination">
          <button
            className="secondary"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={16} />
            Anterior
          </button>
          <span>
            {currentPage} / {pages}
          </span>
          <button
            className="secondary"
            disabled={currentPage >= pages}
            onClick={() => setPage(currentPage + 1)}
          >
            Siguiente
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      {view === "ideas" && filtered.length > 0 && (
        <div className="panel idea-convert">
          <h3>Una idea lista para crecer</h3>
          <p>
            Usa el menú de una tarjeta para convertirla en tarea, publicación,
            stream o proyecto. La idea original se conserva y queda enlazada.
          </p>
        </div>
      )}
    </>
  );
}

function Calendar({
  items,
  boot,
  onEdit,
  onNew,
  onUpdate,
}: {
  items: Item[];
  boot: Bootstrap;
  onEdit: (r: Item) => void;
  onNew: (date: string) => void;
  onUpdate: (r: Item, c: Partial<Item>) => Promise<void>;
}) {
  const [cursor, setCursor] = useState(new Date());
  const [mode, setMode] = useState("month");
  const [cat, setCat] = useState("");
  const [mod, setMod] = useState("");
  const [owner, setOwner] = useState("");
  const zone = boot.user.timezone;
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(1 - offset);
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const base = items.filter(
    (r) =>
      (!cat || r.categoryId === cat) &&
      (!mod || r.module === mod) &&
      (!owner || r.ownerId === owner),
  );
  const occurrences = (r: Item, day: string) => {
    const origin = dateKey(r.date!, zone);
    if (origin === day) return true;
    if (origin > day) return false;
    const repeat = r.data.recurrence;
    if (repeat === "Diaria") return true;
    if (repeat === "Semanal")
      return (
        (new Date(day + "T12:00Z").getTime() -
          new Date(origin + "T12:00Z").getTime()) %
          (7 * 86400e3) ===
        0
      );
    if (repeat === "Mensual") return origin.slice(8) === day.slice(8);
    return false;
  };
  let displayDays = days;
  if (mode === "day") displayDays = [cursor];
  if (mode === "week") {
    const d = new Date(cursor);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    displayDays = Array.from({ length: 7 }, (_, i) => {
      const n = new Date(d);
      n.setDate(n.getDate() + i);
      return n;
    });
  }
  const change = (n: number) => {
    const d = new Date(cursor);
    if (mode === "month") d.setMonth(d.getMonth() + n, 1);
    else d.setDate(d.getDate() + n * (mode === "week" ? 7 : 1));
    setCursor(d);
  };
  return (
    <div className="calendar-workspace">
      <section className="panel calendar-panel">
        <div className="calendar-toolbar">
          <div className="inline-actions">
            <button
              className="icon-btn"
              aria-label="Período anterior"
              onClick={() => change(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <h2>
              {cursor.toLocaleDateString("es-CL", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <button
              className="icon-btn"
              aria-label="Período siguiente"
              onClick={() => change(1)}
            >
              <ChevronRight size={18} />
            </button>
            <button className="secondary" onClick={() => setCursor(new Date())}>
              Hoy
            </button>
          </div>
          <div className="inline-actions">
            <select
              aria-label="Vista del calendario"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="month">Mes</option>
              <option value="week">Semana</option>
              <option value="day">Día</option>
              <option value="agenda">Próximos eventos</option>
            </select>
            <a className="secondary" download href="/api/export?format=ics">
              <Download size={15} />
              ICS
            </a>
          </div>
        </div>
        <div className="calendar-filters">
          <select
            aria-label="Categoría del calendario"
            value={cat}
            onChange={(e) => setCat(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {boot.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Módulo del calendario"
            value={mod}
            onChange={(e) => setMod(e.target.value)}
          >
            <option value="">Todos los módulos</option>
            {Object.entries(modules)
              .filter(([, m]) => m.calendar)
              .map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
          </select>
          <select
            aria-label="Usuario del calendario"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">Ambos usuarios</option>
            {boot.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
        {mode === "agenda" ? (
          <div className="agenda-list">
            {base
              .filter((r) => r.date && r.date >= new Date().toISOString())
              .sort((a, b) => a.date!.localeCompare(b.date!))
              .map((r) => (
                <button
                  key={r.id}
                  className="timeline-entry"
                  onClick={() => onEdit(r)}
                >
                  <time>
                    {formatDate(r.date!, zone, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                  <strong>{r.title}</strong>
                  <span>{modules[r.module].label}</span>
                </button>
              ))}
            {!base.some(
              (r) => r.date && r.date >= new Date().toISOString(),
            ) && <Empty text="No hay próximos eventos registrados." />}
          </div>
        ) : (
          <div
            className={`calendar-grid ${mode}`}
            style={{
              gridTemplateColumns: `repeat(${mode === "day" ? 1 : 7},minmax(0,1fr))`,
            }}
          >
            {mode === "month" &&
              ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div className="weekday" key={d}>
                  {d}
                </div>
              ))}
            {displayDays.map((d) => (
              <div
                className={`calendar-day ${d.getMonth() !== cursor.getMonth() ? "outside" : ""} ${key(d) === dateKey(new Date(), zone) ? "is-today" : ""}`}
                key={key(d)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const r = items.find(
                    (r) => r.id === e.dataTransfer.getData("record"),
                  );
                  if (r) {
                    const old = new Date(r.date!);
                    const diff =
                      new Date(key(d) + "T12:00Z").getTime() -
                      new Date(dateKey(old, zone) + "T12:00Z").getTime();
                    void onUpdate(r, {
                      date: new Date(old.getTime() + diff).toISOString(),
                      endDate: r.endDate
                        ? new Date(
                            new Date(r.endDate).getTime() + diff,
                          ).toISOString()
                        : null,
                    });
                  }
                }}
              >
                <button
                  className="day-number"
                  aria-label={`Crear actividad ${key(d)}`}
                  onClick={() =>
                    onNew(new Date(`${key(d)}T15:00:00Z`).toISOString())
                  }
                >
                  {mode !== "month"
                    ? d.toLocaleDateString("es-CL", {
                        weekday: "short",
                        day: "numeric",
                      })
                    : d.getDate()}
                  <Plus size={12} />
                </button>
                {base
                  .filter((r) => occurrences(r, key(d)))
                  .slice(0, mode === "month" ? 3 : undefined)
                  .map((r) => (
                    <button
                      key={r.id}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("record", r.id)
                      }
                      className="calendar-event"
                      style={{
                        background: r.category?.color
                          ? `${r.category.color}45`
                          : "var(--mint-light)",
                        borderLeftColor: r.category?.color || "var(--accent)",
                      }}
                      onClick={() => onEdit(r)}
                    >
                      <span>
                        {formatDate(r.date!, zone, {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        })}
                      </span>
                      {r.title}
                    </button>
                  ))}
                {mode === "month" &&
                  base.filter((r) => occurrences(r, key(d))).length > 3 && (
                    <button
                      className="calendar-more"
                      onClick={() => {
                        setCursor(d);
                        setMode("day");
                      }}
                    >
                      + {base.filter((r) => occurrences(r, key(d))).length - 3}{" "}
                      más
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}
        <p className="calendar-hint">
          Arrastra para cambiar el día. Abre una actividad para editar el
          horario y la duración. Las repeticiones se muestran desde su fecha de
          inicio.
        </p>
      </section>
      <aside className="calendar-side-rail">
        <MiniCalendar
          key={`${cursor.getFullYear()}-${cursor.getMonth()}`}
          records={base}
          zone={zone}
          selected={cursor}
          onSelect={(date) => {
            setCursor(date);
            setMode("day");
          }}
          onEvent={onEdit}
        />
        <section className="panel month-progress pattern-diagonal">
          <span className="eyebrow">ESTADO DE LA PARTIDA</span>
          <h3>Quests del calendario</h3>
          <div className="month-progress-content">
            <div
              className="month-progress-ring"
              style={
                {
                  "--completion":
                    (base.length
                      ? Math.round(
                          (base.filter((r) => isDone(r.status)).length /
                            base.length) *
                            100,
                        )
                      : 0) + "%",
                } as React.CSSProperties
              }
            >
              <strong>
                {base.length
                  ? Math.round(
                      (base.filter((r) => isDone(r.status)).length /
                        base.length) *
                        100,
                    )
                  : 0}
                <small>%</small>
              </strong>
            </div>
            <div>
              <p>
                <b>{base.length}</b> actividades
              </p>
              <p>
                <b>{base.filter((r) => !isDone(r.status)).length}</b> por hacer
              </p>
            </div>
          </div>
        </section>
        <section className="panel calendar-category-list">
          <h3>Mis categorías</h3>
          {boot.categories
            .filter((c) => !c.archived)
            .map((c) => (
              <button
                key={c.id}
                aria-pressed={cat === c.id}
                onClick={() => setCat(cat === c.id ? "" : c.id)}
              >
                <i style={{ background: c.color }} />
                <span>{c.name}</span>
                {cat === c.id && <Check size={14} />}
              </button>
            ))}
        </section>
      </aside>
    </div>
  );
}

function Stats({ boot }: { boot: Bootstrap }) {
  const [range, setRange] = useState("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const now = new Date();
  const start =
    range === "week"
      ? new Date(now.getTime() - 7 * 86400e3)
      : range === "year"
        ? new Date(now.getFullYear(), 0, 1)
        : range === "custom"
          ? new Date((from || "1970-01-01") + "T00:00:00Z")
          : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = range === "custom" && to ? new Date(to + "T23:59:59Z") : now;
  const rows = boot.records.filter(
    (r) =>
      new Date(r.date || r.updatedAt) >= start &&
      new Date(r.date || r.updatedAt) <= end,
  );
  const transactions = boot.transactions.filter(
    (r) => new Date(r.date) >= start && new Date(r.date) <= end,
  );
  const counts = [
    "tasks",
    "posts",
    "streams",
    "projects",
    "photos",
    "rewards",
    "deliveries",
    "thanks",
  ].map((k) => ({
    label: modules[k].label,
    count: rows.filter(
      (r) =>
        r.module === k &&
        isDone(r.status) &&
        !r.status.startsWith("Cancel") &&
        !r.status.startsWith("Archiva"),
    ).length,
  }));
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <>
      <PageHeading
        title="Tu camino creativo"
        description="Tu resumen de tareas, contenido y proyectos."
      />
      <div className="panel stats-filter">
        <label>
          Período
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="week">Últimos 7 días</option>
            <option value="month">Este mes</option>
            <option value="year">Este año</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {range === "custom" && (
          <>
            <label>
              Desde
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <Balances totals={moneyByCurrency(transactions)} />
      <section className="panel stats-chart">
        <h2>Registro de la partida</h2>
        <p className="muted">
          Registros finalizados dentro del período según su fecha, o última
          actualización si no tienen fecha.
        </p>
        {counts.map((c) => (
          <div className="bar-row" key={c.label}>
            <span>{c.label}</span>
            <div>
              <i style={{ width: `${(c.count / max) * 100}%` }} />
            </div>
            <b>{c.count}</b>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Actividad reciente de tu cuenta</h2>
        {boot.activity.slice(0, 15).map((a) => (
          <p className="activity-row" key={a.id}>
            <span>{a.action}</span>
            <time>
              {formatDate(a.createdAt, boot.user.timezone, {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </p>
        ))}
      </section>
    </>
  );
}
