import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addMonths,
  buildProjectionSeries,
  dailyFromMonthly,
  evaluateGoal,
  forecastCompletion,
  monthsBetween,
  planFromDeadline,
  planFromFixedContribution,
  planFromIncome,
  planAdaptive,
  savingsRate,
  toMonthlyContribution,
  weeklyFromMonthly,
} from "./engine.ts";
import { formatBRL, parseCurrencyToCents } from "../money.ts";

const R = (cents: number) => cents;
const date = (iso: string) => new Date(`${iso}T12:00:00.000Z`);

test("money parsing handles pt-BR and en-US conventions", () => {
  assert.equal(parseCurrencyToCents("1.234,56"), 123456);
  assert.equal(parseCurrencyToCents("1,234.56"), 123456);
  assert.equal(parseCurrencyToCents("1234"), 123400);
  assert.equal(parseCurrencyToCents("R$ 2.500,00"), 250000);
  assert.equal(parseCurrencyToCents("0,01"), 1);
  assert.equal(parseCurrencyToCents(""), null);
  assert.equal(parseCurrencyToCents("abc"), null);
  assert.equal(parseCurrencyToCents(12.345), 1235); // half-up rounding
});

test("money formatting is exact", () => {
  assert.equal(formatBRL(123456), "R$ 1.234,56");
  assert.equal(formatBRL(0), "R$ 0,00");
  assert.equal(formatBRL(-500), "-R$ 5,00");
});

test("forecastCompletion resolves exact whole months", () => {
  const result = forecastCompletion(12000_00, 0, 1000_00, date("2026-01-15"));
  assert.equal(result.reachable, true);
  assert.equal(result.wholeMonths, 12);
  assert.equal(result.completionDate?.getUTCFullYear(), 2027);
  assert.equal(result.completionDate?.getUTCMonth(), 0);
});

test("forecastCompletion reports fractional final month", () => {
  const result = forecastCompletion(1050_00, 0, 1000_00, date("2026-01-15"));
  assert.equal(result.reachable, true);
  assert.equal(result.wholeMonths, 2);
  assert.ok(Math.abs(result.months - 1.05) < 0.001);
});

test("forecastCompletion flags zero contribution as unreachable", () => {
  const result = forecastCompletion(1000_00, 0, 0, date("2026-01-15"));
  assert.equal(result.reachable, false);
  assert.equal(result.months, Number.POSITIVE_INFINITY);
});

test("forecastCompletion returns immediately when goal is already funded", () => {
  const result = forecastCompletion(1000_00, 1500_00, 0, date("2026-01-15"));
  assert.equal(result.reachable, true);
  assert.equal(result.months, 0);
});

test("monthsBetween is symmetric and fractional", () => {
  assert.ok(Math.abs(monthsBetween(date("2026-01-01"), date("2026-04-01")) - 3) < 0.05);
  assert.equal(monthsBetween(date("2026-01-15"), date("2026-07-15")), 6);
  assert.ok(monthsBetween(date("2026-01-15"), date("2026-10-30")) > 9.4);
  assert.ok(
    Math.abs(
      monthsBetween(date("2026-01-01"), date("2026-01-31")) +
        monthsBetween(date("2026-01-31"), date("2026-01-01")),
    ) < 0.001,
  );
});

test("addMonths handles month overflow (Jan 31 + 1 month)", () => {
  const result = addMonths(date("2026-01-31"), 1);
  assert.equal(result.getMonth(), 1);
  assert.equal(result.getDate(), 28); // 2026 is not a leap year
});

test("contribution conversions round to whole cents", () => {
  assert.equal(weeklyFromMonthly(1000_00), 23077);
  assert.equal(dailyFromMonthly(1000_00), 3285);
  assert.equal(toMonthlyContribution(500_00, "biweekly") > 1000_00, true);
  assert.equal(toMonthlyContribution(100_00, "monthly"), 10000);
});

