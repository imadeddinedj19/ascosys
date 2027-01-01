import { LoginShell } from "@/components/auth/login-shell";

export const metadata = { title: "Réinitialisation · AscoSys", referrer: "no-referrer", robots: { index: false } };

export default function ResetPage() {
  return <LoginShell reset />;
}
