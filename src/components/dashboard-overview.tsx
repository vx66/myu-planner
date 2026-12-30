"use client";
import Image from "next/image";

import { useEffect, useId, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { Item } from "@/lib/types";
import { dateKey, formatDate, isDone } from "@/lib/dates";

export function MiniCalendar({
  records,
  zone,
  selected,
  onSelect,
  onEvent,
}: {
  records: Item[];
  zone: string;
  selected?: Date;
  onSelect?: (date: Date) => void;
  onEvent: (item: Item) => void;
}) {
  const [local, setLocal] = useState(
    () => new Date(`${dateKey(new Date(), zone)}T12:00:00`),
  );
  const date = selected || local;
  const [month, setMonth] = useState(
    () => new Date(date.getFullYear(), date.getMonth(), 1, 12),
  );
  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const start = new Date(month);
  start.setDate(1 - ((month.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
  const events = records
    .filter((r) => r.date && dateKey(r.date, zone) === key(date))
    .sort((a, b) => a.date!.localeCompare(b.date!));
  return (
    <section
      className="mini-calendar panel"
      aria-label="Calendario de tu espacio"
    >
      <div className="mini-month-heading">
        <button
          className="icon-btn"
          aria-label="Mes anterior del calendario lateral"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))
          }
        >
          <ChevronLeft size={17} />
        </button>
        <div>
          <h2>{month.toLocaleDateString("es-CL", { month: "long" })}</h2>
          <span>{month.getFullYear()}</span>
        </div>
        <button
          className="icon-btn"
          aria-label="Mes siguiente del calendario lateral"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))
          }
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="mini-month-grid">
        <div className="mini-weekdays">
          {["L", "M", "M", "J", "V", "S", "D"].map((day, i) => (
            <span key={i}>{day}</span>
          ))}
        </div>
        <div className="mini-month-days">
          {days.map((day) => {
            const dayKey = key(day);
            const dayEvents = records.filter(
              (r) => r.date && dateKey(r.date, zone) === dayKey,
            );
            return (
              <button
                key={dayKey}
                aria-label={`Ver agenda del ${dayKey}`}
                aria-pressed={dayKey === key(date)}
                className={`${day.getMonth() !== month.getMonth() ? "muted-day" : ""} ${dayKey === key(date) ? "chosen-day" : ""} ${dayKey === dateKey(new Date(), zone) ? "current-day" : ""}`}
                onClick={() => {
                  setLocal(day);
                  onSelect?.(day);
                }}
              >
                <span>{day.getDate()}</span>
                <i className="mini-day-dots">
                  {dayEvents.slice(0, 3).map((r) => (
                    <b
                      key={r.id}
                      style={{
                        background: r.category?.color || "var(--accent)",
                      }}
                    />
                  ))}
                </i>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mini-day-agenda">
        <div className="section-title">
          <h3>
            {date.toLocaleDateString("es-CL", {
              day: "numeric",
              month: "long",
            })}
          </h3>
          <span>
            {events.length} {events.length === 1 ? "actividad" : "actividades"}
          </span>
        </div>
        {events.length ? (
          events.slice(0, 3).map((r) => (
            <button
              key={r.id}
              className="mini-agenda-item"
              onClick={() => onEvent(r)}
            >
              <span
                className="event-stroke"
                style={{ background: r.category?.color || "var(--accent)" }}
              />
              <span>
                <strong>{r.title}</strong>
                <small>
                  {formatDate(r.date!, zone, {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  })}{" "}
                  · {r.status}
                </small>
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))
        ) : (
          <p className="mini-calendar-empty">
            Un poco de espacio en tu agenda.
          </p>
        )}
      </div>
    </section>
  );
}

function FocusTimer({ tasks }: { tasks: Item[] }) {
  const [minutes, setMinutes] = useState(30);
  const [remaining, setRemaining] = useState(30 * 60);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [task, setTask] = useState("");
  const [finished, setFinished] = useState(false);
  const taskId = useId();
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (!next) {
        setDeadline(null);
        setFinished(true);
      }
    };
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [deadline]);
  const adjust = (delta: number) => {
    const next = Math.min(120, Math.max(5, minutes + delta));
    setMinutes(next);
    setRemaining(next * 60);
    setFinished(false);
  };
  const toggle = () => {
    if (deadline !== null) {
      setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
      setDeadline(null);
    } else {
      const seconds = remaining || minutes * 60;
      setRemaining(seconds);
      setDeadline(Date.now() + seconds * 1000);
      setFinished(false);
    }
  };
  return (
    <section className="focus-panel panel pattern-diagonal">
      <div className="section-title">
        <div>
          <span className="eyebrow">UN MOMENTO PARA TI</span>
          <h2>En tu propio ritmo</h2>
        </div>
        <span className="focus-status">
          {deadline ? "En curso" : "Sin prisa"}
        </span>
      </div>
      <label htmlFor={taskId} className="sr-only">
        Tarea para concentrarme
      </label>
      <select
        id={taskId}
        value={task}
        onChange={(e) => setTask(e.target.value)}
      >
        <option value="">Un ratito para concentrarme</option>
        {tasks
          .filter((t) => !isDone(t.status))
          .map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
      </select>
      <div className="focus-clock">
        <button
          className="icon-btn"
          aria-label="Reducir cinco minutos"
          disabled={deadline !== null || minutes <= 5}
          onClick={() => adjust(-5)}
        >
          <Minus size={17} />
        </button>
        <span role="timer" aria-label="Tiempo restante">
          {String(Math.floor(remaining / 60)).padStart(2, "0")}
          <i>:</i>
          {String(remaining % 60).padStart(2, "0")}
        </span>
        <button
          className="icon-btn"
          aria-label="Aumentar cinco minutos"
          disabled={deadline !== null || minutes >= 120}
          onClick={() => adjust(5)}
        >
          <Plus size={17} />
        </button>
      </div>
      <div className="focus-controls">
        <button className="primary" onClick={toggle}>
          {deadline ? <Pause size={15} /> : <Play size={15} />}{" "}
          {deadline ? "Pausar" : "Comenzar"}
        </button>
        <button
          className="icon-btn"
          aria-label="Reiniciar temporizador"
          onClick={() => {
            setDeadline(null);
            setRemaining(minutes * 60);
            setFinished(false);
          }}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <p className="focus-caption" role="status">
        {finished
          ? "Tu momento terminó. Haz una pausa con cariño."
          : "Una cosa a la vez. Lo demás puede esperar."}
      </p>
    </section>
  );
}

export default function DashboardOverview({
  name,
  greeting,
  records,
  tasks,
  zone,
  onEdit,
  onQuickAdd,
}: {
  name: string;
  greeting: string;
  records: Item[];
  tasks: Item[];
  zone: string;
  onEdit: (r: Item) => void;
  onQuickAdd: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const next = records
    .filter(
      (r) => r.date && !isDone(r.status) && new Date(r.date) >= new Date(),
    )
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .slice(0, 2);
  const today = dateKey(new Date(), zone);
  const count = tasks.filter(
    (r) => r.date && dateKey(r.date, zone) === today && !isDone(r.status),
  ).length;
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onQuickAdd(title.trim());
      setTitle("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="overview-layout">
      <div className="overview-main">
        <section className="overview-hero pattern-grid">
          <div className="hero-copy">
            <span className="eyebrow">MI DIARIO · MI RITMO</span>
            <h2>
              {greeting},<br />
              <span>{name}.</span>
            </h2>
            <p>
              {count
                ? `Tienes ${count} ${count === 1 ? "tarea para" : "tareas para"} hoy.`
                : "Hoy también hay espacio para empezar con calma."}
            </p>
            <span className="hero-note">
              Pequeños pasos. Nuevas posibilidades.
            </span>
          </div>
          <div className="hero-bottom-row">
            <div className="hero-companion" aria-hidden="true">
              <Image
                src="/characters/myu-character.png"
                width={1261}
                height={1247}
                sizes="(max-width: 640px) 72px, 112px"
                alt=""
                className="hero-character"
              />
            </div>
            <div className="up-next">
              <div className="section-title">
                <h3>Lo que viene</h3>
                <span className="live-dot" />
              </div>
              {next.length ? (
                next.map((r) => (
                  <button key={r.id} onClick={() => onEdit(r)}>
                    <span
                      className="event-stroke"
                      style={{
                        background: r.category?.color || "var(--accent)",
                      }}
                    />
                    <span>
                      <strong>{r.title}</strong>
                      <small>
                        {formatDate(r.date!, zone, {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        })}
                      </small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                ))
              ) : (
                <div className="up-next-empty">
                  <Check size={20} />
                  <p>
                    No hay actividades próximas.
                    <small>Una página lista para tus planes.</small>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
        <form className="quick-capture panel" onSubmit={add}>
          <div>
            <CirclePlus size={21} />
            <input
              aria-label="Agregar tarea para hoy"
              placeholder="¿Qué te gustaría hacer hoy?"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <button
              className="quick-submit"
              aria-label="Guardar tarea para hoy"
              disabled={saving}
            >
              {saving ? <span>…</span> : <ArrowUpRight size={19} />}
            </button>
          </div>
          <div className="quick-capture-bottom">
            <span>
              <span className="capture-dot" /> Mi bandeja de entrada
            </span>
            <span>Para hoy · Solo para ti</span>
          </div>
          <section className="capture-today">
            <div className="section-title">
              <h3>Hoy en tu lista</h3>
              <span>{count} por hacer</span>
            </div>
            {tasks
              .filter(
                (r) =>
                  r.date &&
                  dateKey(r.date, zone) === today &&
                  !isDone(r.status),
              )
              .slice(0, 3)
              .map((r) => (
                <button type="button" key={r.id} onClick={() => onEdit(r)}>
                  <span className="capture-task-box" />
                  <span>{r.title}</span>
                  <ArrowUpRight size={14} />
                </button>
              ))}
            {!count && <p>No hay tareas pendientes para hoy.</p>}
          </section>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </form>
      </div>
      <aside className="overview-rail">
        <MiniCalendar records={records} zone={zone} onEvent={onEdit} />
        <FocusTimer tasks={tasks} />
      </aside>
    </div>
  );
}