test("planFromIncome computes availability and capacity", () => {
  const result = planFromIncome({
    monthlyIncome: 8000_00,
    fixedExpenses: 3000_00,
    variableExpenses: 1500_00,
    otherObligations: 500_00,
    accumulatedCapital: 2000_00,
    targetAmount: 20000_00,
    targetDate: date("2027-01-15"),
    allocationPct: 30,
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const plan = result.value;
  assert.equal(plan.totalExpenses, 5000_00);
  assert.equal(plan.availability, 3000_00);
  assert.equal(plan.savingsCapacity, 900_00);
  assert.equal(plan.requiredMonthly, 1500_00);
  assert.equal(plan.feasible, false);
  assert.equal(plan.gap, 600_00);
  assert.ok(Math.abs(plan.requiredAllocationPct! - 50) < 0.01);
});

test("planFromIncome rejects expenses above income", () => {
  const result = planFromIncome({
    monthlyIncome: 2000_00,
    fixedExpenses: 2000_00,
    variableExpenses: 100_00,
    otherObligations: 0,
    accumulatedCapital: 0,
    targetAmount: 1000_00,
    targetDate: null,
    allocationPct: 20,
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "NEGATIVE_AVAILABILITY");
});

test("planFromIncome rejects zero income", () => {
  const result = planFromIncome({
    monthlyIncome: 0,
    fixedExpenses: 0,
    variableExpenses: 0,
    otherObligations: 0,
    accumulatedCapital: 0,
    targetAmount: 1000_00,
    targetDate: null,
    allocationPct: 20,
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "ZERO_INCOME");
});

test("planFromDeadline splits partial first period", () => {
  const result = planFromDeadline({
    targetAmount: 12000_00,
    currentAmount: 0,
    deadline: date("2026-10-15"),
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  // 9 exact months -> no partial period
  assert.equal(result.value.requiredMonthly, 133334);
  assert.equal(result.value.partialFirstMonth, null);
});

test("planFromDeadline handles partial periods proportionally", () => {
  const result = planFromDeadline({
    targetAmount: 12000_00,
    currentAmount: 0,
    deadline: date("2026-10-30"),
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.ok(result.value.requiredMonthly > 0);
  assert.ok(result.value.partialFirstMonth !== null);
  assert.ok(result.value.partialFirstMonth! < result.value.requiredMonthly);
});

test("planFromDeadline rejects an expired deadline", () => {
  const result = planFromDeadline({
    targetAmount: 1000_00,
    currentAmount: 0,
    deadline: date("2025-01-01"),
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "INVALID_DEADLINE");
});

test("planFromFixedContribution returns equivalents and date", () => {
  const result = planFromFixedContribution({
    targetAmount: 12000_00,
    currentAmount: 2000_00,
    monthlyContribution: 500_00,
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.remaining, 10000_00);
  assert.equal(result.value.wholeMonths, 20);
  assert.equal(result.value.dailyContribution > 0, true);
});

test("planFromFixedContribution rejects capital above target", () => {
  const result = planFromFixedContribution({
    targetAmount: 1000_00,
    currentAmount: 2000_00,
    monthlyContribution: 100_00,
    asOf: date("2026-01-15"),
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "TARGET_BELOW_CURRENT");
});

test("planAdaptive recalculates after a shortfall", () => {
  const result = planAdaptive({
    targetAmount: 20000_00,
    currentAmount: 3000_00, // planned 6 x 1000 = 6000 -> shortfall
    plannedMonthly: 1000_00,
    plannedStartDate: date("2026-01-15"),
    targetDate: date("2027-01-15"),
    asOf: date("2026-07-15"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const plan = result.value;
  assert.equal(plan.executedMonths, 6);
  assert.equal(plan.plannedToDate, 6000_00);
  assert.equal(plan.variance, -3000_00);
  assert.equal(plan.remaining, 17000_00);
  assert.equal(plan.onTrack, false);
  assert.ok(plan.revisedMonthly > plan.previousMonthly);
});

test("planAdaptive handles goal already completed", () => {
  const result = planAdaptive({
    targetAmount: 1000_00,
    currentAmount: 1500_00,
    plannedMonthly: 100_00,
    plannedStartDate: date("2026-01-15"),
    targetDate: date("2027-01-15"),
    asOf: date("2026-07-15"),
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "GOAL_COMPLETED");
});

test("evaluateGoal classifies at-risk by contribution insufficiency", () => {
  const evaluation = evaluateGoal({
    targetAmount: 20000_00,
    initialAmount: 0,
    netTransactions: 1000_00,
    targetDate: date("2026-07-15"),
    plannedMonthly: 500_00,
    status: "in_progress",
    asOf: date("2026-01-15"),
  });
  // 19000 remaining over ~6 months requires ~3166/month
  assert.equal(evaluation.requiredMonthly!, 316667);
  assert.equal(evaluation.atRisk, true);
  assert.equal(evaluation.status, "at_risk");
  assert.equal(evaluation.progressRatio, 0.05);
});

test("evaluateGoal marks completed goals", () => {
  const evaluation = evaluateGoal({
    targetAmount: 5000_00,
    initialAmount: 0,
    netTransactions: 5000_00,
    targetDate: date("2026-12-15"),
    plannedMonthly: 1000_00,
    status: "in_progress",
    asOf: date("2026-01-15"),
  });
  assert.equal(evaluation.status, "completed");
  assert.equal(evaluation.remaining, 0);
});

test("evaluateGoal keeps archived status", () => {
  const evaluation = evaluateGoal({
    targetAmount: 5000_00,
    initialAmount: 0,
    netTransactions: 100_00,
    targetDate: null,
    plannedMonthly: 100_00,
    status: "archived",
    asOf: date("2026-01-15"),
  });
  assert.equal(evaluation.status, "archived");
});

test("buildProjectionSeries caps balance at target and is monotonic", () => {
  const series = buildProjectionSeries({
    target: 5000_00,
    current: 1000_00,
    monthlyContribution: 1000_00,
    startDate: date("2026-01-15"),
    months: 12,
  });
  assert.equal(series.length, 13);
  assert.equal(series.at(-1)!.balance, 5000_00);
  for (let i = 1; i < series.length; i += 1) {
    assert.ok(series[i]!.balance >= series[i - 1]!.balance);
  }
});

test("savingsRate guards division by zero", () => {
  assert.equal(savingsRate(0, 500_00), null);
  assert.equal(savingsRate(1000_00, 250_00), 25);
});

test("engine results are deterministic across repeated runs", () => {
  const run = () =>
    planFromDeadline({
      targetAmount: 9999_99,
      currentAmount: 123_45,
      deadline: date("2027-03-20"),
      asOf: date("2026-02-05"),
    });
  const first = run();
  const second = run();
  assert.deepEqual(first, second);
});
