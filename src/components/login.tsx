"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Leaf, ArrowRight } from "lucide-react";
export default function Login() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: f.get("username"),
          password: f.get("password"),
          remember: f.get("remember") === "on",
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      router.push("/");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <div className="login-art">
        <span className="eyebrow">MYU’S DIARY · SAVE FILE</span>
        <h1>
          Tu base,
          <br />
          entre episodios.
        </h1>
        <p>
          Cosplay, streams
          <br />y alguna side quest.
        </p>
      </div>
      <div className="login-form">
        <div className="brand">
          <Leaf />
          Myu’s Diary<span>✧</span>
        </div>
        <h2>¿Continuamos la partida?</h2>
        <p className="muted">Inicia sesión para retomar tus planes.</p>
        <form onSubmit={submit}>
          <label>
            Nombre de usuario
            <input
              name="username"
              autoComplete="username"
              required
              maxLength={40}
            />
          </label>
          <label>
            Contraseña
            <div className="password-field">
              <input
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                required
                maxLength={72}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={
                  visible ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <label className="check-label">
            <input name="remember" type="checkbox" /> Recordar mi sesión durante
            30 días
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Abriendo tu diario…" : "Entrar a mi espacio"}
            <ArrowRight size={17} />
          </button>
        </form>
        <p className="footnote">Espacio privado · Sin registro público</p>
        <p className="footnote">
          ¿Olvidaste tu contraseña? Contacta a quien administra tu instalación
          para restablecerla mediante el procedimiento documentado.
        </p>
      </div>
    </main>
  );
}
