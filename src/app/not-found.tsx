import Link from "next/link";
export default function NotFound() {
  return (
    <main className="error-page">
      <h1>Esta página se perdió entre las hojas</h1>
      <Link href="/">Volver a mi espacio</Link>
    </main>
  );
}
