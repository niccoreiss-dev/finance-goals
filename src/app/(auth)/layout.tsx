import type { ReactNode } from "react";
import Link from "next/link";

import { AuthProviders } from "@/providers/auth-providers";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--surface)] p-10 lg:flex">
          <div className="grid-lines pointer-events-none absolute inset-0 opacity-[0.35]" aria-hidden />
          <div
            className="pointer-events-none absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full blur-[120px]"
            style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)" }}
            aria-hidden
          />
          <Link href="/login" className="relative flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--accent)] text-[13px] font-bold text-[var(--accent-contrast)]">
              FG
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-semibold tracking-[-0.01em]">Finance Goals</span>
              <span className="mt-1 text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Wealth Suite
              </span>
            </span>
          </Link>

          <div className="relative max-w-md">
            <h2 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)]">
              Transforme objetivos financeiros em planos executáveis.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[var(--text-secondary)]">
              Motor de planejamento determinístico, metas com classificação objetiva de risco e
              projeções patrimoniais calculadas em centavos — sem estimativas aleatórias.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                "Contribuição calculada por renda, prazo ou valor fixo",
                "Depósitos e retiradas como fonte de verdade do saldo",
                "Histórico preservado em cada replanejamento",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[13.5px] text-[var(--text-secondary)]"
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-[12px] text-[var(--text-muted)]">
            Sessões protegidas por cookie httpOnly · Dados isolados por conta
          </p>
        </div>

        <div className="flex items-center justify-center bg-[var(--bg)] px-5 py-10 sm:px-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </div>
    </AuthProviders>
  );
}
