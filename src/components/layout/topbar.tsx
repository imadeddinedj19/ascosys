"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Search, ChevronRight } from "lucide-react";
import { NAV_ITEMS } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { LogoutButton } from "@/components/auth/logout-button";
import { MobileNav } from "./mobile-nav";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export function Topbar() {
  const path = usePathname(),
    router = useRouter();
  const [query, setQuery] = useState("");
  const [index, select] = useState(0);
  const box = useRef<HTMLDialogElement>(null);
  const matches = NAV_ITEMS.filter((i) =>
    clean(i.group + " " + i.label).includes(clean(query.trim())),
  );
  const current = NAV_ITEMS.find(
    (i) => i.href === path || (i.href !== "/" && path.startsWith(i.href + "/")),
  );
  function open() {
    setQuery("");
    select(0);
    box.current?.showModal();
    box.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function visit(href: string) {
    box.current?.close();
    router.push(href);
  }
  return (
    <header className="workspace-top">
      <MobileNav />
      <span className="hidden md:inline text-muted">AscoSys</span>
      <ChevronRight size={13} className="hidden md:block text-muted" />
      <h1 className="truncate font-medium">{current?.label ?? "Ventes"}</h1>
      {!isSupabaseConfigured() && <span className="text-warning">Démo</span>}
      <button
        className="quick-search"
        aria-label="Rechercher une rubrique"
        onClick={open}
      >
        <Search size={16} />
        <span className="hidden lg:inline">Rechercher une rubrique</span>
        <kbd className="hidden lg:inline">Ctrl K</kbd>
      </button>
      <ThemeToggle />
      <LogoutButton />
      <dialog
        ref={box}
        className="search-dialog"
        aria-label="Rechercher une rubrique"
        onClick={(e) => {
          if (e.target === box.current) box.current.close();
        }}
      >
        <div>
          <input
            aria-label="Rubrique"
            placeholder="Rechercher une rubrique…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              select(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches[index])
                visit(matches[index].href);
              if (matches.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                const n =
                  (index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
                  matches.length;
                select(n);
                box.current
                  ?.querySelectorAll("button")
                  [n]?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <div className="max-h-[50dvh] overflow-auto p-2">
            {matches.map(({ icon: Icon, label, href, group }, i) => (
              <button
                key={href}
                data-current={i === index}
                onClick={() => visit(href)}
              >
                <Icon size={16} />
                {label}
                <small className="ml-auto text-muted">{group}</small>
              </button>
            ))}
            {!matches.length && (
              <p className="p-3 text-muted">Aucune rubrique trouvée</p>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}
