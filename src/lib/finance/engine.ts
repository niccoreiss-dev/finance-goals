import { clampRatio, divCents, mulCents, type Cents } from "../money.ts";

/**
 * ==========================================================================
 * SMART FINANCIAL PLANNER — deterministic engine
 * ==========================================================================
 * Pure, side-effect-free functions. Every calculation is reproducible and
 * unit-tested. No AI, no randomness, no floating-point money: all amounts are
 * integer cents and every division is rounded half-up to the cent.
 */

export const DAYS_PER_MONTH = 30.4375;
export const AVG_DAYS_PER_YEAR = 365.25;
export const MAX_PROJECTION_MONTHS = 1200; // 100 years — hard stop
export const WEEKS_PER_YEAR = 52;
export const MONTHS_PER_YEAR = 12;

export type PlanningMode =
  | "income_based"
  | "fixed_contribution"
  | "deadline_based"
  | "adaptive";

export type GoalStatus =
  | "not_started"
  | "in_progress"
  | "at_risk"
  | "completed"
  | "archived";

export type PlanErrorCode =
  | "ZERO_INCOME"
  | "NEGATIVE_AVAILABILITY"
  | "GOAL_COMPLETED"
  | "TARGET_BELOW_CURRENT"
  | "INVALID_DEADLINE"
  | "INVALID_CONTRIBUTION"
  | "ZERO_TARGET"
  | "UNREACHABLE";

export type PlanFailure = { ok: false; code: PlanErrorCode; message: string };
export type PlanResult<T> = { ok: true; value: T } | PlanFailure;

export const failureMessages: Record<PlanErrorCode, string> = {
  ZERO_INCOME: "Informe uma renda líquida mensal maior que zero.",
  NEGATIVE_AVAILABILITY:
    "As despesas informadas excedem a renda líquida. Revise os valores antes de planejar.",
  GOAL_COMPLETED: "Esta meta já foi concluída — não há saldo restante para planejar.",
  TARGET_BELOW_CURRENT:
    "O capital acumulado já supera o valor da meta. Ajuste o objetivo para continuar o planejamento.",
  INVALID_DEADLINE: "O prazo informado é inválido ou já expirou.",
  INVALID_CONTRIBUTION: "A contribuição mensal precisa ser maior que zero.",
  ZERO_TARGET: "O valor da meta precisa ser maior que zero.",
  UNREACHABLE:
    "Com a contribuição informada a meta não é alcançável dentro do horizonte máximo de 100 anos.",
};

export const fail = (code: PlanErrorCode): PlanFailure => ({
  ok: false,
  code,
  message: failureMessages[code],
});

/* ==========================================================================
   Calendar helpers
   ========================================================================== */

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** Shifts a date by whole months, snapping to end-of-month on overflow. */
export function addMonths(date: Date, months: number): Date {
  const anchor = startOfDay(date);
  const day = anchor.getDate();
  const target = new Date(anchor);
  target.setDate(1);
  target.setMonth(target.getMonth() + Math.trunc(months));
  const daysInMonth = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate();
  target.setDate(Math.min(day, daysInMonth));
  const remainder = months - Math.trunc(months);
  if (remainder > 0) {
    target.setTime(target.getTime() + remainder * DAYS_PER_MONTH * 86_400_000);
  }
  return target;
}

/**
 * Calendar-accurate fractional month distance: Jan 15 -> Jul 15 is exactly 6,
 * Jan 15 -> Oct 30 is 9 months + 15 days (≈ 9.49). Uses real dates.
 */
export function monthsBetween(from: Date, to: Date): number {
  const a = startOfDay(from);
  const b = startOfDay(to);
  if (b.getTime() < a.getTime()) return -monthsBetween(to, from);
  let months =
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  let anchor = addMonths(a, months);
  if (anchor.getTime() > b.getTime()) {
    months -= 1;
    anchor = addMonths(a, months);
  }
  const days = (b.getTime() - anchor.getTime()) / 86_400_000;
  return months + days / DAYS_PER_MONTH;
}

