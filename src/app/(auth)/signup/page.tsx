import type { Metadata } from "next";

import { SignupForm } from "@/features/auth/signup-form";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta Finance Goals e comece a planejar.",
};

export default async function SignupPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return <SignupForm />;
}
