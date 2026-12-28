/**
 * Money utilities — all monetary values travel through the app as integer
 * cents (BRL minor units). Arithmetic is exact: no floating point money.
 */

export type Cents = number;

const ROUND_HALF_UP = (value: number): number =>
  value >= 0 ? Math.round(value) : -Math.round(-value);

export function addCents(...values: Cents[]): Cents {
  return values.reduce((acc, value) => acc + value, 0);
}

export function subCents(a: Cents, b: Cents): Cents {
  return a - b;
}

export function mulCents(value: Cents, factor: number): Cents {
  return ROUND_HALF_UP(value * factor);
}

export function divCents(value: Cents, divisor: number): Cents {
  if (divisor === 0) throw new Error("DIVISION_BY_ZERO");
  return ROUND_HALF_UP(value / divisor);
}

/** Reusable for integer division with ceiling (whole periods needed). */
export function ceilDiv(numerator: number, divisor: number): number {
  if (divisor <= 0) return Number.POSITIVE_INFINITY;
  return Math.ceil(numerator / divisor);
}

/**
 * Parses a user-entered currency string. Accepts pt-BR ("1.234,56", "1234,56")
 * and en-US ("1,234.56", "1234.56") conventions plus bare numbers.
 * Returns integer cents, or null when the input is not a valid amount.
 */
export function parseCurrencyToCents(input: string | number | null | undefined): Cents | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return ROUND_HALF_UP(input * 100);
  }
  const raw = input.trim().replace(/[^\d.,-]/g, "");
  if (!raw) return null;

  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");

  let normalized: string;
  if (lastComma === -1 && lastDot === -1) {
    normalized = raw; // integer only
  } else if (lastComma > lastDot) {
    // pt-BR: dots as thousands separators, comma as decimal
    normalized = raw.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    // en-US / dot decimal, commas as separators
    normalized = raw.replace(/,/g, "");
  } else {
    normalized = raw.replace(/[,.\s]/g, "");
  }

  if (normalized === "" || normalized === "-" || normalized === ".") return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return ROUND_HALF_UP(parsed * 100);
}

export function centsToNumber(cents: Cents): number {
  return cents / 100;
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

const brlNoSymbol = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "R$ 1.234,56" — narrow/no-break spaces normalized to plain spaces. */
export function formatBRL(cents: Cents): string {
  return brl.format(cents / 100).replace(/[\u202f\u00a0]/g, " ");
}

/** "R$ 12,3 mil" */
export function formatBRLCompact(cents: Cents): string {
  return brlCompact.format(cents / 100).replace(/[\u202f\u00a0]/g, " ");
}

/** "1.234,56" (no symbol) */
export function formatNumber(cents: Cents): string {
  return brlNoSymbol.format(cents / 100).replace(/[\u202f\u00a0]/g, " ");
}

/** "12,4%" */
export function formatPercent(value: number, fractionDigits = 1): string {
  const fmt = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${fmt.format(value)}%`;
}

/** Signed variant used for deltas: "+R$ 320,00" / "-R$ 120,00" */
export function formatSignedBRL(cents: Cents): string {
  const sign = cents > 0 ? "+" : cents < 0 ? "-" : "";
  return `${sign}${formatBRL(Math.abs(cents))}`;
}

export function formatBRLInput(cents: Cents): string {
  return formatNumber(cents);
}

/** Clamps a ratio to [0, 1] for progress rendering. */
export function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
