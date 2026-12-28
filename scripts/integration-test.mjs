#!/usr/bin/env node
/**
 * Integration test — exercises the full authenticated flow against a running
 * server: signup, financial profile, goal creation, planner, transactions,
 * overview, reports, and cross-account isolation.
 *
 * Usage: node scripts/integration-test.mjs [baseUrl]
 */
import assert from "node:assert/strict";

const BASE = process.argv[2] ?? "http://127.0.0.1:3000";

const results = { pass: 0, fail: 0 };
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      results.pass += 1;
      console.log(`ok - ${name}`);
    })
    .catch((error) => {
      results.fail += 1;
      console.error(`not ok - ${name}\n  ${error.message}`);
    });
}

const jars = new Map();
async function call(jarKey, path, init = {}) {
  const headers = { ...(init.headers ?? {}) };
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    init = { ...init, body: JSON.stringify(init.json) };
    delete init.json;
  }
  const cookie = jars.get(jarKey);
  if (cookie) headers.Cookie = cookie;

  const response = await fetch(`${BASE}${path}`, { ...init, headers });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  if (setCookie.length) jars.set(jarKey, setCookie.map((c) => c.split(";")[0]).join("; "));
  let body = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { status: response.status, body };
}

const stamp = Date.now();
const userA = { fullName: "Ana Ribeiro", email: `ana.${stamp}@test.dev`, password: "senha-muito-segura" };
const userB = { fullName: "Bruno Lima", email: `bruno.${stamp}@test.dev`, password: "outra-senha-segura" };

let goalId;

await check("health endpoint responds", async () => {
  const res = await call("anon", "/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
});

await check("signup creates session and profile", async () => {
  const res = await call("a", "/api/auth/signup", { method: "POST", json: userA });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, userA.email);
  assert.ok(jars.get("a"), "session cookie missing");
});

await check("session endpoint returns the current user", async () => {
  const res = await call("a", "/api/auth/session");
  assert.equal(res.status, 200);
  assert.equal(res.body.user.fullName, userA.fullName);
});

await check("duplicate signup is rejected", async () => {
  const res = await call("anon", "/api/auth/signup", { method: "POST", json: userA });
  assert.equal(res.status, 409);
});

