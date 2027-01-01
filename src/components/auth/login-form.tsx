"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import { PasswordRecovery } from "./password-recovery";

export function LoginForm({ reset = false }: { reset?: boolean }) {
  const [forgot, setForgot] = useState(false);
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (configured && (forgot || reset)) {
    return <PasswordRecovery reset={reset} initialEmail={email} back={() => {
      if (reset) window.location.replace("/login");
      else setForgot(false);
    }} />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const code = (error as { code?: string }).code;
        if (code === "email_not_confirmed") {
          setError("Ce compte n'est pas encore confirmé. Contactez l'administrateur.");
        } else if (code === "invalid_credentials") {
          setError("E-mail ou mot de passe incorrect.");
        } else if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
          setError("Trop de tentatives. Réessayez dans quelques minutes.");
        } else {
          setError(error.message || "Connexion impossible.");
        }
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Connexion impossible. Vérifiez la configuration Supabase.");
    } finally {
      setLoading(false);
    }
  }

  if (!configured) {
    return (
      <div className="rounded-md border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
        <p className="font-medium">Supabase non configuré</p>
        <p className="mt-1 text-warning/80">
          Renseignez vos clés dans <code className="font-mono">.env.local</code> pour activer
          l&apos;authentification. En attendant, vous pouvez explorer l&apos;interface en{" "}
          <Link href="/" className="underline">mode démo</Link>.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="email">Adresse e-mail</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@asco.dz"
        />
      </div>
      <div>
        <Label htmlFor="password">Mot de passe</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Connexion…" : "Se connecter"}
      </Button>
      <button type="button" className="w-full text-sm underline" disabled={loading}
        onClick={() => { setPassword(""); setError(null); setForgot(true); }}>
        Mot de passe oublié ?
      </button>
    </form>
  );
}
