"use client";

import { useEffect, useRef, useState } from "react";
import { cancelReset, changePassword, requestReset, verifyReset } from "@/app/login/recovery-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

async function openLink() {
  const code = new URLSearchParams(location.search).get("code");
  history.replaceState(history.state, "", location.pathname);
  return code ? verifyReset(code) : null;
}

type Recovery = Awaited<ReturnType<typeof openLink>>;

export function PasswordRecovery({ reset, initialEmail, back }: {
  reset: boolean; initialEmail: string; back: () => void;
}) {
  const pending = useRef<Promise<Recovery> | null>(null);
  const [session, setSession] = useState<Recovery>(null);
  const [step, setStep] = useState(reset ? "checking" : "request");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!reset) return;
    let active = true;
    pending.current ??= openLink().catch(() => null);
    pending.current.then(result => {
      if (!active) return;
      setSession(result);
      setStep(result ? "change" : "invalid");
    });
    return () => { active = false; };
  }, [reset]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (step === "request") {
        const status = await requestReset(String(fields.get("email")).trim());
        if (status === "invalid") return setError("Vérifiez votre adresse e-mail.");
        if (status === "offline") throw new Error();
        setStep("sent");
      } else if (step === "change" && session) {
        const password = String(fields.get("password"));
        if (password !== fields.get("confirm")) return setError("Les mots de passe ne correspondent pas.");
        const status = await changePassword(session.id, password, String(fields.get("confirm")));
        if (status === "weak") return setError("Choisissez un mot de passe plus fort et différent de l’ancien.");
        setSession(null);
        setStep(status);
      }
    } catch {
      setError("Service indisponible. Réessayez ou contactez votre administrateur.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-sm">
      <h1 className="text-lg font-semibold">Réinitialisation du mot de passe</h1>
      <div role="status">
        {step === "checking" && "Vérification du lien…"}
        {step === "invalid" && "Lien invalide ou expiré. Demandez un nouveau lien et ouvrez-le dans le même navigateur."}
        {step === "sent" && "Si un compte correspond à cette adresse, vous recevrez un lien par e-mail. Ouvrez-le dans ce même navigateur. Vérifiez aussi vos courriers indésirables."}
        {step === "partial" && "Mot de passe modifié. La déconnexion des autres appareils n’a pas pu être confirmée."}
        {step === "done" && "Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe."}
        {step === "change" && session?.email}
      </div>
      {step === "request" && <div>
        <Label htmlFor="recovery-email">Adresse e-mail</Label>
        <Input id="recovery-email" type="email" name="email" autoComplete="email" defaultValue={initialEmail} required />
      </div>}
      {step === "change" && <>
        <Label htmlFor="new-password">Nouveau mot de passe (12 caractères minimum)</Label>
        <Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={12} required />
        <Label htmlFor="confirm">Confirmer le mot de passe</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
      </>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {(step === "request" || step === "change") && <Button disabled={busy} type="submit" className="w-full">
        {busy ? "Veuillez patienter…" : step === "request" ? "Envoyer le lien" : "Enregistrer le mot de passe"}
      </Button>}
      <button type="button" disabled={busy} onClick={async () => {
        if (session) await cancelReset().catch(() => {});
        back();
      }} className="w-full underline">Retour à la connexion</button>
    </form>
  );
}