await check("financial profile is persisted", async () => {
  const res = await call("a", "/api/financial-profile", {
    method: "PUT",
    json: {
      monthlyIncome: "8.000,00",
      fixedExpenses: "3.000,00",
      variableExpenses: "1.500,00",
      otherObligations: "500,00",
      savingsAllocationPct: 30,
      monthlySavings: 0,
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.profile.monthlyIncome, 800000);
  assert.equal(res.body.profile.fixedExpenses, 300000);
});

await check("goal creation stores cents exactly", async () => {
  const res = await call("a", "/api/goals", {
    method: "POST",
    json: {
      name: "Reserva de emergência",
      description: "6 meses de despesas fixas",
      targetAmount: "20.000,00",
      initialAmount: "1.000,00",
      category: "emergency_reserve",
      priority: 1,
      targetDate: "2027-06-15",
    },
  });
  assert.equal(res.status, 201);
  goalId = res.body.goal.id;
  assert.equal(res.body.goal.targetAmount, 2000000);
  assert.equal(res.body.goal.initialAmount, 100000);
  assert.equal(res.body.goal.metrics.balance, 100000);
});

await check("invalid goal values are rejected with field errors", async () => {
  const res = await call("a", "/api/goals", {
    method: "POST",
    json: { name: "x", targetAmount: "0", category: "travel" },
  });
  assert.equal(res.status, 422);
  assert.ok(res.body.fields, "expected field-level errors");
});

await check("income-based planner computes availability", async () => {
  const res = await call("a", "/api/plans", {
    method: "POST",
    json: {
      goalId,
      planningMode: "income_based",
      allocationPct: 30,
      targetDate: "2027-06-15",
    },
  });
  assert.equal(res.status, 200);
  const plan = res.body.plan;
  assert.equal(plan.availability, 300000);
  assert.equal(plan.savingsCapacity, 90000);
  assert.equal(plan.monthly, 90000);
  assert.ok(plan.requiredMonthly > 0);
  assert.equal(plan.feasible, false);
  assert.ok(plan.projection.length > 10);
});

await check("planner rejects expenses above income", async () => {
  await call("a", "/api/financial-profile", {
    method: "PUT",
    json: {
      monthlyIncome: "2.000,00",
      fixedExpenses: "2.500,00",
      variableExpenses: 0,
      otherObligations: 0,
      savingsAllocationPct: 20,
      monthlySavings: 0,
    },
  });
  const res = await call("a", "/api/plans", {
    method: "POST",
    json: { goalId, planningMode: "income_based", allocationPct: 20 },
  });
  assert.equal(res.status, 422);
  // restore the valid profile
  await call("a", "/api/financial-profile", {
    method: "PUT",
    json: {
      monthlyIncome: "8.000,00",
      fixedExpenses: "3.000,00",
      variableExpenses: "1.500,00",
      otherObligations: "500,00",
      savingsAllocationPct: 30,
      monthlySavings: 0,
    },
  });
});

await check("deadline-based planner returns the required contribution", async () => {
  const res = await call("a", "/api/plans", {
    method: "POST",
    json: { goalId, planningMode: "deadline_based", targetDate: "2027-06-15" },
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.plan.monthly > 90000);
  assert.equal(res.body.plan.completionDate !== null, true);
});

await check("fixed-contribution planner returns weekly and daily equivalents", async () => {
  const res = await call("a", "/api/plans", {
    method: "POST",
    json: { goalId, planningMode: "fixed_contribution", monthlyContribution: "1.500,00" },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan.monthly, 150000);
  assert.ok(res.body.plan.weekly > 30000);
  assert.ok(res.body.plan.daily > 4000);
});

await check("persisting a plan stores the strategy", async () => {
  const res = await call("a", `/api/plans?persist=1`, {
    method: "POST",
    json: {
      goalId,
      planningMode: "deadline_based",
      targetDate: "2027-06-15",
      reason: "Integração",
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.persisted, true);

  const goals = await call("a", "/api/goals");
  const goal = goals.body.items.find((item) => item.id === goalId);
  assert.ok(goal.plan, "plan missing on goal");
  assert.ok(goal.plan.monthlyContribution > 0);
  assert.equal(goal.plan.revisions.length, 1);
});

await check("deposit updates the goal balance", async () => {
  const res = await call("a", "/api/transactions", {
    method: "POST",
    json: {
      goalId,
      type: "deposit",
      amount: "1.250,50",
      description: "Aporte mensal",
      transactionDate: new Date().toISOString().slice(0, 10),
      idempotencyKey: `integration-${stamp}`,
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.duplicate, false);
  assert.equal(res.body.transaction.amount, 125050);

  const goals = await call("a", "/api/goals");
  const goal = goals.body.items.find((item) => item.id === goalId);
  assert.equal(goal.metrics.balance, 225050);
});

await check("idempotency key prevents duplicated deposits", async () => {
  const res = await call("a", "/api/transactions", {
    method: "POST",
    json: {
      goalId,
      type: "deposit",
      amount: "1.250,50",
      description: "Aporte mensal duplicado",
      transactionDate: new Date().toISOString().slice(0, 10),
      idempotencyKey: `integration-${stamp}`,
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.duplicate, true);
  const goals = await call("a", "/api/goals");
  const goal = goals.body.items.find((item) => item.id === goalId);
  assert.equal(goal.metrics.balance, 225050);
});

await check("withdrawal above balance is blocked", async () => {
  const res = await call("a", "/api/transactions", {
    method: "POST",
    json: {
      goalId,
      type: "withdrawal",
      amount: "999.999,00",
      description: "Retirada impossível",
      transactionDate: new Date().toISOString().slice(0, 10),
    },
  });
  assert.equal(res.status, 422);
});

await check("withdrawal within balance is applied", async () => {
  const res = await call("a", "/api/transactions", {
    method: "POST",
    json: {
      goalId,
      type: "withdrawal",
      amount: "250,50",
      description: "Ajuste emergencial",
      transactionDate: new Date().toISOString().slice(0, 10),
    },
  });
  assert.equal(res.status, 201);
  const goals = await call("a", "/api/goals");
  const goal = goals.body.items.find((item) => item.id === goalId);
  assert.equal(goal.metrics.balance, 200000);
});

await check("transactions support filters and pagination", async () => {
  const res = await call("a", "/api/transactions?type=deposit&page=1&pageSize=5");
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 1);
  assert.equal(res.body.summary.deposits, 125050);
  const filtered = await call("a", "/api/transactions?search=inexistente");
  assert.equal(filtered.body.total, 0);
});

await check("overview aggregates metrics from real data", async () => {
  const res = await call("a", "/api/overview?period=month");
  assert.equal(res.status, 200);
  assert.equal(res.body.metrics.totalSaved, 200000);
  assert.equal(res.body.metrics.monthlySavings, 100000);
  assert.equal(res.body.metrics.activeGoals, 1);
  assert.ok(res.body.evolution.length >= 6);
  assert.equal(res.body.recent.length, 2);
});

await check("reports include plan adherence and monthly series", async () => {
  const res = await call("a", "/api/reports");
  assert.equal(res.status, 200);
  assert.equal(res.body.totals.totalSaved, 200000);
  assert.equal(res.body.totals.activeGoals, 1);
  assert.equal(res.body.planComparison.length, 1);
  assert.equal(res.body.monthly.length, 12);
});

await check("adaptive replanning recalculates the contribution", async () => {
  const res = await call("a", "/api/plans", {
    method: "POST",
    json: { goalId, planningMode: "adaptive", targetDate: "2027-06-15" },
  });
  assert.equal(res.status, 200);
  const plan = res.body.plan;
  assert.equal(plan.mode, "adaptive");
  assert.ok(plan.monthly > 0);
  assert.equal(plan.detail.realizadoAcumulado, 100000);
});

await check("a second account cannot read the first account's data", async () => {
  const signup = await call("b", "/api/auth/signup", { method: "POST", json: userB });
  assert.equal(signup.status, 201);

  const goals = await call("b", "/api/goals");
  assert.equal(goals.body.items.length, 0);

  const direct = await call("b", `/api/goals/${goalId}`);
  assert.equal(direct.status, 404);

  const tx = await call("b", "/api/transactions");
  assert.equal(tx.body.total, 0);

  const mutation = await call("b", "/api/transactions", {
    method: "POST",
    json: {
      goalId,
      type: "deposit",
      amount: "100,00",
      description: "Tentativa indevida",
      transactionDate: new Date().toISOString().slice(0, 10),
    },
  });
  assert.equal(mutation.status, 404);
});

await check("unauthenticated access is blocked", async () => {
  const goals = await call("fresh", "/api/goals");
  assert.equal(goals.status, 401);
  const overview = await call("fresh", "/api/overview");
  assert.equal(overview.status, 401);
});

await check("goal update and delete work", async () => {
  const patch = await call("a", `/api/goals/${goalId}`, {
    method: "PATCH",
    json: { name: "Reserva de emergência ampliada", targetAmount: "30.000,00" },
  });
  assert.equal(patch.status, 200);
  assert.equal(patch.body.goal.targetAmount, 3000000);

  const created = await call("a", "/api/goals", {
    method: "POST",
    json: { name: "Meta temporária", targetAmount: "500,00", category: "personal" },
  });
  const tempId = created.body.goal.id;
  const removed = await call("a", `/api/goals/${tempId}`, { method: "DELETE" });
  assert.equal(removed.status, 200);
});

await check("logout invalidates the session server-side", async () => {
  const res = await call("a", "/api/auth/logout", { method: "POST" });
  assert.equal(res.status, 200);
  const after = await call("a", "/api/auth/session");
  assert.equal(after.body.user, null);
  const blocked = await call("a", "/api/goals");
  assert.equal(blocked.status, 401);
});

await check("password recovery flow completes", async () => {
  const forgot = await call("recover", "/api/auth/forgot-password", {
    method: "POST",
    json: { email: userB.email },
  });
  assert.equal(forgot.status, 200);
  assert.ok(forgot.body.resetToken, "reset token missing");

  const reset = await call("recover", "/api/auth/reset-password", {
    method: "POST",
    json: { token: forgot.body.resetToken, password: "nova-senha-segura" },
  });
  assert.equal(reset.status, 200);

  const login = await call("anon", "/api/auth/login", {
    method: "POST",
    json: { email: userB.email, password: "nova-senha-segura" },
  });
  assert.equal(login.status, 200);
});

console.log(`\n# tests ${results.pass + results.fail}\n# pass ${results.pass}\n# fail ${results.fail}`);
process.exit(results.fail > 0 ? 1 : 0);