/** Whole (floor) calendar months between two dates, never negative. */
export function wholeMonthsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor(monthsBetween(from, to)));
}

/* ==========================================================================
   Contribution conversions
   ========================================================================== */

export function weeklyFromMonthly(monthly: Cents): Cents {
  return mulCents(monthly, MONTHS_PER_YEAR / WEEKS_PER_YEAR);
}

export function dailyFromMonthly(monthly: Cents): Cents {
  return mulCents(monthly, MONTHS_PER_YEAR / AVG_DAYS_PER_YEAR);
}

export function monthlyFromWeekly(weekly: Cents): Cents {
  return mulCents(weekly, WEEKS_PER_YEAR / MONTHS_PER_YEAR);
}

export function monthlyFromDaily(daily: Cents): Cents {
  return mulCents(daily, AVG_DAYS_PER_YEAR / MONTHS_PER_YEAR);
}

export type Frequency = "monthly" | "weekly" | "biweekly" | "daily";

export function toMonthlyContribution(amount: Cents, frequency: Frequency): Cents {
  switch (frequency) {
    case "monthly":
      return amount;
    case "weekly":
      return monthlyFromWeekly(amount);
    case "biweekly":
      return mulCents(amount, AVG_DAYS_PER_YEAR / 24); // 24 biweekly periods
    case "daily":
      return monthlyFromDaily(amount);
  }
}

/* ==========================================================================
   Core projections
   ========================================================================== */

export type ProjectionPoint = {
  monthIndex: number;
  date: string; // ISO yyyy-mm-dd
  balance: Cents;
  cumulative: Cents;
};

export type CompletionForecast = {
  reachable: boolean;
  months: number; // fractional
  wholeMonths: number;
  completionDate: Date | null;
  totalContributed: Cents;
  lastBalance: Cents;
};

/**
 * Simulates month-by-month accumulation with **no financial yield**
 * (projections never presume interest unless explicitly modeled elsewhere).
 */
export function forecastCompletion(
  target: Cents,
  current: Cents,
  monthlyContribution: Cents,
  startDate: Date,
  horizonMonths: number = MAX_PROJECTION_MONTHS,
): CompletionForecast {
  const remaining = target - current;
  const points: { months: number; balance: Cents }[] = [];
  if (remaining <= 0) {
    return {
      reachable: true,
      months: 0,
      wholeMonths: 0,
      completionDate: new Date(startDate),
      totalContributed: 0,
      lastBalance: current,
    };
  }
  if (monthlyContribution <= 0) {
    return {
      reachable: false,
      months: Number.POSITIVE_INFINITY,
      wholeMonths: Number.POSITIVE_INFINITY,
      completionDate: null,
      totalContributed: 0,
      lastBalance: current,
    };
  }

  let balance = current;
  let month = 0;
  while (month < horizonMonths && balance < target) {
    balance += monthlyContribution;
    month += 1;
    points.push({ months: month, balance });
  }

  if (balance < target) {
    return {
      reachable: false,
      months: Number.POSITIVE_INFINITY,
      wholeMonths: horizonMonths,
      completionDate: null,
      totalContributed: balance - current,
      lastBalance: balance,
    };
  }

  // Fractional final month: how much of the last payment was actually needed.
  const previousBalance = balance - monthlyContribution;
  const neededInLastMonth = target - previousBalance;
  const fraction =
    monthlyContribution > 0 ? neededInLastMonth / monthlyContribution : 1;
  const totalMonths = month - 1 + fraction;

  return {
    reachable: true,
    months: totalMonths,
    wholeMonths: month,
    completionDate: addMonths(startDate, totalMonths),
    totalContributed: target - current,
    lastBalance: target,
  };
}

