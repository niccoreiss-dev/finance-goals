import type { Metadata } from "next";

import { TransactionsView } from "@/features/transactions/transactions-view";

export const metadata: Metadata = { title: "Movimentações" };

export default function TransactionsPage() {
  return <TransactionsView />;
}
