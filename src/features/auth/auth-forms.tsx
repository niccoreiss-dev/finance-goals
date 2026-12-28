"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { apiFetch, ApiError } from "@/lib/api-client";

function FormShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div>
      <div className="lg:hidden mb-8 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--accent)] text-[13px] font-bold text-[var(--accent-contrast)]">
          FG
        </span>
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Finance Goals</span>
      </div>
      <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)]">
        {title}
      </h1>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">{description}</p>
      <div className="mt-7">{children}</div>
      {footer}
    </div>
  );
}

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-[10px] border border-[color-mix(in_srgb,var(--danger)_32%,transparent)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
    >
      {message}
    </div>
  );
}

/* --------------------------------- login ---------------------------------- */

export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email || !password) {
      setError("Informe e-mail e senha para continuar.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/auth/login", { method: "POST", json: { email, password } });
      toast({ title: "Sessão iniciada", description: "Bem-vindo de volta." });
      router.replace("/dashboard");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError ? submitError.message : "Não foi possível entrar. Tente novamente.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormShell
      title="Acesse sua conta"
      description="Suas metas, planos e movimentações permanecem salvos entre sessões."
      footer={
        <p className="mt-6 text-center text-[13px] text-[var(--text-secondary)]">
          Não tem uma conta?{" "}
          <Link href="/signup" className="font-medium text-[var(--accent)] hover:underline">
            Criar conta
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />
        <Field label="E-mail">
          <Input
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="voce@email.com"
          />
        </Field>
        <Field label="Senha">
          <Input
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <Link href="/forgot-password" className="text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
            Esqueci minha senha
          </Link>
        </div>
        <Button type="submit" loading={loading} fullWidth>
          Entrar
        </Button>
      </form>
    </FormShell>
  );
}

/* --------------------------------- signup --------------------------------- */

export function SignupForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFields({});
    if (fullName.trim().length < 2 || !email.includes("@") || password.length < 8) {
      setError("Preencha todos os campos. A senha precisa ter no mínimo 8 caracteres.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/auth/signup", {
        method: "POST",
        json: { fullName: fullName.trim(), email: email.trim(), password },
      });
      toast({ title: "Conta criada", description: "Sua sessão foi iniciada automaticamente." });
      router.replace("/dashboard");
      router.refresh();
    } catch (submitError) {
      if (submitError instanceof ApiError) {
        setError(submitError.message);
        setFields(submitError.fields ?? {});
      } else {
        setError("Não foi possível criar a conta.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormShell
      title="Crie sua conta"
      description="Comece a planejar suas metas com cálculo determinístico e histórico confiável."
      footer={
        <p className="mt-6 text-center text-[13px] text-[var(--text-secondary)]">
          Já tem conta?{" "}
          <Link href="/login" className="font-medium text-[var(--accent)] hover:underline">
            Entrar
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />
        <Field label="Nome completo" error={fields.fullName}>
          <Input
            value={fullName}
            autoComplete="name"
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Maria Souza"
          />
        </Field>
        <Field label="E-mail" error={fields.email}>
          <Input
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="voce@email.com"
          />
        </Field>
        <Field label="Senha" error={fields.password} hint="Mínimo de 8 caracteres.">
          <Input
            type="password"
            value={password}
            autoComplete="new-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Button type="submit" loading={loading} fullWidth>
          Criar conta
        </Button>
      </form>
    </FormShell>
  );
}

/* ---------------------------- forgot / reset ------------------------------ */

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setResetToken(null);
    setLoading(true);
    try {
      const result = await apiFetch<{ delivered: boolean; resetToken?: string }>(
        "/api/auth/forgot-password",
        { method: "POST", json: { email: email.trim() } },
      );
      if (result.resetToken) setResetToken(result.resetToken);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Falha na solicitação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormShell
      title="Recuperar acesso"
      description="Enviaremos um link de redefinição com validade de 60 minutos."
      footer={
        <p className="mt-6 text-center text-[13px] text-[var(--text-secondary)]">
          <Link href="/login" className="font-medium text-[var(--accent)] hover:underline">
            Voltar para o login
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />
        <Field label="E-mail da conta">
          <Input
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="voce@email.com"
          />
        </Field>
        <Button type="submit" loading={loading} fullWidth>
          Solicitar redefinição
        </Button>
        {resetToken ? (
          <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3.5">
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Ambiente de sandbox sem serviço de e-mail: use o link abaixo para redefinir a senha.
            </p>
            <Link
              href={`/reset-password?token=${resetToken}`}
              className="mt-2 inline-block break-all text-[12.5px] font-medium text-[var(--accent)] hover:underline"
            >
              Redefinir senha agora
            </Link>
          </div>
        ) : null}
      </form>
    </FormShell>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("Link de redefinição inválido. Solicite um novo link.");
      return;
    }
    if (password.length < 8) {
      setError("A senha precisa ter no mínimo 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/auth/reset-password", { method: "POST", json: { token, password } });
      toast({ title: "Senha redefinida", description: "Entre novamente com a nova senha." });
      router.replace("/login");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Falha ao redefinir a senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormShell
      title="Definir nova senha"
      description="Todas as sessões ativas serão encerradas após a redefinição."
      footer={
        <p className="mt-6 text-center text-[13px] text-[var(--text-secondary)]">
          <Link href="/login" className="font-medium text-[var(--accent)] hover:underline">
            Voltar para o login
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />
        <Field label="Nova senha" hint="Mínimo de 8 caracteres.">
          <Input
            type="password"
            value={password}
            autoComplete="new-password"
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Field label="Confirmar senha">
          <Input
            type="password"
            value={confirm}
            autoComplete="new-password"
            onChange={(event) => setConfirm(event.target.value)}
          />
        </Field>
        <Button type="submit" loading={loading} fullWidth>
          Redefinir senha
        </Button>
      </form>
    </FormShell>
  );
}
