"use client";
import { useState } from "react";
import { Bootstrap, Category } from "@/lib/types";
import { Plus, Pencil, Archive } from "lucide-react";
import {
  linkedCategoryModules,
  inferCategoryModule,
} from "@/lib/category-modules";
import { modules } from "@/lib/modules";
export default function CategoryManager({
  boot,
  onRefresh,
  notify,
}: {
  boot: Bootstrap;
  onRefresh: () => Promise<void>;
  notify: (v: string) => void;
}) {
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [busy, setBusy] = useState(false);
  async function post(body: unknown) {
    const r = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    await onRefresh();
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      await post({
        id: editing?.id,
        name: f.get("name"),
        color: f.get("color"),
        icon: f.get("icon"),
        shared: f.get("shared") === "on",
        archived: editing?.archived || false,
        position: Number(f.get("position") || 0),
        linkedModule: f.get("linkedModule") || null,
      });
      setEditing(null);
      notify("Categoría guardada");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel category-manager">
      <div className="section-title">
        <div>
          <h2>Categorías de tu mundo</h2>
          <p className="muted">
            Colores consistentes en todos los módulos. Archivar conserva el
            historial.
          </p>
        </div>
        <button className="secondary" onClick={() => setEditing({})}>
          <Plus size={16} />
          Nueva categoría
        </button>
      </div>
      {editing && (
        <form className="category-form" onSubmit={save}>
          <label>
            Nombre
            <input name="name" required defaultValue={editing.name || ""} />
          </label>
          <label>
            Color HEX
            <input
              name="color"
              required
              pattern="#[0-9a-fA-F]{6}"
              defaultValue={editing.color || "#A8E6CF"}
            />
          </label>
          <label>
            Icono
            <select name="icon" defaultValue={editing.icon || "leaf"}>
              {[
                "leaf",
                "heart",
                "star",
                "camera",
                "calendar",
                "gift",
                "book",
                "video",
              ].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          <label>
            Orden
            <input
              type="number"
              name="position"
              min={0}
              defaultValue={editing.position || 0}
            />
          </label>
          <label>
            Pestaña vinculada
            <select
              name="linkedModule"
              defaultValue={
                editing.linkedModule === undefined
                  ? (inferCategoryModule(editing.name || "") ?? "")
                  : (editing.linkedModule ?? "")
              }
            >
              <option value="">Solo categoría</option>
              {linkedCategoryModules.map((key) => (
                <option key={key} value={key}>
                  {modules[key].label}
                </option>
              ))}
            </select>
          </label>
          <label className="check-label">
            <input
              name="shared"
              type="checkbox"
              defaultChecked={editing.shared}
            />
            Compartida
          </label>
          <button className="primary" disabled={busy}>
            Guardar
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setEditing(null)}
          >
            Cancelar
          </button>
        </form>
      )}
      <div className="categories-grid">
        {boot.categories.map((c) => (
          <div
            key={c.id}
            className={`category-row ${c.archived ? "archived" : ""}`}
          >
            <span style={{ background: c.color }} />
            <div>
              <strong>{c.name}</strong>
              <small>
                {c.shared ? "Compartida" : "Privada"}
                {c.archived ? " · Archivada" : ""}
                {c.linkedModule && modules[c.linkedModule]
                  ? ` · ${modules[c.linkedModule].label}`
                  : ""}
              </small>
            </div>
            {c.ownerId === boot.user.id && (
              <>
                <button
                  className="icon-btn"
                  aria-label={`Editar ${c.name}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="icon-btn"
                  aria-label={
                    c.archived ? "Reactivar categoría" : "Archivar categoría"
                  }
                  onClick={async () => {
                    try {
                      await post({ ...c, archived: !c.archived });
                      notify(
                        c.archived
                          ? "Categoría reactivada"
                          : "Categoría archivada",
                      );
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  <Archive size={15} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
