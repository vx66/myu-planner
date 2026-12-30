"use client";
import { useEffect, useRef, useState } from "react";
import { X, Plus, Trash2, LockKeyhole, Users } from "lucide-react";
import { modules } from "@/lib/modules";
import { Item, Bootstrap } from "@/lib/types";
import { fromZonedInput, toZonedInput } from "@/lib/dates";
export type Draft = Partial<Item> & { module: string; chooseModule?: boolean };
export default function Editor({
  draft,
  boot,
  onClose,
  onSave,
  onNavigate,
}: {
  draft: Draft;
  boot: Bootstrap;
  onClose: () => void;
  onSave: (body: unknown) => Promise<void>;
  onNavigate: (item: Item) => void;
}) {
  const [moduleKey, setModuleKey] = useState(draft.module);
  const m = modules[moduleKey];
  const [categoryId, setCategoryId] = useState(draft.categoryId || "");
  const categoryTab = boot.categories.find(
    (c) => c.id === categoryId,
  )?.linkedModule;
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [shared, setShared] = useState(draft.shared || false);
  const [checks, setChecks] = useState(draft.checklist || []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(String(draft.data?.message || ""));
  const [auto, setAuto] = useState(false);
  const [dirty, setDirty] = useState(false);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const related = boot.records.filter(
    (r) =>
      r.id !== draft.id &&
      (r.outgoing.some((l) => l.targetId === draft.id) ||
        r.incoming.some((l) => l.sourceId === draft.id)),
  );
  const duplicates =
    moduleKey === "contacts"
      ? boot.records.filter(
          (r) =>
            r.module === "contacts" &&
            r.id !== draft.id &&
            (r.title.toLowerCase() === (draft.title || "").toLowerCase() ||
              (!!draft.data?.email && r.data.email === draft.data.email)),
        )
      : [];
  useEffect(() => {
    dialog.current?.showModal();
    return () => {
      if (autoRef.current) clearTimeout(autoRef.current);
    };
  }, []);
  async function save(form: HTMLFormElement, close = true) {
    setBusy(true);
    setError("");
    try {
      const f = new FormData(form);
      const data: Record<string, unknown> = {};
      for (const field of m.fields)
        data[field.key] = String(f.get(`data.${field.key}`) || "");
      if (moduleKey === "habits" && draft.data?.completedDates)
        data.completedDates = draft.data.completedDates;
      await onSave({
        id: draft.id,
        module: moduleKey,
        title: f.get("title"),
        description: f.get("description"),
        status: f.get("status"),
        priority: f.get("priority"),
        date: fromZonedInput(String(f.get("date") || ""), boot.user.timezone),
        endDate: fromZonedInput(
          String(f.get("endDate") || ""),
          boot.user.timezone,
        ),
        categoryId: f.get("categoryId") || null,
        shared: m.private ? false : shared,
        favorite: f.get("favorite") === "on",
        data,
        checklist: checks.map((c) => ({ title: c.title, done: c.done })),
        version: draft.version,
      });
      setDirty(false);
      if (close) onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function changed() {
    setDirty(true);
    if (auto && draft.id && moduleKey === "diary") {
      if (autoRef.current) clearTimeout(autoRef.current);
      autoRef.current = setTimeout(() => {
        if (formRef.current?.reportValidity())
          void save(formRef.current, false);
      }, 2500);
    }
  }
  function close() {
    if (!dirty || confirm("¿Cerrar sin guardar los cambios?")) onClose();
  }
  const refModule: Record<string, string> = {
    contactId: "contacts",
    projectId: "projects",
    goalId: "goals",
    setId: "sets",
    rewardId: "rewards",
  };
  return (
    <dialog
      ref={dialog}
      className="editor"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="editor-title"
    >
      <form
        ref={formRef}
        onChange={changed}
        onSubmit={(e) => {
          e.preventDefault();
          void save(e.currentTarget);
        }}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">TU ESPACIO CREATIVO</span>
            <h2 id="editor-title">
              {draft.id ? "Editar" : "Nueva"} {m.singular}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={close}
            aria-label="Cerrar"
          >
            <X />
          </button>
        </div>
        {!draft.id && draft.chooseModule && (
          <label>
            Tipo de actividad
            <select
              value={moduleKey}
              onChange={(e) => setModuleKey(e.target.value)}
            >
              {Object.entries(modules)
                .filter(([, m]) => m.calendar)
                .map(([key, m]) => (
                  <option key={key} value={key}>
                    {m.label}
                  </option>
                ))}
            </select>
            <small>
              El calendario muestra todos los tipos. Elige una sesión para usar
              sus campos específicos.
            </small>
          </label>
        )}
        <label>
          Título
          <input
            name="title"
            autoFocus
            required
            maxLength={200}
            defaultValue={draft.title || ""}
            placeholder={`Ponle nombre a tu ${m.singular}`}
          />
        </label>
        <div className="form-grid">
          <label>
            Estado
            <select
              key={moduleKey}
              name="status"
              defaultValue={
                draft.status && m.states.includes(draft.status)
                  ? draft.status
                  : m.states[0]
              }
            >
              {m.states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Prioridad
            <select name="priority" defaultValue={draft.priority || "Normal"}>
              {["Baja", "Normal", "Alta", "Urgente"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Inicio / fecha límite
            <input
              type="datetime-local"
              name="date"
              defaultValue={toZonedInput(
                draft.date || null,
                boot.user.timezone,
              )}
            />
          </label>
          <label>
            Término
            <input
              type="datetime-local"
              name="endDate"
              defaultValue={toZonedInput(
                draft.endDate || null,
                boot.user.timezone,
              )}
            />
          </label>
        </div>
        <p className="footnote">Horarios en {boot.user.timezone}</p>
        <label>
          Categoría
          <select
            name="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Sin categoría</option>
            {boot.categories
              .filter(
                (c) =>
                  (!c.archived || c.id === draft.categoryId) &&
                  (!shared || c.shared),
              )
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        {categoryTab &&
          modules[categoryTab] &&
          ["tasks", "events"].includes(moduleKey) && (
            <p className="category-destination">
              También aparecerá en {modules[categoryTab].label}, como tarea o
              actividad relacionada.
            </p>
          )}
        <label>
          {moduleKey === "diary"
            ? "Tu entrada · texto o Markdown"
            : "Descripción y notas"}
          <textarea
            name="description"
            rows={moduleKey === "diary" ? 10 : 4}
            maxLength={50000}
            defaultValue={draft.description || ""}
            placeholder="Deja aquí tus ideas…"
          />
        </label>
        <div className="form-grid">
          {m.fields.map((field) => {
            const fieldOptions =
              field.options ||
              boot.records
                .filter(
                  (r) =>
                    r.module === refModule[field.key] && (!shared || r.shared),
                )
                .map((r) => ({ id: r.id, title: r.title }));
            return (
              <label
                key={field.key}
                className={field.type === "textarea" ? "full" : ""}
              >
                {field.label}
                {field.type === "textarea" ? (
                  <textarea
                    name={`data.${field.key}`}
                    rows={4}
                    value={field.key === "message" ? message : undefined}
                    onChange={
                      field.key === "message"
                        ? (e) => setMessage(e.target.value)
                        : undefined
                    }
                    defaultValue={
                      field.key === "message"
                        ? undefined
                        : String(draft.data?.[field.key] || "")
                    }
                  />
                ) : field.type === "select" ? (
                  <select
                    name={`data.${field.key}`}
                    defaultValue={String(
                      draft.data?.[field.key] ||
                        (field.key === "currency" ? "CLP" : ""),
                    )}
                  >
                    <option value="">Seleccionar</option>
                    {fieldOptions.map((o) =>
                      typeof o === "string" ? (
                        <option key={o}>{o}</option>
                      ) : (
                        <option value={o.id} key={o.id}>
                          {o.title}
                        </option>
                      ),
                    )}
                  </select>
                ) : (
                  <input
                    name={`data.${field.key}`}
                    type={field.type || "text"}
                    min={field.type === "number" ? 0 : undefined}
                    step={field.type === "number" ? "0.01" : undefined}
                    defaultValue={String(draft.data?.[field.key] || "")}
                  />
                )}
              </label>
            );
          })}
        </div>
        {moduleKey === "thanks" && (
          <label>
            Aplicar plantilla (previsualiza antes de copiar)
            <select
              defaultValue=""
              onChange={(e) => {
                const t = boot.records.find((r) => r.id === e.target.value);
                if (!t) return;
                const select = formRef.current?.elements.namedItem(
                  "data.contactId",
                ) as HTMLSelectElement;
                const person = boot.records.find((r) => r.id === select?.value);
                setMessage(
                  String(t.data.message || "")
                    .replaceAll("{nombre}", person?.title || "")
                    .replaceAll("{regalo}", draft.title || "")
                    .replaceAll("{donacion}", "tu apoyo")
                    .replaceAll("{meta}", "")
                    .replaceAll("{recompensa}", "")
                    .replaceAll("{cosplay}", ""),
                );
                setDirty(true);
              }}
            >
              <option value="">Seleccionar plantilla</option>
              {boot.records
                .filter((r) => r.module === "templates")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        <section className="check-editor">
          <div className="section-title">
            <h3>Checklist</h3>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setChecks([...checks, { title: "", done: false }]);
                setDirty(true);
              }}
            >
              <Plus size={15} />
              Agregar
            </button>
          </div>
          {checks.map((c, i) => (
            <div className="check-edit" key={i}>
              <input
                type="checkbox"
                checked={c.done}
                onChange={(e) => {
                  setChecks(
                    checks.map((x, n) =>
                      n === i ? { ...x, done: e.target.checked } : x,
                    ),
                  );
                  setDirty(true);
                }}
                aria-label={`Completar ${c.title}`}
              />
              <input
                required
                placeholder="Añadir paso al checklist"
                value={c.title}
                onChange={(e) => {
                  setChecks(
                    checks.map((x, n) =>
                      n === i ? { ...x, title: e.target.value } : x,
                    ),
                  );
                  setDirty(true);
                }}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label="Eliminar paso"
                onClick={() => {
                  setChecks(checks.filter((_, n) => n !== i));
                  setDirty(true);
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </section>
        <div className="privacy-box">
          {m.private ? (
            <>
              <LockKeyhole size={18} />
              <div>
                <strong>Solo para ti</strong>
                <small>Tu diario nunca se comparte con el otro usuario.</small>
              </div>
            </>
          ) : (
            <>
              <Users size={18} />
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={shared}
                  disabled={!!draft.ownerId && draft.ownerId !== boot.user.id}
                  onChange={(e) => setShared(e.target.checked)}
                />
                Compartir con ambos usuarios
              </label>
            </>
          )}
        </div>
        {duplicates.length > 0 && (
          <p className="form-error">
            Hay contactos con el mismo nombre o correo. Revisa posibles
            duplicados antes de guardar.
          </p>
        )}
        {related.length > 0 && (
          <section className="related-records">
            <h3>Historial y registros relacionados</h3>
            {related.map((r) => (
              <button
                type="button"
                className="related-row"
                key={r.id}
                onClick={() => {
                  if (
                    !dirty ||
                    confirm(
                      "¿Abrir el registro relacionado sin guardar estos cambios?",
                    )
                  )
                    onNavigate(r);
                }}
              >
                <span>
                  {r.title}
                  <small>{modules[r.module].label}</small>
                </span>
                <span className="status-pill">{r.status}</span>
              </button>
            ))}
          </section>
        )}
        <label className="check-label">
          <input
            type="checkbox"
            name="favorite"
            defaultChecked={draft.favorite}
          />
          Marcar como favorito
        </label>
        {moduleKey === "diary" && draft.id && (
          <label className="check-label">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Autoguardado tras 2,5 segundos{" "}
            {busy ? "· Guardando…" : !dirty ? "· Guardado" : ""}
          </label>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancelar
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
