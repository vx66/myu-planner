"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, LockKeyhole, Save } from "lucide-react";
import { Bootstrap, defaultPreferences } from "@/lib/types";
import { formatDate } from "@/lib/dates";
async function post(path: string, body: unknown) {
  const r = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
export default function Profile({
  boot,
  onRefresh,
  notify,
  settingsOnly,
}: {
  boot: Bootstrap;
  onRefresh: () => Promise<void>;
  notify: (v: string) => void;
  settingsOnly: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const p = { ...defaultPreferences, ...boot.user.settings };
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      await post("profile", {
        name: f.get("name"),
        username: f.get("username"),
        email: f.get("email"),
        avatar: f.get("avatar"),
        bio: f.get("bio"),
        timezone: f.get("timezone"),
        settings: {
          ...p,
          theme: f.get("theme"),
          currency: f.get("currency"),
          accent: f.get("accent"),
          language: "es-CL",
          notifications: f.get("notifications") === "on",
          quietStart: f.get("quietStart"),
          quietEnd: f.get("quietEnd"),
        },
      });
      await onRefresh();
      notify("Tu espacio está actualizado ♡");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="profile-grid">
      <form className="panel profile-form" onSubmit={save}>
        <h2>
          {settingsOnly ? "Preferencias de tu espacio" : "Un poquito sobre ti"}
        </h2>
        <div className="form-grid">
          <label>
            Nombre visible
            <input
              name="name"
              required
              maxLength={80}
              defaultValue={boot.user.name}
            />
          </label>
          <label>
            Nombre de usuario
            <input
              name="username"
              required
              pattern="[a-z0-9_]{3,40}"
              defaultValue={boot.user.username}
            />
          </label>
          <label>
            Correo
            <input
              type="email"
              name="email"
              defaultValue={boot.user.email || ""}
            />
          </label>
          <label>
            URL de avatar HTTPS
            <input
              type="url"
              name="avatar"
              defaultValue={boot.user.avatar || ""}
            />
          </label>
          <label className="full">
            Biografía
            <textarea name="bio" maxLength={500} defaultValue={boot.user.bio} />
          </label>
          <label>
            Zona horaria
            <input
              name="timezone"
              list="timezones"
              required
              defaultValue={boot.user.timezone}
            />
            <datalist id="timezones">
              {[
                "America/Santiago",
                "America/Punta_Arenas",
                "America/Argentina/Buenos_Aires",
                "America/Mexico_City",
                "Europe/Madrid",
                "Asia/Tokyo",
                "UTC",
              ].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </datalist>
          </label>
          <label>
            Tema
            <select name="theme" defaultValue={p.theme}>
              <option value="light">Claro · menta</option>
              <option value="dark">Oscuro · bosque</option>
              <option value="system">Según mi sistema</option>
            </select>
          </label>
          <label>
            Moneda predeterminada
            <select name="currency" defaultValue={p.currency}>
              {["CLP", "USD", "EUR", "JPY"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Color de acento
            <input type="color" name="accent" defaultValue={p.accent} />
          </label>
          <label>
            No molestar desde
            <input name="quietStart" type="time" defaultValue={p.quietStart} />
          </label>
          <label>
            No molestar hasta
            <input name="quietEnd" type="time" defaultValue={p.quietEnd} />
          </label>
        </div>
        <label className="check-label">
          <input
            type="checkbox"
            name="notifications"
            defaultChecked={p.notifications}
          />
          Mostrar recordatorios internos
        </label>
        <p className="footnote">
          Español de Chile · Hora de 24 horas · Semana desde el lunes. Sin
          notificaciones push ni correo.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          <Save size={16} />
          {busy ? "Guardando…" : "Guardar mi perfil"}
        </button>
      </form>
      <div className="profile-right">
        <Password />
        <section className="panel">
          <h2>Sesiones activas</h2>
          <p className="muted">Cierra las sesiones que ya no uses.</p>
          {boot.sessions.map((s) => (
            <div className="session-row" key={s.id}>
              <div>
                <strong>
                  {s.id === boot.user.sessionId ? "Esta sesión" : "Otra sesión"}
                </strong>
                <small>
                  Iniciada {formatDate(s.createdAt, boot.user.timezone)}
                </small>
                <small>
                  Expira {formatDate(s.expiresAt, boot.user.timezone)}
                </small>
              </div>
              <button
                className="icon-btn"
                aria-label="Cerrar esta sesión"
                onClick={async () => {
                  try {
                    await post(`sessions/${s.id}`, {});
                    if (s.id === boot.user.sessionId) router.push("/login");
                    else await onRefresh();
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                <LogOut size={17} />
              </button>
            </div>
          ))}
        </section>
        <section className="panel privacy-note">
          <LockKeyhole />
          <h3>Tu intimidad tiene su lugar</h3>
          <p>
            Las entradas del diario son siempre privadas. Los registros
            compartidos permiten colaborar; solo su propietario puede
            eliminarlos o cambiar su privacidad.
          </p>
        </section>
      </div>
    </div>
  );
}
function Password() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("next") !== f.get("confirm")) {
      setError("Las contraseñas nuevas no coinciden");
      return;
    }
    setBusy(true);
    try {
      await post("password", {
        current: f.get("current"),
        next: f.get("next"),
      });
      router.push("/login");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel" onSubmit={submit}>
      <h2>Cambiar contraseña</h2>
      <p className="muted">Al cambiarla se cerrarán todas tus sesiones.</p>
      <label>
        Contraseña actual
        <input
          name="current"
          type="password"
          required
          autoComplete="current-password"
        />
      </label>
      <label>
        Nueva contraseña
        <input
          name="next"
          type="password"
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
        />
      </label>
      <label>
        Repetir nueva contraseña
        <input
          name="confirm"
          type="password"
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="secondary" disabled={busy}>
        {busy ? "Cambiando…" : "Actualizar contraseña"}
      </button>
    </form>
  );
}
