import assert from "node:assert/strict";
import { test } from "node:test";
import { importBackupData, loadSnapshot, updateLocalProfile } from "./finance-state";

const store = new Map<string, string>();
Object.assign(globalThis, { window: { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } } });

test("escritas simultâneas não se sobrescrevem", async () => {
  await Promise.all([updateLocalProfile({ fullName: "Ana" }), updateLocalProfile({ preferredCurrency: "USD" })]);
  const { profile } = await loadSnapshot();
  assert.deepEqual([profile.fullName, profile.preferredCurrency], ["Ana", "USD"]);
});

test("backup inválido é recusado sem alterar os dados", async () => {
  await assert.rejects(importBackupData({}));
  assert.equal((await loadSnapshot()).profile.fullName, "Ana");
});
