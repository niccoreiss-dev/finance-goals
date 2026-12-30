"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";

import { useTheme } from "@/providers/app-providers";
import { useLocalProfile } from "@/hooks/use-finance";
import { Button, IconButton } from "@/components/ui/button";
import { Popover, PopoverItem, PopoverLabel } from "@/components/ui/overlay";
import { formatDateLong, greeting, initials } from "@/lib/utils";

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { data: user } = useLocalProfile();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const [now] = useState(() => new Date());

  const firstName = user?.fullName?.split(" ")[0] ?? "investidor";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg)_86%,transparent)] px-4 backdrop-blur-md md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <IconButton label="Abrir menu" className="lg:hidden" onClick={onOpenMobileNav}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </IconButton>
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-[14.5px] font-semibold text-[var(--text-primary)]">
            {greeting(now)}, {firstName.toLowerCase()}
          </p>
          <p className="truncate text-[12px] capitalize text-[var(--text-muted)]">{formatDateLong(now)}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] md:inline-flex">
          Dados locais no dispositivo
        </span>

        <IconButton label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"} onClick={toggleTheme}>
          {theme === "dark" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></svg>
          )}
        </IconButton>

        <NotificationsMenu />

        <Popover
          width={248}
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              aria-label="Menu do perfil"
              className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] py-1 pl-1 pr-2.5 transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-2)] text-[11px] font-semibold text-[var(--text-secondary)]">
                {initials(user?.fullName ?? "FG")}
              </span>
              <span className="hidden max-w-[120px] truncate text-[12.5px] text-[var(--text-secondary)] md:block">
                {user?.fullName ?? "Perfil local"}
              </span>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="text-[var(--text-muted)]"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          )}
        >
          <div className="px-3 py-2.5">
            <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">{user?.fullName ?? "Perfil local"}</p>
            <p className="truncate text-[12px] text-[var(--text-muted)]">Armazenamento local neste navegador</p>
          </div>
          <PopoverLabel>Preferências</PopoverLabel>
          <PopoverItem icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0" /></svg>} onSelect={() => router.push("/profile")}>
            Perfil local
          </PopoverItem>
          <PopoverItem icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="12" cy="12" r="3" /><path d="M12 4v2m0 12v2M4 12h2m12 0h2" /></svg>} onSelect={() => router.push("/settings")}>
            Configurações
          </PopoverItem>
        </Popover>
      </div>
    </header>
  );
}

function NotificationsMenu() {
  const [notes] = useState(() => [
    {
      id: "plan",
      title: "Smart Financial Planner",
      body: "Ajustes de contribuição são recalculados automaticamente conforme seus registros locais.",
    },
    {
      id: "backup",
      title: "Backup do dispositivo",
      body: "Use exportação em JSON nas Configurações para manter uma cópia das suas metas e movimentações.",
    },
  ]);

  const [read, setRead] = useState(() => typeof window !== "undefined" && window.sessionStorage.getItem("fg-notes-read") === "1");

  return (
    <Popover
      width={312}
      trigger={({ toggle }) => (
        <IconButton label="Notificações" onClick={toggle}>
          <span className="relative">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M6 9a6 6 0 1 1 12 0v4l2 3H4l2-3V9Zm4 10a2 2 0 0 0 4 0" /></svg>
            {read ? null : <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 2.4, repeat: Infinity }}
              className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
            />}
          </span>
        </IconButton>
      )}
    >
      <div className="px-3 py-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
        Central de atenção
      </div>
      {notes.map((note) => (
        <div key={note.id} className="border-t border-[var(--border-subtle)] px-3 py-2.5">
          <p className="text-[13px] font-medium text-[var(--text-primary)]">{note.title}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--text-secondary)]">{note.body}</p>
        </div>
      ))}
      <div className="border-t border-[var(--border-subtle)] p-2">
        <Button variant="ghost" size="sm" className="w-full" disabled={read} onClick={() => { window.sessionStorage.setItem("fg-notes-read", "1"); setRead(true); }}>
          {read ? "Lido" : "Marcar como lido"}
        </Button>
      </div>
    </Popover>
  );
}
