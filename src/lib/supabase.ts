import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** null enquanto as variáveis não existirem: o app segue 100% local. */
export const supabase = url && key ? createClient(url, key) : null;

const TABLE = "finance_snapshots";
let revision = 0;

export async function currentUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function readRemote(userId: string) {
  const { data, error } = await supabase!.from(TABLE).select("data, revision").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Não foi possível carregar os dados da nuvem: ${error.message}`);
  revision = data?.revision ?? 0;
  return data?.data ?? null;
}

/** Só grava se ninguém alterou a linha desde a última leitura. */
export async function writeRemote(userId: string, snapshot: unknown) {
  const table = supabase!.from(TABLE);
  const { data, error } = revision === 0
    ? await table.insert({ user_id: userId, data: snapshot }).select("revision")
    : await table
        .update({ data: snapshot, revision: revision + 1, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("revision", revision)
        .select("revision");
  if (error || !data?.length) throw new Error("Não foi possível salvar na nuvem. Recarregue a página e tente de novo.");
  revision = data[0].revision;
}