/** Monthly balance series for charts (horizon capped by completion + buffer). */
export function buildProjectionSeries(input: {
  target: Cents;
  current: Cents;
  monthlyContribution: Cents;
  startDate: Date;
  months: number;
}): ProjectionPoint[] {
  const { target, current, monthlyContribution, startDate, months } = input;
  const horizon = Math.max(0, Math.min(months, MAX_PROJECTION_MONTHS));
  const points: ProjectionPoint[] = [
    {
      monthIndex: 0,
      date: toISODate(startDate),
      balance: current,
      cumulative: 0,
    },
  ];
  let balance = current;
  for (let i = 1; i <= horizon; i += 1) {
    if (balance < target) balance += monthlyContribution;
    points.push({
      monthIndex: i,
      date: toISODate(addMonths(startDate, i)),
      balance,
      cumulative: i * monthlyContribution,
    });
  }
  return points;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ==========================================================================
   A. Income-Based Planning
   ========================================================================== */

export type IncomeInputs = {
  monthlyIncome: Cents;
  fixedExpenses: Cents;
  variableExpenses: Cents;
  otherObligations: Cents;
  accumulatedCapital: Cents;
  targetAmount: Cents;
  targetDate: Date | null;
  allocationPct: number; // 0–100
  asOf: Date;
};

export type IncomePlan = {
  totalExpenses: Cents;
  availability: Cents;
  savingsCapacity: Cents;
  allocationPct: number;
  suggestedMonthly: Cents;
  remaining: Cents;
  remainingMonths: number | null;
  requiredMonthly: Cents | null;
  forecast: CompletionForecast;
  feasible: boolean;
  gap: Cents;
  requiredAllocationPct: number | null;
  savingsRate: number;
  advice: string;
};

export function planFromIncome(inputs: IncomeInputs): PlanResult<IncomePlan> {
  const {
    monthlyIncome,
    fixedExpenses,
    variableExpenses,
    otherObligations,
    accumulatedCapital,
    targetAmount,
    targetDate,
    allocationPct,
    asOf,
  } = inputs;

  if (targetAmount <= 0) return fail("ZERO_TARGET");
  if (monthlyIncome <= 0) return fail("ZERO_INCOME");

  const totalExpenses = fixedExpenses + variableExpenses + otherObligations;
  const availability = monthlyIncome - totalExpenses;

  if (availability <= 0) return fail("NEGATIVE_AVAILABILITY");

  const pct = Math.min(100, Math.max(0, allocationPct));
  const savingsCapacity = mulCents(availability, pct / 100);
  const remaining = targetAmount - accumulatedCapital;

  if (remaining <= 0) return fail("TARGET_BELOW_CURRENT");

  let remainingMonths: number | null = null;
  let requiredMonthly: Cents | null = null;
  if (targetDate) {
    const months = monthsBetween(asOf, targetDate);
    if (months <= 0) return fail("INVALID_DEADLINE");
    remainingMonths = months;
    requiredMonthly = ceilToCents(remaining / months);
  }

  const suggestedMonthly = savingsCapacity;
  const forecast = forecastCompletion(
    targetAmount,
    accumulatedCapital,
    suggestedMonthly,
    asOf,
  );

  const gap =
    requiredMonthly !== null ? requiredMonthly - suggestedMonthly : 0;
  const feasible = requiredMonthly === null || gap <= 0;
  const requiredAllocationPct =
    requiredMonthly !== null
      ? Math.min(100, (requiredMonthly / availability) * 100)
      : null;

  const savingsRate = (suggestedMonthly / monthlyIncome) * 100;

  return {
    ok: true,
    value: {
      totalExpenses,
      availability,
      savingsCapacity,
      allocationPct: pct,
      suggestedMonthly,
      remaining,
      remainingMonths,
      requiredMonthly,
      forecast,
      feasible,
      gap,
      requiredAllocationPct,
      savingsRate,
      advice: feasible
        ? requiredMonthly === null
          ? `Com ${pct}% da disponibilidade você acumula ${suggestedMonthly / 100} reais por mês.`
          : "A alocação sugerida é suficiente para concluir a meta dentro do prazo."
        : "Alocação insuficiente para o prazo: aumente o percentual, amplie o prazo ou reduza o valor da meta.",
    },
  };
}

/* ==========================================================================
   B. Fixed Contribution Planning
   ========================================================================== */

export type FixedContributionPlan = {
  monthlyContribution: Cents;
  weeklyContribution: Cents;
  dailyContribution: Cents;
  remaining: Cents;
  months: number;
  wholeMonths: number;
  completionDate: Date | null;
  forecast: CompletionForecast;
  progressRatio: number;
};

export function planFromFixedContribution(input: {
  targetAmount: Cents;
  currentAmount: Cents;
  monthlyContribution: Cents;
  asOf: Date;
}): PlanResult<FixedContributionPlan> {
  const { targetAmount, currentAmount, monthlyContribution, asOf } = input;
  if (targetAmount <= 0) return fail("ZERO_TARGET");
  if (currentAmount >= targetAmount) return fail("TARGET_BELOW_CURRENT");
  if (monthlyContribution <= 0) return fail("INVALID_CONTRIBUTION");

  const forecast = forecastCompletion(
    targetAmount,
    currentAmount,
    monthlyContribution,
    asOf,
  );
  if (!forecast.reachable) return fail("UNREACHABLE");

  return {
    ok: true,
    value: {
      monthlyContribution,
      weeklyContribution: weeklyFromMonthly(monthlyContribution),
      dailyContribution: dailyFromMonthly(monthlyContribution),
      remaining: targetAmount - currentAmount,
      months: forecast.months,
      wholeMonths: forecast.wholeMonths,
      completionDate: forecast.completionDate,
      forecast,
      progressRatio: clampRatio(currentAmount / targetAmount),
    },
  };
}

/* ==========================================================================
   C. Deadline-Based Planning
   ========================================================================== */

/** Targets from the real number of days between two dates. */
export function savingsTargets(remaining: Cents, asOf: Date, deadline: Date) {
  const days = Math.round((startOfDay(deadline).getTime() - startOfDay(asOf).getTime()) / 86_400_000);
  const months = monthsBetween(asOf, deadline);
  if (days <= 0 || remaining <= 0) return null;
  return {
    days,
    daily: ceilToCents(remaining / days),
    weekly: ceilToCents(remaining / Math.max(1, days / 7)),
    monthly: ceilToCents(remaining / Math.max(1, months)),
  };
}

export type DeadlinePlan = {
  requiredMonthly: Cents;
  partialFirstMonth: Cents | null;
  remaining: Cents;
  months: number;
  completionDate: Date;
  weeklyContribution: Cents;
  dailyContribution: Cents;
  feasible: boolean;
};

/**
 * Required monthly contribution, accounting for **real calendar partial
 * periods**: if the deadline is not a whole number of months away, the engine
 * splits the first (partial) period proportionally.
 */
export function planFromDeadline(input: {
  targetAmount: Cents;
  currentAmount: Cents;
  deadline: Date;
  asOf: Date;
  capacityLimit?: Cents | null;
}): PlanResult<DeadlinePlan> {
  const { targetAmount, currentAmount, deadline, asOf, capacityLimit } = input;
  if (targetAmount <= 0) return fail("ZERO_TARGET");
  if (currentAmount >= targetAmount) return fail("TARGET_BELOW_CURRENT");

  const months = monthsBetween(asOf, deadline);
  if (months <= 0) return fail("INVALID_DEADLINE");

  const remaining = targetAmount - currentAmount;
  const whole = Math.floor(months);
  const fraction = months - whole;

  let requiredMonthly: Cents;
  let partialFirstMonth: Cents | null = null;

  if (fraction >= 0.999 || whole === 0) {
    requiredMonthly = ceilToCents(remaining / months);
  } else {
    // first period covers `fraction` of a month, then `whole` full months
    const capacity = fraction + whole;
    requiredMonthly = ceilToCents(remaining / capacity);
    partialFirstMonth = fraction > 0.0005 ? mulCents(requiredMonthly, fraction) : null;
  }

  const feasible = capacityLimit === null || capacityLimit === undefined
    ? true
    : requiredMonthly <= capacityLimit;

  return {
    ok: true,
    value: {
      requiredMonthly,
      partialFirstMonth,
      remaining,
      months,
      completionDate: deadline,
      weeklyContribution: savingsTargets(remaining, asOf, deadline)!.weekly,
      dailyContribution: savingsTargets(remaining, asOf, deadline)!.daily,
      feasible,
    },
  };
}

/* ==========================================================================
   D. Adaptive Planning
   ========================================================================== */

export type AdaptivePlanInput = {
  targetAmount: Cents;
  currentAmount: Cents;
  plannedMonthly: Cents;
  plannedStartDate: Date;
  targetDate: Date | null;
  asOf: Date;
  /** Capital that already existed when the plan started (seed money). */
  planStartCapital?: Cents;
};

export type AdaptivePlanResult = {
  executedMonths: number;
  plannedToDate: Cents;
  actualToDate: Cents;
  variance: Cents;
  variancePct: number;
  remaining: Cents;
  remainingMonths: number | null;
  revisedMonthly: Cents;
  previousMonthly: Cents;
  completionDate: Date | null;
  onTrack: boolean;
  targetDateDeltaMonths: number | null;
  note: string;
};

export function planAdaptive(input: AdaptivePlanInput): PlanResult<AdaptivePlanResult> {
  const { targetAmount, currentAmount, plannedMonthly, plannedStartDate, targetDate, asOf } =
    input;
  const planStartCapital = input.planStartCapital ?? 0;
  if (targetAmount <= 0) return fail("ZERO_TARGET");
  if (currentAmount >= targetAmount) return fail("GOAL_COMPLETED");

  const elapsed = Math.max(0, wholeMonthsBetween(plannedStartDate, asOf));
  const plannedToDate = mulCents(plannedMonthly, elapsed);
  // realized progress excludes the seed capital that already existed at plan start
  const actualToDate = Math.max(0, currentAmount - planStartCapital);
  const variance = actualToDate - plannedToDate;
  const variancePct =
    plannedToDate > 0 ? (variance / plannedToDate) * 100 : elapsed > 0 ? -100 : 0;

  const remaining = targetAmount - currentAmount;

  let remainingMonths: number | null = null;
  if (targetDate) {
    remainingMonths = monthsBetween(asOf, targetDate);
    if (remainingMonths <= 0) return fail("INVALID_DEADLINE");
  }

  let revisedMonthly: Cents;
  if (remainingMonths && remainingMonths > 0) {
    revisedMonthly = ceilToCents(remaining / remainingMonths);
  } else if (plannedMonthly > 0) {
    const forecast = forecastCompletion(targetAmount, currentAmount, plannedMonthly, asOf);
    revisedMonthly = forecast.reachable ? plannedMonthly : ceilToCents(remaining / 12);
  } else {
    revisedMonthly = ceilToCents(remaining / 12);
  }

  const forecast = forecastCompletion(targetAmount, currentAmount, revisedMonthly, asOf);
  const onTrack = variance >= 0 && forecast.reachable;
  const targetDateDeltaMonths = targetDate
    ? forecast.reachable
      ? forecast.months - monthsBetween(asOf, targetDate)
      : null
    : null;

  return {
    ok: true,
    value: {
      executedMonths: elapsed,
      plannedToDate,
      actualToDate,
      variance,
      variancePct,
      remaining,
      remainingMonths,
      revisedMonthly,
      previousMonthly: plannedMonthly,
      completionDate: forecast.completionDate,
      onTrack,
      targetDateDeltaMonths,
      note:
        variance >= 0
          ? "Ritmo acima ou igual ao planejado — a data de conclusão foi antecipada."
          : "Atraso identificado. A contribuição mensal foi recalculada para recuperar o prazo original.",
    },
  };
}

/* ==========================================================================
   Goal status evaluation
   ========================================================================== */

export type GoalEvaluation = {
  status: GoalStatus;
  balance: Cents;
  remaining: Cents;
  progressRatio: number;
  requiredMonthly: Cents | null;
  atRisk: boolean;
  riskReason: string | null;
  forecast: CompletionForecast | null;
};

export function evaluateGoal(input: {
  targetAmount: Cents;
  initialAmount: Cents;
  netTransactions: Cents; // signed sum of deposits/withdrawals/adjustments
  targetDate: Date | null;
  plannedMonthly: Cents;
  status: string;
  asOf: Date;
}): GoalEvaluation {
  const {
    targetAmount,
    initialAmount,
    netTransactions,
    targetDate,
    plannedMonthly,
    status: storedStatus,
    asOf,
  } = input;

  const balance = initialAmount + netTransactions;
  const remaining = targetAmount - balance;
  const progressRatio = targetAmount > 0 ? clampRatio(balance / targetAmount) : 0;

  if (storedStatus === "archived") {
    return {
      status: "archived",
      balance,
      remaining,
      progressRatio,
      requiredMonthly: null,
      atRisk: false,
      riskReason: null,
      forecast: null,
    };
  }

  if (remaining <= 0) {
    return {
      status: "completed",
      balance,
      remaining: 0,
      progressRatio: 1,
      requiredMonthly: 0,
      atRisk: false,
      riskReason: null,
      forecast: null,
    };
  }

  let requiredMonthly: Cents | null = null;
  if (targetDate) {
    const months = monthsBetween(asOf, targetDate);
    requiredMonthly = months > 0 ? ceilToCents(remaining / months) : null;
  }

  const forecast =
    plannedMonthly > 0
      ? forecastCompletion(targetAmount, balance, plannedMonthly, asOf)
      : null;

  // Objective risk criteria:
  // 1) deadline passed and the goal is not finished, or
  // 2) planned contribution is insufficient for the required contribution
  //    (with a 5% tolerance), or
  // 3) projected completion is materially later than the deadline.
  let atRisk = false;
  let riskReason: string | null = null;
  if (targetDate) {
    const months = monthsBetween(asOf, targetDate);
    if (months <= 0) {
      atRisk = true;
      riskReason = "O prazo definido expirou sem que a meta fosse concluída.";
    } else if (requiredMonthly && plannedMonthly > 0) {
      const tolerance = mulCents(requiredMonthly, 1.05);
      if (plannedMonthly < tolerance) {
        atRisk = true;
        riskReason =
          "A contribuição planejada é inferior à necessária para o prazo restante.";
      }
    }
  }
  if (!atRisk && forecast && targetDate && forecast.reachable) {
    const projected = monthsBetween(asOf, forecast.completionDate as Date);
    if (projected > monthsBetween(asOf, targetDate) + 1) {
      atRisk = true;
      riskReason = "No ritmo atual a conclusão ultrapassa o prazo definido.";
    }
  }

  const status: GoalStatus =
    balance <= 0 && netTransactions === 0 && plannedMonthly === 0
      ? "not_started"
      : atRisk
        ? "at_risk"
        : "in_progress";

  return {
    status,
    balance,
    remaining,
    progressRatio,
    requiredMonthly,
    atRisk,
    riskReason,
    forecast,
  };
}

/* ==========================================================================
   Savings rate & analytics helpers
   ========================================================================== */

/** Savings rate over income, in percent. Returns null when income is 0. */
export function savingsRate(income: Cents, saved: Cents): number | null {
  if (income <= 0) return null;
  return (saved / income) * 100;
}

export function averageContribution(total: Cents, months: number): Cents | null {
  if (months <= 0) return null;
  return divCents(total, months);
}

/** Rounds a raw cent value up to the next whole cent. */
export function ceilToCents(value: number): Cents {
  return Math.ceil(Math.round(value * 100) / 100);
}
