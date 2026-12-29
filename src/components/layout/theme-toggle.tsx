"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("ascosys-theme", next);
    } catch {
      // The switch still works when browser storage is disabled.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title="Changer de thème"
      className="grid size-10 shrink-0 place-items-center rounded-lg border bg-surface text-foreground hover:bg-surface-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="show-in-light">
        <Moon size={18} aria-hidden />
        <span className="sr-only">Activer le mode sombre</span>
      </span>
      <span className="show-in-dark">
        <Sun size={18} aria-hidden />
        <span className="sr-only">Activer le mode clair</span>
      </span>
    </button>
  );
}
