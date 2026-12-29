import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AscoSys — Gestion commerciale ATG",
  description: "CRM et facturation pour ASCO Trading Group",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html suppressHydrationWarning lang="fr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const saved = localStorage.getItem("ascosys-theme");
            document.documentElement.dataset.theme = saved === "light" || saved === "dark"
              ? saved : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
          } catch {}
        ` }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
