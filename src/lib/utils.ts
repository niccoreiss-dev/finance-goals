import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const WEEKDAYS = [
  "domingo", "segunda-feira", "terça-feira", "quarta-feira",
  "quinta-feira", "sexta-feira", "sábado",
];

export function formatDateLong(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

export function formatDateShort(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
}

export function formatDateMedium(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

export function toInputDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}-${`${date.getDate()}`.padStart(2, "0")}`;
}

export function monthsLabel(months: number): string {
  if (!Number.isFinite(months)) return "—";
  if (months <= 0) return "concluída";
  const total = Math.round(months);
  if (total < 1) return "menos de 1 mês";
  if (total === 1) return "1 mês";
  if (total < 12) return `${total} meses`;
  const years = Math.floor(total / 12);
  const rest = total % 12;
  const yearLabel = years === 1 ? "1 ano" : `${years} anos`;
  return rest === 0 ? yearLabel : `${yearLabel} e ${rest} ${rest === 1 ? "mês" : "meses"}`;
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 6) return "Boa madrugada";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
