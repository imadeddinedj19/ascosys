import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  // Réutilisation brève dans l'onglet lors des allers-retours entre listes.
  experimental: { staleTimes: { dynamic: 10 } },
  // @react-pdf/renderer doit rester en dépendance externe (rendu côté serveur).
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;
