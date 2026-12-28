import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Recuperar acesso",
  description: "Solicite um link de redefinição de senha.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
