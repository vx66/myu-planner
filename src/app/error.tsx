"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <h1>No pudimos abrir tu diario</h1>
      <p>Revisa la conexión con la base de datos y vuelve a intentarlo.</p>
      <button onClick={reset}>Reintentar</button>
    </main>
  );
}
