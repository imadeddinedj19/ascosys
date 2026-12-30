"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef } from "react";
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Folder,
  BriefcaseBusiness,
  Factory,
  Wallet,
  LayoutDashboard,
  Settings2,
} from "lucide-react";
import { Brand } from "./brand";
import { NAV_ITEMS } from "./nav";

const groups = Array.from(new Set(NAV_ITEMS.map((item) => item.group)));
const symbols = [
  LayoutDashboard,
  Folder,
  BriefcaseBusiness,
  Factory,
  Wallet,
  Settings2,
];
const inks = ["#536eed", "#ef892e", "#18ad90", "#dd598c", "#5089df", "#9167d5"];
export function Sidebar() {
  const path = usePathname();
  const current =
    NAV_ITEMS.find(
      (item) =>
        item.href === path ||
        (item.href !== "/" && path.startsWith(item.href + "/")),
    )?.href ?? (path.startsWith("/ventes") ? "/factures" : "");
  const [folded, fold] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const panel = useRef<HTMLElement>(null);
  function jump(group: string) {
    fold(false);
    setClosed((prev) => prev.filter((x) => x !== group));
    requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLButtonElement>(
        '[data-section="' + group + '"]',
      );
      target?.focus({ preventScroll: true });
      if (target) {
        const scroll = target.closest(".drawer-body");
        if (scroll)
          scroll.scrollTo({
            top:
              target.getBoundingClientRect().top -
              scroll.getBoundingClientRect().top +
              scroll.scrollTop -
              10,
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
      }
    });
  }
  return (
    <>
      <aside className="rail" aria-label="Raccourcis">
        <Link href="/" aria-label="Accueil AscoSys">
          <Brand compact />
        </Link>
        {groups.map((group, i) => {
          const first = NAV_ITEMS.find((item) => item.group === group)!;
          const Icon = symbols[i] ?? Folder;
          const active = NAV_ITEMS.some(
            (item) => item.group === group && item.href === current,
          );
          return (
            <Link
              key={group}
              href={first.href}
              prefetch={false}
              aria-current={path === first.href ? "page" : undefined}
              aria-label={group}
              data-tip={group + " · " + first.label}
              data-active={active}
              onNavigate={() => jump(group)}
            >
              <Icon size={18} />
            </Link>
          );
        })}
        <button
          className="mt-auto"
          aria-expanded={!folded}
          aria-label={
            folded ? "Afficher la navigation" : "Masquer la navigation"
          }
          data-tip={folded ? "Afficher la navigation" : "Masquer la navigation"}
          onClick={() => fold(!folded)}
        >
          {folded ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </aside>
      <aside className="drawer" data-folded={folded} inert={folded} ref={panel}>
        <div className="drawer-body">
          <div className="flex items-center justify-between mb-3 pl-1">
            <strong className="font-semibold text-[15px]">
              Espace de travail
            </strong>
            <button
              aria-label="Réduire le panneau"
              title="Réduire le panneau"
              onClick={() => fold(true)}
              className="p-1 text-muted hover:text-foreground"
            >
              <PanelLeftClose size={16} />
            </button>
          </div>
          <Link
            className="create-entry"
            href="/ventes/nouveau?type=facture"
            prefetch={false}
          >
            <Plus size={16} />
            Nouvelle facture
          </Link>
          <nav aria-label="Rubriques">
            {groups.map((group) => {
              const expanded = !closed.includes(group);
              return (
                <section key={group}>
                  <button
                    data-section={group}
                    aria-expanded={expanded}
                    className="section-toggle"
                    onClick={() =>
                      setClosed((old) =>
                        expanded
                          ? [...old, group]
                          : old.filter((g) => g !== group),
                      )
                    }
                  >
                    {group}
                    <ChevronDown size={14} />
                  </button>
                  <div className="tree" data-open={expanded} inert={!expanded}>
                    <div>
                      {NAV_ITEMS.filter((i) => i.group === group).map(
                        ({ label, href, icon: Icon }, index) => (
                          <Link
                            key={href}
                            href={href}
                            prefetch={false}
                            aria-current={href === current ? "page" : undefined}
                          >
                            <Icon
                              size={16}
                              color={
                                group === "Général" || group === "Système"
                                  ? "currentColor"
                                  : inks[index % inks.length]
                              }
                              strokeWidth={2.2}
                            />
                            {label}
                          </Link>
                        ),
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}
