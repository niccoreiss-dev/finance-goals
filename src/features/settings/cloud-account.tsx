"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

export function CloudAccount() {
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setUser(data.session?.user.email ?? null));
  }, []);

  if (!supabase) return null;
  const auth = supabase.auth;

  async function signIn() {
    const { error } = await auth.signInWithPassword({ email, password });
    if (error) setError("Não foi possível entrar. Confira o e-mail e a senha.");
    else window.location.reload();
  }

  async function signOut() {
    await auth.signOut();
    window.location.reload();
  }

  const field = "rounded-[10px] border border-[var(--border-subtle)] bg-transparent px-3 py-2 text-[14px]";
  return (
    <Card>
      <CardHeader title="Conta na nuvem" description={user ? `Conectado como ${user}` : "Entre para sincronizar seus dados"} />
      <CardBody className="flex flex-wrap items-center gap-2">
        {user ? (
          <Button variant="secondary" onClick={signOut}>Sair</Button>
        ) : (
          <>
            <input className={field} type="email" aria-label="E-mail" placeholder="E-mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className={field} type="password" aria-label="Senha" placeholder="Senha" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button onClick={signIn}>Entrar</Button>
            {error && <p role="alert" className="w-full text-[13px] text-[var(--danger)]">{error}</p>}
          </>
        )}
      </CardBody>
    </Card>
  );
}
