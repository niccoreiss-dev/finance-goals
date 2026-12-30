"use client";

import { useEffect, useState } from "react";

import { FinanceGoalsWordmark } from "@/components/branding/finance-logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(supabase ? null : true);
  const [recovery, setRecovery] = useState(false);
  const [mode, setMode] = useState<"entrar" | "criar" | "recuperar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    setRecovery(new URLSearchParams(window.location.search).has("nova-senha"));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);

  if (signedIn === null) return <div className="min-h-screen bg-[var(--bg)]" />;
  if (signedIn && !recovery) return <>{children}</>;
  const reset = signedIn && recovery;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const auth = supabase!.auth;
    const origin = window.location.origin;
    setBusy(true);
    setMessage("");
    if (reset) {
      const { error } = await auth.updateUser({ password });
      if (error) setMessage("Não foi possível salvar. Tente outra senha.");
      else window.location.replace("/dashboard");
    } else if (mode === "criar") {
      const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/settings` } });
      if (error) setMessage("Não foi possível criar a conta. Confira os dados ou tente mais tarde.");
      else if (!data.session) setMessage("Confira seu e-mail para confirmar a conta.");
    } else if (mode === "recuperar") {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${origin}/settings?nova-senha=1` });
      setMessage(error ? "Não foi possível enviar o e-mail. Tente mais tarde." : "Se a conta existir, você receberá um link.");
    } else {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) setMessage("Não foi possível entrar. Confira e-mail, senha e confirmação da conta.");
    }
    setBusy(false);
  }

  const title = reset ? "Criar nova senha" : mode === "criar" ? "Criar conta" : mode === "recuperar" ? "Recuperar senha" : "Entrar";
  const field = "w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-3 text-[16px]";
  const link = "py-2 text-[14px] text-[var(--text-secondary)] underline";
  const go = (next: typeof mode) => { setMode(next); setMessage(""); };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3">
        <FinanceGoalsWordmark />
        <h1 className="pt-4 text-[24px] font-semibold">{title}</h1>
        {!reset && <input className={field} type="email" required autoComplete="email" aria-label="E-mail" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />}
        {(reset || mode !== "recuperar") && <input className={field} type="password" required minLength={mode === "entrar" && !reset ? undefined : 8} autoComplete={mode === "entrar" && !reset ? "current-password" : "new-password"} aria-label="Senha" placeholder={mode === "entrar" && !reset ? "Senha" : "Senha (8 ou mais caracteres)"} value={password} onChange={(e) => setPassword(e.target.value)} />}
        <Button type="submit" loading={busy} className="w-full">{mode === "recuperar" && !reset ? "Enviar link" : reset ? "Salvar senha" : title}</Button>
        {message && <p role="status" className="text-[14px]">{message}</p>}
        {!reset && (
          <div className="flex justify-between gap-3">
            <button type="button" className={link} onClick={() => go(mode === "entrar" ? "criar" : "entrar")}>{mode === "entrar" ? "Criar conta" : "Já tenho conta"}</button>
            {mode === "entrar" && <button type="button" className={link} onClick={() => go("recuperar")}>Esqueci a senha</button>}
          </div>
        )}
      </form>
    </main>
  );
}
