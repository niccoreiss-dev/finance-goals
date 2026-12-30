import type { Metadata } from "next";

import { CloudAccount } from "@/features/settings/cloud-account";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata: Metadata = { title: "Configurações" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <CloudAccount />
      <SettingsView />
    </div>
  );
}
