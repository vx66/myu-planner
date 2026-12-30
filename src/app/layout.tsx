import type { Metadata } from "next";
import "./globals.css";
import "./design-refresh.css";
export const metadata: Metadata = {
  title: "Myu’s Diary",
  description: "Tu pequeño espacio para crear, organizar y soñar.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-CL" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const t=localStorage.getItem('myu-theme')||'light';document.documentElement.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t}catch{}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
