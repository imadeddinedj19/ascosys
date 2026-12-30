"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function LogoutButton() {

  // En mode démo, aucune session : on n'affiche pas le bouton.
  if (!isSupabaseConfigured()) return null;

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.replace("/login");
  }

  return (
    <Button aria-label="Déconnexion" variant="ghost" size="sm" onClick={handleLogout}>
      <LogOut className="size-4" />
      <span className="hidden sm:inline">Déconnexion</span>
    </Button>
  );
}
