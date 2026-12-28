"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/overlay";

type NavItem = { href: string; label: string; icon: React.ReactNode };
type NavGroup = { label: string; items: NavItem[] };

const icon = (path: string) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {path}
  </svg>
);

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: icon("M4 13h6V4H4v9Zm10 7h6v-9h-6v9ZM4 20h6v-4H4v4ZM14 8h6V4h-6v4Z") }],
  },
  {
    label: "Gestão financeira",
    items: [
      { href: "/goals", label: "Metas", icon: icon("M12 3v9.5m0 0 3.5-3.5M12 12.5 8.5 9M4 17.5 6 20h12l2-2.5") },
      { href: "/transactions", label: "Movimentações", icon: icon("M4 8h13m0 0-3-3m3 3-3 3M20 16H7m0 0 3-3m-3 3 3 3") },
      { href: "/planning", label: "Planejamento", icon: icon("M5 3v18M5 7h9a3 3 0 0 1 0 6H5h11a3 3 0 0 1 0 6H5") },
      { href: "/simulator", label: "Simulador", icon: icon("M4 20h16M7 16V9m5 7V4m5 12v-5") },
    ],
  },
  {
    label: "Analytics",
    items: [
      { href: "/reports", label: "Relatórios", icon: icon("M4 20V10m5 10V4m5 16v-7m5 7V8") },
      { href: "/history", label: "Histórico financeiro", icon: icon("M3 12a9 9 0 1 0 3-6.7M3 4v4h4") },
    ],
  },
  {
    label: "Preferências",
    items: [
      { href: "/settings", label: "Configurações", icon: icon("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 1-.1 1.2l2 1.6-2 3.4-2.4-.8a8 8 0 0 1-2 1.2l-.4 2.5h-4l-.4-2.5a8 8 0 0 1-2-1.2l-2.4.8-2-3.4 2-1.6A8 8 0 0 1 4 12") },
      { href: "/profile", label: "Perfil", icon: icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0") },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  const content = (isMobile: boolean) => (
    <nav className="flex h-full flex-col" aria-label="Navegação principal">
      <div className={cn("flex h-14 items-center gap-2.5 px-4", isMobile && "justify-start")}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--accent)] text-[12.5px] font-bold text-[var(--accent-contrast)]">
          FG
        </span>
        {!collapsed || isMobile ? (
          <span className="flex flex-col leading-none">
            <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Finance Goals
            </span>
            <span className="mt-0.5 text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Wealth Suite
            </span>
          </span>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar px-2 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            {collapsed && !isMobile ? null : (
              <p className="px-3 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)]">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const link = (
                  <Link
                    href={item.href}
                    onClick={onCloseMobile}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] transition-colors duration-150",
                      active
                        ? "bg-[var(--surface-2)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]",
                      collapsed && !isMobile && "justify-center px-0",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="nav-active"
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-[var(--accent)]"
                      />
                    ) : null}
                    <span className={cn(active ? "text-[var(--accent)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")}>
                      {item.icon}
                    </span>
                    {collapsed && !isMobile ? null : <span className="truncate">{item.label}</span>}
                  </Link>
                );

                return (
                  <li key={item.href}>
                    {collapsed && !isMobile ? (
                      <Tooltip content={item.label} side="right">
                        {link}
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {!isMobile ? (
        <div className="border-t border-[var(--border-subtle)] p-2">
          <button
            type="button"
            onClick={onToggle}
            className="flex w-full items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[12.5px] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text-secondary)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} />
            </svg>
            {collapsed ? null : "Recolher menu"}
          </button>
        </div>
      ) : null}
    </nav>
  );

  return (
    <>
      <motion.aside
        animate={{ width: collapsed ? 68 : 248 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface)] lg:block"
      >
        {content(false)}
      </motion.aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-[rgba(4,6,10,0.6)]"
            onClick={onCloseMobile}
          />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-0 h-full w-[264px] border-r border-[var(--border-subtle)] bg-[var(--surface)]"
          >
            {content(true)}
          </motion.aside>
        </div>
      ) : null}
    </>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();
  const items = NAV_GROUPS.flatMap((group) => group.items)
    .filter((item) => ["/dashboard", "/goals", "/transactions", "/planning", "/simulator"].includes(item.href))
    .slice(0, 5);

  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--border-subtle)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] transition-colors",
              active ? "text-[var(--accent)]" : "text-[var(--text-muted)]",
            )}
          >
            {item.icon}
            <span className="truncate">{item.label.split(" ")[0]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
